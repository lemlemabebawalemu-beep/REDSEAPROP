import test from 'node:test'
import assert from 'node:assert/strict'
import { parseDepositSms, validateBankFields, verifyDeposit } from '../verifyDeposit.mjs'
import { extractDepositImage } from '../depositOcrAdapter.mjs'

test('SMS extraction parses transaction, amount, account suffix, and sender', () => {
  const result = parseDepositSms(
    'Received ETB 1,250.00 from ABEBE TESFAYE on 12/04. Transaction ID: ABCD123456. Account ending 12345678.',
    'cbe',
  )

  assert.equal(result.fields.transactionId, 'ABCD123456')
  assert.equal(result.amount, 1250)
  assert.equal(result.fields.accountSuffix, '12345678')
  assert.equal(result.fields.senderName, 'ABEBE TESFAYE')
  assert.deepEqual(result.missingFields, [])
})

test('bank validation requires only fields configured for the selected bank', () => {
  assert.equal(
    validateBankFields('cbe', { transactionId: 'CBE12345', accountSuffix: '12345678' }).error,
    undefined,
  )
  assert.match(validateBankFields('cbe', { transactionId: 'CBE12345' }).error, /last 8 digits/)
  assert.equal(
    validateBankFields('telebirr', { transactionId: 'TEL12345' }).error,
    undefined,
  )
})

test('OCR adapter returns extracted amount and fields from a configured vision endpoint', async () => {
  const result = await extractDepositImage({
    imageBase64: 'aW1hZ2U=',
    imageMimeType: 'image/png',
    bank: 'cbe',
    env: { DEPOSIT_OCR_API_URL: 'https://ocr.example/scan' },
    fetchImpl: async () => ({
      ok: true,
      json: async () => ({
        fields: {
          transactionId: 'IMG123456',
          amount: '875.50',
          accountSuffix: '87654321',
        },
      }),
    }),
  })

  assert.equal(result.fields.transactionId, 'IMG123456')
  assert.equal(result.fields.amount, 875.5)
  assert.equal(result.fields.accountSuffix, '87654321')
})

test('duplicate SMS attempts are recorded even when a required bank field is missing', async () => {
  const database = {
    prepare(sql) {
      return {
        get: async () => {
          if (sql.includes('SELECT id FROM deposits WHERE bank')) return { id: 4 }
          if (sql.includes('INSERT INTO deposits')) return { id: 9 }
          throw new Error(`Unexpected query: ${sql}`)
        },
      }
    },
  }
  let providerCalled = false

  const result = await verifyDeposit({
    database,
    userId: 3,
    input: {
      sourceType: 'SMS',
      bank: 'cbe',
      rawSms: 'Received ETB 500.00. Transaction ID: CBE123456.',
    },
    fetchImpl: async () => {
      providerCalled = true
      throw new Error('Provider must not be called for duplicates.')
    },
  })

  assert.equal(result.status, 'DUPLICATE')
  assert.equal(result.duplicateOf, 4)
  assert.equal(providerCalled, false)
})

test('verified amount mismatch with the SMS extraction is held for review', async () => {
  let savedStatus = ''
  const database = {
    prepare(sql) {
      return {
        get: async () => {
          if (sql.includes('SELECT id FROM deposits WHERE bank')) return null
          if (sql.includes('INSERT INTO deposits')) return { id: 12 }
          if (sql.includes('SELECT status, reject_reason')) {
            return { status: savedStatus, rejectReason: 'Verified amount does not match the expected or extracted amount.' }
          }
          throw new Error(`Unexpected query: ${sql}`)
        },
        run: async (...values) => {
          if (sql.includes('UPDATE deposits')) savedStatus = values[0]
        },
      }
    },
  }

  const result = await verifyDeposit({
    database,
    userId: 3,
    input: {
      sourceType: 'SMS',
      bank: 'telebirr',
      rawSms: 'Received ETB 100.00. Transaction ID: TEL123456.',
    },
    env: {
      VERIFY_ET_API_KEY: 'test-key',
      VERIFY_ET_API_URL: 'https://verify.et/api/verify',
      MERCHANT_RECEIVER_ACCOUNT: 'merchant-1',
    },
    fetchImpl: async () => new Response(JSON.stringify({
      verified: true,
      amount: 200,
      receiverAccount: 'merchant-1',
    }), { status: 200 }),
  })

  assert.equal(result.status, 'PENDING_REVIEW')
  assert.equal(savedStatus, 'PENDING_REVIEW')
  assert.match(result.reason, /does not match/)
})
