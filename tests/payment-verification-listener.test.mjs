import test from 'node:test'
import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import {
  parsePaymentVerificationPayload,
  paymentVerificationSignatureIsValid,
  paymentVerificationTimestamp,
  resolvePaymentVerificationMatch,
} from '../paymentVerificationListener.mjs'

test('listener accepts fresh Unix seconds and milliseconds timestamps only', () => {
  const now = 1_800_000_000_000

  assert.equal(paymentVerificationTimestamp(String(now / 1000), now), now)
  assert.equal(paymentVerificationTimestamp(String(now), now), now)
  assert.equal(paymentVerificationTimestamp(String(now - 301_000), now), null)
  assert.equal(paymentVerificationTimestamp('not-a-timestamp', now), null)
})

test('listener signature covers the timestamp and exact raw JSON body', () => {
  const secret = 'listener-secret'
  const timestamp = '1800000000'
  const rawBody = '{"transaction_id":"CBE123","amount_cents":12500,"currency":"ETB"}'
  const signature = createHmac('sha256', secret).update(`${timestamp}.${rawBody}`).digest('hex')

  assert.equal(paymentVerificationSignatureIsValid(secret, timestamp, rawBody, `sha256=${signature}`), true)
  assert.equal(paymentVerificationSignatureIsValid(secret, timestamp, `${rawBody} `, signature), false)
  assert.equal(paymentVerificationSignatureIsValid(secret, timestamp, rawBody, 'invalid'), false)
})

test('listener payload requires a positive exact integer amount in cents', () => {
  const valid = parsePaymentVerificationPayload(JSON.stringify({
    transaction_id: 'CBE123',
    amount_cents: 12500,
    currency: 'etb',
    provider: 'CBE',
  }))
  assert.equal(valid.payload.currency, 'ETB')
  assert.equal(valid.payload.amountCents, 12500)
  assert.match(parsePaymentVerificationPayload('[]').error, /JSON object/)
  assert.match(parsePaymentVerificationPayload(JSON.stringify({
    transaction_id: 'CBE123',
    amount_cents: 125.5,
    currency: 'ETB',
  })).error, /invalid/)
  assert.match(parsePaymentVerificationPayload(JSON.stringify({
    transaction_id: 'CBE123',
    amount_cents: 12500,
    currency: 'ETB',
    provider: 42,
  })).error, /text/)
})

test('listener only accepts an exact ETB match to one pending deposit', () => {
  const evidence = { amountCents: 12500, currency: 'ETB' }
  const target = { type: 'payment', amount: '125.00', currency: 'ETB' }

  assert.equal(resolvePaymentVerificationMatch(evidence, [target]).target, target)
  assert.match(resolvePaymentVerificationMatch({ ...evidence, amountCents: 12501 }, [target]).reason, /exactly match/)
  assert.match(resolvePaymentVerificationMatch(evidence, []).reason, /No pending/)
  assert.match(resolvePaymentVerificationMatch(evidence, [target, target]).reason, /more than one/)
  assert.match(resolvePaymentVerificationMatch({ ...evidence, currency: 'USD' }, [target]).reason, /not in ETB/)
})
