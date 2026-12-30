import { BANKS_CONFIG, getBankConfig } from './banksConfig.mjs'
import { extractDepositImage } from './depositOcrAdapter.mjs'

const imageMimeTypes = new Set(['image/jpeg', 'image/png', 'image/webp'])

function normalizeTransactionId(value) {
  return typeof value === 'string' ? value.trim().toUpperCase() : ''
}

function normalizeMatchValue(value) {
  return String(value || '').replace(/[^a-z0-9]/gi, '').toLowerCase()
}

function toAmount(value) {
  if (typeof value === 'string') value = value.replace(/,/g, '').trim()
  if (value === '' || value === null || value === undefined) return null
  const amount = Number(value)
  return Number.isFinite(amount) && amount > 0
    && Math.abs(amount * 100 - Math.round(amount * 100)) < 1e-7
    ? Math.round(amount * 100) / 100
    : null
}

function cleanFields(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  return {
    transactionId: normalizeTransactionId(value.transactionId),
    accountSuffix: typeof value.accountSuffix === 'string' ? value.accountSuffix.replace(/\D/g, '') : '',
    phoneNumber: typeof value.phoneNumber === 'string' ? value.phoneNumber.trim().slice(0, 40) : '',
    receiverAccount: typeof value.receiverAccount === 'string' ? value.receiverAccount.trim().slice(0, 120) : '',
    senderName: typeof value.senderName === 'string' ? value.senderName.trim().slice(0, 120) : '',
  }
}

export function validateBankFields(bankId, fields) {
  const bank = getBankConfig(bankId)
  if (!bank) return { error: 'Select a supported bank or mobile wallet.' }
  const normalized = cleanFields(fields)
  for (const field of bank.fields) {
    const value = normalized[field.id]
    if (field.required && !value) return { error: `${field.label} is required.` }
    if (value && field.pattern && !(new RegExp(field.pattern).test(value))) {
      return { error: `Enter a valid ${field.label.toLowerCase()}.` }
    }
    if (value && field.maxLength && value.length > field.maxLength) {
      return { error: `${field.label} is too long.` }
    }
  }
  if (normalized.transactionId.length > 120 || normalized.phoneNumber.length > 40) {
    return { error: 'One or more verification fields exceed their allowed length.' }
  }
  return { bank, fields: normalized }
}

