function parseOcrFields(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  const fields = value.fields && typeof value.fields === 'object' && !Array.isArray(value.fields)
    ? value.fields
    : value
  return {
    transactionId: typeof fields.transactionId === 'string' ? fields.transactionId.trim() : '',
    amount: fields.amount === undefined || fields.amount === null ? null : Number(fields.amount),
    accountSuffix: typeof fields.accountSuffix === 'string' ? fields.accountSuffix.replace(/\D/g, '') : '',
    phoneNumber: typeof fields.phoneNumber === 'string' ? fields.phoneNumber.trim() : '',
    receiverAccount: typeof fields.receiverAccount === 'string' ? fields.receiverAccount.trim() : '',
    senderName: typeof fields.senderName === 'string' ? fields.senderName.trim().slice(0, 120) : '',
  }
}

export async function extractDepositImage({
  imageBase64,
  imageMimeType,
  bank,
  fetchImpl = fetch,
  env = process.env,
}) {
  const endpoint = env.DEPOSIT_OCR_API_URL?.trim()
  if (!endpoint) {
    return {
      fields: {},
      text: '',
      ambiguous: true,
      reason: 'Image scanning is not configured. The screenshot was sent to admin review.',
      providerResponse: { adapter: 'unconfigured' },
    }
  }

  let ocrUrl
  try {
    ocrUrl = new URL(endpoint)
  } catch {
    throw new Error('DEPOSIT_OCR_API_URL must be a valid HTTPS URL.')
  }
  const isLocal = ['localhost', '127.0.0.1'].includes(ocrUrl.hostname)
  if ((ocrUrl.protocol !== 'https:' && !isLocal) || ocrUrl.username || ocrUrl.password || ocrUrl.hash) {
    throw new Error('DEPOSIT_OCR_API_URL must use HTTPS and must not contain credentials or a fragment.')
  }

  const headers = { 'Content-Type': 'application/json' }
  if (env.DEPOSIT_OCR_API_KEY?.trim()) {
    headers.Authorization = `Bearer ${env.DEPOSIT_OCR_API_KEY.trim()}`
  }
  const response = await fetchImpl(ocrUrl, {
    method: 'POST',
    headers,
    signal: AbortSignal.timeout(15000),
    body: JSON.stringify({ bank, imageMimeType, imageBase64 }),
  })
  const body = await response.json().catch(() => null)
  if (!response.ok || !body || typeof body !== 'object') {
    throw new Error(`Image OCR service failed (${response.status}).`)
  }
  const text = typeof body.text === 'string' ? body.text.slice(0, 12000) : ''
  const fields = parseOcrFields(body)
  const ambiguous = body.ambiguous === true
    || (!fields.transactionId && !text)
  return {
    fields,
    text,
    ambiguous,
    reason: ambiguous ? 'The screenshot could not be read clearly. It was sent to admin review.' : '',
    providerResponse: body,
  }
}
