import { createHmac, timingSafeEqual } from 'node:crypto'

export function paymentVerificationTimestamp(value, now = Date.now()) {
  if (typeof value !== 'string' || !/^(?:\d{10}|\d{13})$/.test(value)) return null
  const milliseconds = value.length === 10 ? Number(value) * 1000 : Number(value)
  return Number.isSafeInteger(milliseconds) && Math.abs(now - milliseconds) <= 5 * 60 * 1000
    ? milliseconds
    : null
}

export function paymentVerificationSignatureIsValid(secret, timestamp, rawBody, signature) {
  if (typeof secret !== 'string' || !secret || typeof signature !== 'string') return false
  const expected = createHmac('sha256', secret)
    .update(`${timestamp}.${rawBody}`)
    .digest()
  return signature.split(',').some(part => {
    const encoded = part.trim().replace(/^sha256=/i, '')
    if (!/^[a-f0-9]{64}$/i.test(encoded)) return false
    const actual = Buffer.from(encoded, 'hex')
    return actual.length === expected.length && timingSafeEqual(actual, expected)
  })
}

export function parsePaymentVerificationPayload(rawBody) {
  let payload
  try {
    payload = JSON.parse(rawBody)
  } catch {
    return { error: 'Request must contain valid JSON.' }
  }
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { error: 'Request must contain a JSON object.' }
  }
  if (['provider', 'payer_phone', 'raw_message', 'request_id'].some(field =>
    payload[field] !== undefined && typeof payload[field] !== 'string')) {
    return { error: 'Optional payment evidence fields must be text.' }
  }

  const transactionId = typeof payload.transaction_id === 'string' ? payload.transaction_id.trim() : ''
  const amountCents = payload.amount_cents
  const currency = typeof payload.currency === 'string' ? payload.currency.trim().toUpperCase() : ''
  const provider = typeof payload.provider === 'string' ? payload.provider.trim() : ''
  const payerPhone = typeof payload.payer_phone === 'string' ? payload.payer_phone.trim() : ''
  const rawMessage = typeof payload.raw_message === 'string' ? payload.raw_message.trim() : ''
  const requestId = typeof payload.request_id === 'string' ? payload.request_id.trim() : ''

  if (!transactionId || transactionId.length > 2048
    || !Number.isSafeInteger(amountCents) || amountCents < 1 || amountCents > 10000000000
    || !currency || currency.length > 8
    || provider.length > 120 || payerPhone.length > 40 || rawMessage.length > 4000
    || requestId.length > 160) {
    return { error: 'Payment evidence fields are missing or invalid.' }
  }

  return {
    payload: {
      transactionId,
      amountCents,
      currency,
      provider,
      payerPhone,
      rawMessage,
      requestId,
    },
  }
}

export function resolvePaymentVerificationMatch(evidence, matches) {
  if (evidence.currency !== 'ETB') {
    return { reason: 'Payment evidence is not in ETB; it remains pending for manual review.' }
  }
  if (matches.length === 0) {
    return { reason: 'No pending manual or COREPAY deposit matched this transfer reference.' }
  }
  if (matches.length > 1) {
    return { reason: 'This transfer reference matches more than one pending deposit and needs manual review.' }
  }

  const target = matches[0]
  const targetAmount = target.type === 'payment'
    ? Number(target.amount)
    : Number(target.expectedAmount ?? target.extractedAmount)
  if (!Number.isFinite(targetAmount)
    || Math.round(targetAmount * 100) !== evidence.amountCents) {
    return {
      target,
      reason: 'The ETB amount does not exactly match the pending deposit; it remains pending for manual review.',
    }
  }
  if (target.type === 'payment' && target.currency !== 'ETB') {
    return {
      target,
      reason: 'The pending payment is not denominated in ETB; it remains pending for manual review.',
    }
  }
  return { target, reason: '' }
}