export function parseDepositSms(text, bankId) {
  const sms = typeof text === 'string' ? text.trim() : ''
  if (!sms || sms.length > 12000) {
    return { fields: {}, amount: null, senderName: '', error: 'Paste an SMS up to 12,000 characters.' }
  }
  if (!getBankConfig(bankId)) {
    return { fields: {}, amount: null, senderName: '', error: 'Select a supported bank or mobile wallet.' }
  }
  const transactionMatch = sms.match(/\b(?:transaction(?:\s*(?:id|no\.?|number))?|txn(?:\s*(?:id|no\.?))?|reference(?:\s*(?:number|no\.?))?|ref(?:erence)?\s*(?:no\.?|#)?)\s*[:#\-]?\s*([A-Z0-9][A-Z0-9/-]{3,})/i)
  const amountMatch = sms.match(/\b(?:ETB|birr)\s*([\d,]+(?:\.\d{1,2})?)|\b([\d,]+(?:\.\d{1,2})?)\s*(?:ETB|birr)\b/i)
    || sms.match(/\b(?:amount|sent|transferred|paid)\D{0,16}([\d,]+(?:\.\d{1,2})?)/i)
  const suffixMatch = sms.match(/(?:last\s*(?:\d+\s*)?digits?|ending\s*(?:in)?|suffix)\D{0,8}(\d{5,8})/i)
  const phoneMatch = sms.match(/(?:\+251|0)9\d{8}\b/)
  const senderMatch = sms.match(/\bfrom\s+([A-Z][A-Za-z .'-]{1,55})(?=\s+(?:on|at|via|\+?251|0\d)|[,.;])/i)
  const amountValue = amountMatch?.[1] || amountMatch?.[2] || amountMatch?.[3]
  const fields = cleanFields({
    transactionId: transactionMatch?.[1] || '',
    accountSuffix: suffixMatch?.[1] || '',
    phoneNumber: phoneMatch?.[0] || '',
    senderName: senderMatch?.[1] || '',
  })
  return {
    fields,
    amount: toAmount(amountValue),
    senderName: fields.senderName,
    missingFields: getBankConfig(bankId).fields
      .filter(field => field.required && !fields[field.id])
      .map(field => field.id),
    ambiguous: !fields.transactionId,
  }
}

function validateImage(image) {
  if (!image || typeof image !== 'object'
    || !imageMimeTypes.has(image.mimeType)
    || typeof image.fileName !== 'string'
    || typeof image.dataBase64 !== 'string'
    || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(image.dataBase64)) {
    return { error: 'Upload a valid JPEG, PNG, or WebP screenshot.' }
  }
  const content = Buffer.from(image.dataBase64, 'base64')
  const signatureMatches = image.mimeType === 'image/jpeg'
    ? content[0] === 0xff && content[1] === 0xd8 && content[2] === 0xff
    : image.mimeType === 'image/png'
      ? content.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
      : content.subarray(0, 4).toString('ascii') === 'RIFF'
        && content.subarray(8, 12).toString('ascii') === 'WEBP'
  if (content.length < 8 || content.length > 5 * 1024 * 1024 || !signatureMatches) {
    return { error: 'Screenshot must be a valid JPEG, PNG, or WebP image up to 5 MB.' }
  }
  return {
    content,
    image: {
      fileName: image.fileName.split(/[\\/]/).pop().slice(0, 150),
      mimeType: image.mimeType,
      dataBase64: image.dataBase64,
    },
  }
}

function verifyEtParts(body) {
  const data = Array.isArray(body?.data)
    ? body.data[0]
    : body?.data && typeof body.data === 'object'
      ? body.data
      : body
  const verification = body?.verification || data
  return { data: data || {}, verification: verification || {} }
}

function receiverFrom(data) {
  const match = data.settlementAccountMatch
  return String(data.receiverAccount || data.settlementAccount || data.receiverPhone
    || data.beneficiaryAccount || data.accountNumber || match?.account || match?.number || '')
}

function amountMatches(actual, expected) {
  const actualAmount = toAmount(actual)
  const expectedAmount = toAmount(expected)
  return actualAmount !== null && (expectedAmount === null
    || Math.round(actualAmount * 100) === Math.round(expectedAmount * 100))
}

function receiverMatches(actual, expected, matchedFlag) {
  if (!expected) return false
  if (matchedFlag === true) return true
  const actualValue = normalizeMatchValue(actual)
  return Boolean(actualValue && actualValue === normalizeMatchValue(expected))
}

async function persistProviderResult(database, depositId, status, reason, body, values = {}) {
  await database.prepare(`
    UPDATE deposits
    SET status = $1, reject_reason = $2,
      verified_amount = $3, receiver_account = $4, sender_name = $5,
      provider_response = $6::jsonb, updated_at = NOW()
    WHERE id = $7 AND status = 'PENDING_REVIEW'
  `).run(
    status,
    reason || '',
    values.verifiedAmount ?? null,
    values.receiverAccount || '',
    values.senderName || '',
    JSON.stringify(body || {}),
    depositId,
  )
  const current = await database.prepare(`
    SELECT status, reject_reason AS "rejectReason", verified_amount AS "verifiedAmount"
    FROM deposits WHERE id = $1
  `).get(depositId)
  return current
}

async function insertDeposit(database, record) {
  return await database.prepare(`
    INSERT INTO deposits (
      user_id, bank, transaction_id, submitted_transaction_id, status, source_type,
      raw_sms, verification_fields, expected_amount, extracted_amount,
      receiver_account, sender_name, provider_response, image_name, image_mime_type, image_data
    ) VALUES ($1, $2, $3, $4, 'PENDING_REVIEW', $5, $6, $7::jsonb, $8, $9,
      $10, $11, $12::jsonb, $13, $14, $15)
    RETURNING id
  `).get(
    record.userId,
    record.bank,
    record.transactionId || null,
    record.transactionId || '',
    record.sourceType,
    record.rawSms || '',
    JSON.stringify(record.fields || {}),
    record.expectedAmount,
    record.extractedAmount,
    record.receiverAccount || '',
    record.senderName || '',
    JSON.stringify(record.providerResponse || {}),
    record.image?.fileName || '',
    record.image?.mimeType || '',
    record.imageContent || null,
  )
}

async function insertDuplicateAttempt(database, record, existingId) {
  const inserted = await database.prepare(`
    INSERT INTO deposits (
      user_id, bank, transaction_id, submitted_transaction_id, duplicate_of, status, source_type,
      raw_sms, verification_fields, expected_amount, extracted_amount, provider_response,
      image_name, image_mime_type, image_data, reject_reason
    ) VALUES ($1, $2, NULL, $3, $4, 'DUPLICATE', $5, $6, $7::jsonb, $8, $9,
      $10::jsonb, $11, $12, $13, $14)
    RETURNING id
  `).get(
    record.userId,
    record.bank,
    record.transactionId,
    existingId,
    record.sourceType,
    record.rawSms || '',
    JSON.stringify(record.fields || {}),
    record.expectedAmount,
    record.extractedAmount,
    JSON.stringify({ duplicateOf: existingId }),
    record.image?.fileName || '',
    record.image?.mimeType || '',
    record.imageContent || null,
    'This bank transaction has already been submitted.',
  )
  return inserted.id
}

async function insertDepositOrDuplicate(database, record) {
  try {
    return { inserted: await insertDeposit(database, record) }
  } catch (error) {
    if (error.code !== '23505' || !record.transactionId) throw error
    const duplicate = await database.prepare(`
      SELECT id FROM deposits WHERE bank = $1 AND transaction_id = $2 LIMIT 1
    `).get(record.bank, record.transactionId)
    if (!duplicate) throw error
    return { duplicateId: await insertDuplicateAttempt(database, record, duplicate.id), duplicateOf: Number(duplicate.id) }
  }
}

export async function creditDeposit(database, depositId, verifiedAmount, receiverAccount, senderName, providerResponse, reviewer = '', insideTransaction = false, approvalDescription = '') {
  if (!insideTransaction) await database.exec('BEGIN')
  try {
    const deposit = await database.prepare(`
      SELECT id, user_id AS "userId", status, expected_amount AS "expectedAmount",
        transaction_id AS "transactionId"
      FROM deposits WHERE id = $1 FOR UPDATE
    `).get(depositId)
    if (!deposit) throw Object.assign(new Error('Deposit not found.'), { statusCode: 404 })
    if (deposit.status !== 'PENDING_REVIEW') {
      if (!insideTransaction) await database.exec('COMMIT')
      return { status: deposit.status, alreadyReviewed: true }
    }
    if (!deposit.transactionId) {
      throw Object.assign(new Error('A transaction ID is required before this deposit can be accepted.'), { statusCode: 400 })
    }
    if (!amountMatches(verifiedAmount, deposit.expectedAmount)) {
      throw Object.assign(new Error('Verified amount must be positive and must match the expected amount, when provided.'), { statusCode: 400 })
    }
    await database.prepare(`
      INSERT INTO wallet_accounts (user_id, view_balance, transaction_balance, deposit_balance)
      VALUES ($1, 0, 0, 0) ON CONFLICT (user_id) DO NOTHING
    `).run(deposit.userId)
    await database.prepare(`
      SELECT deposit_balance AS "depositBalance"
      FROM wallet_accounts WHERE user_id = $1 FOR UPDATE
    `).get(deposit.userId)
    const amount = toAmount(verifiedAmount)
    const updatedWallet = await database.prepare(`
      UPDATE wallet_accounts
      SET deposit_balance = deposit_balance + $1, updated_at = NOW()
      WHERE user_id = $2
      RETURNING deposit_balance AS "balanceAfter"
    `).get(amount, deposit.userId)
    await database.prepare(`
      INSERT INTO wallet_ledger (
        user_id, wallet_type, entry_type, amount, balance_after,
        reference_type, reference_id, description
      ) VALUES ($1, 'deposit', 'credit', $2, $3, 'deposit_verification', $4, $5)
    `).run(
      deposit.userId,
      amount,
      updatedWallet.balanceAfter,
      String(depositId),
      approvalDescription || (reviewer ? 'Deposit accepted by admin review' : 'Verify.et deposit accepted'),
    )
    const updated = await database.prepare(`
      UPDATE deposits
      SET status = 'ACCEPTED', verified_amount = $1, receiver_account = $2,
        sender_name = $3, provider_response = $4::jsonb, reject_reason = '',
        reviewed_by = $5, reviewed_at = CASE WHEN $5 = '' THEN NULL ELSE NOW() END,
        updated_at = NOW()
      WHERE id = $6 AND status = 'PENDING_REVIEW'
      RETURNING id
    `).get(amount, receiverAccount || '', senderName || '', JSON.stringify(providerResponse || {}), reviewer, depositId)
    if (!updated) throw Object.assign(new Error('Deposit status changed while it was being approved.'), { statusCode: 409 })
    if (!insideTransaction) await database.exec('COMMIT')
    return { status: 'ACCEPTED', verifiedAmount: amount, balanceAfter: Number(updatedWallet.balanceAfter) }
  } catch (error) {
    if (!insideTransaction) await database.exec('ROLLBACK')
    throw error
  }
}

export async function verifyDeposit({
  database,
  userId,
  input,
  env = process.env,
  fetchImpl = fetch,
  ocrAdapter = extractDepositImage,
  apiCredentials = {},
}) {
  const sourceType = input.sourceType
  if (!['MANUAL', 'SMS', 'IMAGE'].includes(sourceType)) {
    throw Object.assign(new Error('Choose Manual, SMS, or Screenshot input.'), { statusCode: 400 })
  }
  const bankInfo = getBankConfig(input.bank)
  if (!bankInfo) throw Object.assign(new Error('Select a supported bank or mobile wallet.'), { statusCode: 400 })
  let expectedAmount = null
  if (input.expectedAmount !== undefined && input.expectedAmount !== null && input.expectedAmount !== '') {
    expectedAmount = toAmount(input.expectedAmount)
    if (expectedAmount === null || expectedAmount > 10000000) {
      throw Object.assign(new Error('Expected amount must be between 0.01 and 10,000,000 ETB.'), { statusCode: 400 })
    }
  }

  let fields = cleanFields(input.fields)
  let rawSms = typeof input.rawSms === 'string' ? input.rawSms.trim() : ''
  let extractedAmount = null
  let senderName = fields.senderName
  let providerResponse = {}
  let image = null
  let imageContent = null
  let extractionReason = ''
  if (sourceType === 'SMS') {
    const parsed = parseDepositSms(rawSms, input.bank)
    if (parsed.error) throw Object.assign(new Error(parsed.error), { statusCode: 400 })
    fields = cleanFields({ ...parsed.fields, ...fields })
    extractedAmount = parsed.amount
    senderName = fields.senderName || parsed.senderName
    providerResponse = { extraction: 'sms', missingFields: parsed.missingFields }
    if (parsed.ambiguous) extractionReason = 'Could not identify a transaction ID in the pasted SMS.'
  } else if (sourceType === 'IMAGE') {
    const validatedImage = validateImage(input.image)
    if (validatedImage.error) throw Object.assign(new Error(validatedImage.error), { statusCode: 400 })
    image = validatedImage.image
    imageContent = validatedImage.content
    try {
      const extraction = await ocrAdapter({
        imageBase64: image.dataBase64,
        imageMimeType: image.mimeType,
        bank: input.bank,
        fetchImpl,
        env,
      })
      const fromText = extraction.text ? parseDepositSms(extraction.text, input.bank) : { fields: {}, amount: null, missingFields: [] }
      const visionFields = cleanFields(extraction.fields)
      fields = cleanFields({ ...fromText.fields, ...visionFields, ...fields })
      extractedAmount = toAmount(extraction.fields?.amount ?? extraction.amount) ?? fromText.amount
      senderName = fields.senderName || fromText.senderName
      providerResponse = { ocr: extraction.providerResponse || {}, missingFields: extraction.missingFields || [] }
      extractionReason = extraction.ambiguous ? extraction.reason || 'Screenshot extraction was ambiguous.' : ''
      if (!fields.transactionId) extractionReason ||= 'Could not identify a transaction ID in the screenshot.'
    } catch (error) {
      extractionReason = `Image scan needs manual review: ${String(error.message || 'OCR service failed.').slice(0, 250)}`
      providerResponse = { ocrError: extractionReason }
    }
  } else {
    const validated = validateBankFields(input.bank, fields)
    if (validated.error) throw Object.assign(new Error(validated.error), { statusCode: 400 })
    fields = validated.fields
  }

  const record = {
    userId,
    bank: input.bank,
    transactionId: fields.transactionId,
    sourceType,
    rawSms,
    fields,
    expectedAmount,
    extractedAmount,
    receiverAccount: fields.receiverAccount,
    senderName,
    providerResponse,
    image,
    imageContent,
  }
  const validatedFields = validateBankFields(input.bank, fields)
  const missingRequiredFields = validatedFields.error
    ? bankInfo.fields.filter(field => field.required && !fields[field.id]).map(field => field.id)
    : []

  if (record.transactionId) {
    const duplicate = await database.prepare(`
      SELECT id FROM deposits WHERE bank = $1 AND transaction_id = $2 LIMIT 1
    `).get(record.bank, record.transactionId)
    if (duplicate) {
      const duplicateId = await insertDuplicateAttempt(database, record, duplicate.id)
      return {
        depositId: duplicateId,
        status: 'DUPLICATE',
        reason: 'This bank transaction has already been submitted.',
        duplicateOf: Number(duplicate.id),
      }
    }
  }

  if (sourceType !== 'MANUAL' && (extractionReason || missingRequiredFields.length > 0)) {
    const reason = extractionReason || `Missing required fields: ${missingRequiredFields.join(', ')}.`
    const result = await insertDepositOrDuplicate(database, record)
    if (result.duplicateId) {
      return { depositId: result.duplicateId, status: 'DUPLICATE', reason: 'This bank transaction has already been submitted.', duplicateOf: result.duplicateOf }
    }
    const inserted = result.inserted
    const current = await persistProviderResult(database, inserted.id, 'PENDING_REVIEW', reason, providerResponse)
    return { depositId: inserted.id, status: current.status, reason: current.rejectReason, extracted: fields, extractedAmount }
  }
  if (validatedFields.error) {
    throw Object.assign(new Error(validatedFields.error), { statusCode: 400 })
  }

  const insertResult = await insertDepositOrDuplicate(database, record)
  if (insertResult.duplicateId) {
    return {
      depositId: insertResult.duplicateId,
      status: 'DUPLICATE',
      reason: 'This bank transaction has already been submitted.',
      duplicateOf: insertResult.duplicateOf,
    }
  }
  const inserted = insertResult.inserted

  const apiKey = env.VERIFY_ET_API_KEY?.trim() || apiCredentials.apiKey?.trim() || ''
  const receiverAccount = env.MERCHANT_RECEIVER_ACCOUNT?.trim() || ''
  const routeToReview = input.routeToReview !== false
  if (!apiKey || !receiverAccount) {
    const reason = !apiKey ? 'Verify.et API key is not configured.' : 'MERCHANT_RECEIVER_ACCOUNT is not configured.'
    const status = routeToReview ? 'PENDING_REVIEW' : 'ERROR'
    const current = await persistProviderResult(database, inserted.id, status, reason, { configurationError: reason })
    return { depositId: inserted.id, status: current.status, reason: current.rejectReason, extracted: fields, extractedAmount }
  }

  let apiUrl
  try {
    apiUrl = new URL(env.VERIFY_ET_API_URL?.trim() || 'https://verify.et/api/verify')
  } catch {
    const reason = 'VERIFY_ET_API_URL must be a valid URL.'
    const current = await persistProviderResult(database, inserted.id, routeToReview ? 'PENDING_REVIEW' : 'ERROR', reason, {})
    return { depositId: inserted.id, status: current.status, reason: current.rejectReason, extracted: fields, extractedAmount }
  }
  if (apiUrl.protocol !== 'https:' || !['verify.et', 'api.verify.et'].includes(apiUrl.hostname)
    || apiUrl.username || apiUrl.password || apiUrl.hash) {
    const reason = 'VERIFY_ET_API_URL must be an HTTPS verify.et API endpoint.'
    const current = await persistProviderResult(database, inserted.id, routeToReview ? 'PENDING_REVIEW' : 'ERROR', reason, {})
    return { depositId: inserted.id, status: current.status, reason: current.rejectReason, extracted: fields, extractedAmount }
  }

  try {
    apiUrl.searchParams.set('waitMs', '8000')
    let response = await fetchImpl(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'Idempotency-Key': `redsea-deposit-${record.bank}-${record.transactionId}`,
      },
      signal: AbortSignal.timeout(15000),
      body: JSON.stringify({
        bank: record.bank,
        reference: record.transactionId,
        settlementAccount: receiverAccount,
        ...(fields.accountSuffix ? { accountSuffix: fields.accountSuffix } : {}),
        ...(fields.phoneNumber ? { phone: fields.phoneNumber } : {}),
      }),
    })
    let body = await response.json().catch(() => null)
    if ((!response.ok && response.status !== 202) || !body || typeof body !== 'object') {
      throw new Error(body?.message || `Verify.et request failed (${response.status}).`)
    }
    let { data, verification } = verifyEtParts(body)
    let processingStatus = String(verification.processingStatus || verification.status || '').toLowerCase()
    const requestId = String(body.requestId || verification.requestId || '').slice(0, 200)
    for (let attempt = 0; attempt < 3
      && !['completed', 'failed'].includes(processingStatus)
      && data.verified !== true && verification.verified !== true
      && requestId; attempt += 1) {
      await new Promise(resolve => setTimeout(resolve, 1000))
      const pollUrl = new URL(`${apiUrl.pathname.replace(/\/+$/, '')}/${encodeURIComponent(requestId)}`, apiUrl.origin)
      response = await fetchImpl(pollUrl, {
        headers: { 'x-api-key': apiKey },
        signal: AbortSignal.timeout(7000),
      })
      body = await response.json().catch(() => null)
      if (!response.ok || !body || typeof body !== 'object') {
        throw new Error(body?.message || `Verify.et status request failed (${response.status}).`)
      }
      ;({ data, verification } = verifyEtParts(body))
      processingStatus = String(verification.processingStatus || verification.status || '').toLowerCase()
    }
    const verified = data.verified === true || verification.verified === true
    const actualAmount = toAmount(data.amount ?? verification.amount)
    const actualReceiver = receiverFrom(data)
    const accountMatched = receiverMatches(actualReceiver, receiverAccount, data.settlementAccountMatch?.matched)
    const amountMatchesExpected = amountMatches(actualAmount, expectedAmount)
      && (extractedAmount === null || amountMatches(actualAmount, extractedAmount))
    const finalBody = {
      ...body,
      extracted: { amount: extractedAmount, senderName },
      verification: { ...verification, processingStatus },
    }
    const providerSender = String(data.senderName || data.sender || senderName || '').slice(0, 120)
    if (processingStatus === 'failed' || data.verified === false || verification.verified === false) {
      const reason = String(body.message || verification.message || 'Verify.et could not confirm this transfer.').slice(0, 500)
      const current = await persistProviderResult(database, inserted.id, 'REJECTED', reason, finalBody, {
        verifiedAmount: actualAmount,
        receiverAccount: actualReceiver,
        senderName: providerSender,
      })
      return { depositId: inserted.id, status: current.status, reason: current.rejectReason, extracted: fields, extractedAmount }
    }
    if (!verified || !actualAmount || !accountMatched || !amountMatchesExpected) {
      const reason = !verified
        ? 'Verify.et did not return a final verified result.'
        : !actualAmount
          ? 'Verify.et did not return a valid transfer amount.'
          : !accountMatched
            ? 'Verified receiver does not match MERCHANT_RECEIVER_ACCOUNT.'
            : 'Verified amount does not match the expected or extracted amount.'
      const status = routeToReview ? 'PENDING_REVIEW' : 'ERROR'
      const current = await persistProviderResult(database, inserted.id, status, reason, finalBody, {
        verifiedAmount: actualAmount,
        receiverAccount: actualReceiver,
        senderName: providerSender,
      })
      return { depositId: inserted.id, status: current.status, reason: current.rejectReason, extracted: fields, extractedAmount }
    }
    const accepted = await creditDeposit(database, inserted.id, actualAmount,
      actualReceiver || receiverAccount, providerSender, finalBody)
    return { depositId: inserted.id, status: accepted.status, verifiedAmount: accepted.verifiedAmount, extracted: fields, extractedAmount }
  } catch (error) {
    const reason = `Verify.et could not complete verification: ${String(error.message || 'Provider error.').slice(0, 350)}`
    const current = await persistProviderResult(database, inserted.id, routeToReview ? 'PENDING_REVIEW' : 'ERROR', reason, {
      providerError: String(error.message || error).slice(0, 500),
    })
    return { depositId: inserted.id, status: current.status, reason: current.rejectReason, extracted: fields, extractedAmount }
  }
}

export async function approveDeposit({
  database,
  depositId,
  reviewer,
  reviewNote = '',
  transactionId,
  verifiedAmount,
  receiverAccount,
  fields,
  env = process.env,
}) {
  const submittedId = normalizeTransactionId(transactionId)
  let duplicateId = null
  let duplicateTransactionId = submittedId
  try {
    await database.exec('BEGIN')
    const deposit = await database.prepare(`
      SELECT id, user_id AS "userId", bank, transaction_id AS "transactionId",
        submitted_transaction_id AS "submittedTransactionId", status,
        verification_fields AS "verificationFields", expected_amount AS "expectedAmount",
        receiver_account AS "receiverAccount", provider_response AS "providerResponse",
        sender_name AS "senderName"
      FROM deposits WHERE id = $1 FOR UPDATE
    `).get(depositId)
    if (!deposit) throw Object.assign(new Error('Deposit not found.'), { statusCode: 404 })
    if (deposit.status !== 'PENDING_REVIEW') {
      throw Object.assign(new Error(`Only PENDING_REVIEW deposits can be approved. Current status: ${deposit.status}.`), { statusCode: 409 })
    }
    const finalTransactionId = submittedId || deposit.transactionId || ''
    duplicateTransactionId = finalTransactionId
    if (!finalTransactionId || finalTransactionId.length > 120) {
      throw Object.assign(new Error('Enter a valid transaction ID before approving this deposit.'), { statusCode: 400 })
    }
    const validation = validateBankFields(deposit.bank, {
      ...(deposit.verificationFields || {}),
      ...(fields || {}),
      transactionId: finalTransactionId,
    })
    if (validation.error) throw Object.assign(new Error(validation.error), { statusCode: 400 })
    const amount = toAmount(verifiedAmount)
    if (!amount || amount > 10000000) {
      throw Object.assign(new Error('Enter a verified deposit amount between 0.01 and 10,000,000 ETB.'), { statusCode: 400 })
    }
    if (deposit.expectedAmount !== null && deposit.expectedAmount !== undefined
      && Math.round(amount * 100) !== Math.round(Number(deposit.expectedAmount) * 100)) {
      throw Object.assign(new Error('Verified amount does not match the customer’s expected amount.'), { statusCode: 400 })
    }
    const requiredReceiver = env.MERCHANT_RECEIVER_ACCOUNT?.trim() || ''
    const actualReceiver = String(receiverAccount || deposit.receiverAccount || '').trim()
    if (!receiverMatches(actualReceiver, requiredReceiver, false)) {
      throw Object.assign(new Error('Enter the verified receiver account matching MERCHANT_RECEIVER_ACCOUNT.'), { statusCode: 400 })
    }
    await database.prepare(`
      UPDATE deposits SET transaction_id = $1, submitted_transaction_id = $1,
        verification_fields = $2::jsonb, review_note = $3, updated_at = NOW()
      WHERE id = $4 AND status = 'PENDING_REVIEW'
    `).run(finalTransactionId, JSON.stringify(validation.fields), reviewNote, depositId)
    const result = await creditDeposit(
      database,
      depositId,
      amount,
      actualReceiver,
      deposit.senderName || validation.fields.senderName,
      { ...(deposit.providerResponse || {}), manualReview: true, reviewNote },
      reviewer,
      true,
    )
    await database.exec('COMMIT')
    return result
  } catch (error) {
    await database.exec('ROLLBACK')
    if (error.code === '23505' && duplicateTransactionId) {
      const existing = await database.prepare(`
        SELECT id FROM deposits WHERE bank = $1 AND transaction_id = $2 LIMIT 1
      `).get((await database.prepare('SELECT bank FROM deposits WHERE id = $1').get(depositId))?.bank, duplicateTransactionId)
      if (existing) {
        duplicateId = Number(existing.id)
        await database.prepare(`
          UPDATE deposits SET transaction_id = NULL, submitted_transaction_id = $1,
            duplicate_of = $2, status = 'DUPLICATE',
            reject_reason = 'This bank transaction has already been submitted.',
            reviewed_by = $3, reviewed_at = NOW(), review_note = $4, updated_at = NOW()
          WHERE id = $5 AND status = 'PENDING_REVIEW'
        `).run(duplicateTransactionId, duplicateId, reviewer, reviewNote, depositId)
        return { status: 'DUPLICATE', duplicateOf: duplicateId }
      }
    }
    throw error
  }
}

export async function rejectDeposit({ database, depositId, reviewer, reviewNote }) {
  await database.exec('BEGIN')
  try {
    const result = await database.prepare(`
      UPDATE deposits SET status = 'REJECTED', reject_reason = $1,
        reviewed_by = $2, reviewed_at = NOW(), review_note = $1, updated_at = NOW()
      WHERE id = $3 AND status = 'PENDING_REVIEW'
      RETURNING id
    `).get(reviewNote, reviewer, depositId)
    if (!result) {
      const current = await database.prepare('SELECT status FROM deposits WHERE id = $1').get(depositId)
      throw Object.assign(new Error(current
        ? `Only PENDING_REVIEW deposits can be rejected. Current status: ${current.status}.`
        : 'Deposit not found.'), { statusCode: current ? 409 : 404 })
    }
    await database.exec('COMMIT')
    return { status: 'REJECTED' }
  } catch (error) {
    await database.exec('ROLLBACK')
    throw error
  }
}

export { BANKS_CONFIG, getBankConfig, imageMimeTypes, validateImage }
