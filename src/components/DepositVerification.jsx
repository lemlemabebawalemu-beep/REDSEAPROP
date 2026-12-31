import { useCallback, useEffect, useRef, useState } from 'react'
import { BANKS_CONFIG } from '../../banksConfig.mjs'
import './DepositVerification.css'

const depositStatuses = new Set(['PENDING', 'ACCEPTED', 'REJECTED', 'DUPLICATE', 'ERROR', 'PENDING_REVIEW'])

async function depositRequest(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  })
  const result = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(result.error || `Deposit request failed (${response.status}).`)
  return result
}

function readImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(',')[1] || '')
    reader.onerror = () => reject(new Error('Could not read the selected screenshot.'))
    reader.readAsDataURL(file)
  })
}

export default function DepositVerification({ onDepositChanged }) {
  const [banks, setBanks] = useState(BANKS_CONFIG)
  const [bank, setBank] = useState(BANKS_CONFIG[0].id)
  const [mode, setMode] = useState('MANUAL')
  const [fields, setFields] = useState({})
  const [expectedAmount, setExpectedAmount] = useState('')
  const [rawSms, setRawSms] = useState('')
  const [smsPreview, setSmsPreview] = useState(null)
  const [imageFile, setImageFile] = useState(null)
  const [imagePreview, setImagePreview] = useState('')
  const [routeToReview, setRouteToReview] = useState(true)
  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const imageInputRef = useRef(null)
  const bankFields = banks.find(item => item.id === bank)?.fields || []

  const loadHistory = useCallback(async () => {
    const result = await depositRequest('/api/deposits')
    setHistory(result.deposits || [])
  }, [])

  useEffect(() => {
    let active = true
    Promise.all([
      depositRequest('/api/deposits/config'),
      depositRequest('/api/deposits'),
    ]).then(([config, result]) => {
      if (!active) return
      setBanks(config.banks || BANKS_CONFIG)
      setHistory(result.deposits || [])
    }).catch(requestError => {
      if (active) setError(requestError.message)
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!imageFile) {
      setImagePreview('')
      return undefined
    }
    const preview = URL.createObjectURL(imageFile)
    setImagePreview(preview)
    return () => URL.revokeObjectURL(preview)
  }, [imageFile])

  function changeMode(nextMode) {
    setMode(nextMode)
    setError('')
    setNotice('')
  }

  function changeBank(nextBank) {
    setBank(nextBank)
    setFields({})
    setSmsPreview(null)
  }

  async function extractSms() {
    setError('')
    setNotice('')
    try {
      const result = await depositRequest('/api/deposits/extract-sms', {
        method: 'POST',
        body: JSON.stringify({ bank, rawSms }),
      })
      setFields(current => ({ ...current, ...(result.fields || {}) }))
      setSmsPreview(result)
      if (result.amount && !expectedAmount) setExpectedAmount(String(result.amount))
      setNotice(result.ambiguous
        ? 'Some details could not be extracted. Complete the missing fields or send it to admin review.'
        : 'SMS details extracted. Review them before submitting.')
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  function updateField(field, value) {
    setFields(current => ({ ...current, [field]: value }))
    if (mode === 'SMS') setSmsPreview(null)
  }

  async function submitDeposit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      let finalFields = fields
      if (mode === 'SMS') {
        const parsed = smsPreview || await depositRequest('/api/deposits/extract-sms', {
          method: 'POST',
          body: JSON.stringify({ bank, rawSms }),
        })
        finalFields = { ...(parsed.fields || {}), ...fields }
        setFields(finalFields)
        setSmsPreview(parsed)
        if (parsed.amount && !expectedAmount) setExpectedAmount(String(parsed.amount))
      }
      const payload = {
        sourceType: mode,
        bank,
        fields: finalFields,
        expectedAmount: expectedAmount || undefined,
        routeToReview,
      }
      if (mode === 'SMS') payload.rawSms = rawSms
      if (mode === 'IMAGE') {
        if (!imageFile) throw new Error('Choose a bank transfer screenshot first.')
        payload.image = {
          fileName: imageFile.name,
          mimeType: imageFile.type,
          dataBase64: await readImage(imageFile),
        }
      }
      const result = await depositRequest('/api/deposits', {
        method: 'POST',
        body: JSON.stringify(payload),
      })
      setNotice(result.reason
        ? `${result.status}: ${result.reason}`
        : result.status === 'ACCEPTED'
          ? `Deposit accepted. ${Number(result.verifiedAmount).toLocaleString()} ETB was added to your deposit wallet.`
          : result.status === 'DUPLICATE'
            ? 'This transaction has already been submitted and was not credited again.'
            : `${result.status}: Your deposit was not credited.`)
      if (result.status === 'ACCEPTED') onDepositChanged?.()
      await loadHistory()
      if (result.status === 'ACCEPTED' || result.status === 'PENDING_REVIEW' || result.status === 'DUPLICATE') {
        setFields({})
        setRawSms('')
        setSmsPreview(null)
        setImageFile(null)
        if (imageInputRef.current) imageInputRef.current.value = ''
      }
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="deposit-verification">
      <header className="deposit-heading">
        <div>
          <span>VERIFY.ET WALLET DEPOSIT</span>
          <h2>Deposit to your wallet</h2>
          <p>Only a transfer confirmed for the configured merchant account is credited. Unclear submissions can go to admin review.</p>
        </div>
      </header>
      {error && <p className="deposit-alert deposit-alert-error" role="alert">{error}</p>}
      {notice && <p className="deposit-alert deposit-alert-notice" role="status">{notice}</p>}
      {loading ? <p className="deposit-muted">Loading deposit details…</p> : (
        <>
          <div className="deposit-mode-tabs" role="tablist" aria-label="Deposit input mode">
            {[
              ['MANUAL', 'Manual'],
              ['SMS', 'Full SMS paste'],
              ['IMAGE', 'Screenshot / image'],
            ].map(([id, label]) => (
              <button type="button" role="tab" aria-selected={mode === id} className={mode === id ? 'active' : ''} key={id} onClick={() => changeMode(id)}>
                {label}
              </button>
            ))}
          </div>
          <form className="deposit-form" onSubmit={submitDeposit}>
            <label>
              <span>Bank or mobile wallet</span>
              <select value={bank} onChange={event => changeBank(event.target.value)}>
                {banks.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
              </select>
            </label>
            {mode === 'SMS' && (
              <label className="deposit-full-row">
                <span>Paste the complete bank transfer SMS</span>
                <textarea value={rawSms} onChange={event => {
                  setRawSms(event.target.value)
                  setSmsPreview(null)
                }} maxLength={12000} rows={5} required />
                <button className="deposit-secondary-button" type="button" onClick={extractSms}>Extract transaction details</button>
              </label>
            )}
            {mode === 'IMAGE' && (
              <label className="deposit-full-row">
                <span>Bank transfer screenshot (JPEG, PNG, or WebP, up to 5 MB)</span>
                <input ref={imageInputRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={event => {
                  const file = event.target.files?.[0] || null
                  setImageFile(file)
                  setError('')
                }} required={!imageFile} />
                {imagePreview && <img className="deposit-image-preview" src={imagePreview} alt="Selected transfer screenshot preview" />}
                <small>The screenshot is scanned by the configured OCR/Vision adapter. Unclear results are routed to admin review.</small>
              </label>
            )}
            {bankFields.map(field => (
              <label key={field.id}>
                <span>{field.label}{field.required ? ' *' : ''}</span>
                <input
                  value={fields[field.id] || ''}
                  onChange={event => updateField(field.id, field.inputMode === 'numeric'
                    ? event.target.value.replace(/\D/g, '').slice(0, field.maxLength)
                    : event.target.value)}
                  maxLength={field.maxLength || 120}
                  pattern={field.pattern}
                  inputMode={field.inputMode}
                  required={field.required}
                />
              </label>
            ))}
            {smsPreview && (
              <div className={`deposit-extraction-preview${smsPreview.ambiguous ? ' is-ambiguous' : ''}`} role="status">
                <strong>{smsPreview.ambiguous ? 'Needs a quick check' : 'Extracted from SMS'}</strong>
                <span>Transaction: {smsPreview.fields?.transactionId || 'Not found'}</span>
                <span>Amount: {smsPreview.amount ? `${Number(smsPreview.amount).toLocaleString()} ETB` : 'Not found'}</span>
                {smsPreview.fields?.accountSuffix && <span>Account suffix: {smsPreview.fields.accountSuffix}</span>}
                {smsPreview.fields?.phoneNumber && <span>Phone: {smsPreview.fields.phoneNumber}</span>}
              </div>
            )}
            <label>
              <span>Expected amount (ETB, optional)</span>
              <input type="number" min="0.01" max="10000000" step="0.01" value={expectedAmount} onChange={event => setExpectedAmount(event.target.value)} />
            </label>
            <label className="deposit-review-option">
              <input type="checkbox" checked={routeToReview} onChange={event => setRouteToReview(event.target.checked)} />
              <span>Send verification failures or timeouts to admin review</span>
            </label>
            <button className="deposit-submit-button" type="submit" disabled={busy}>
              {busy ? 'Verifying…' : mode === 'IMAGE' ? 'Scan and verify deposit' : 'Verify deposit'}
            </button>
          </form>
          <section className="deposit-history">
            <div className="deposit-history-heading">
              <h3>Deposit history</h3>
              <button type="button" className="deposit-secondary-button" onClick={() => loadHistory().catch(requestError => setError(requestError.message))}>Refresh</button>
            </div>
            {history.length === 0 ? <p className="deposit-muted">No deposit attempts yet.</p> : history.map(item => {
              const status = depositStatuses.has(item.status) ? item.status : 'ERROR'
              return (
                <article className="deposit-history-item" key={item.id}>
                  <div>
                    <strong>{item.bank.toUpperCase()} · {item.transactionId || 'Transaction ID pending'}</strong>
                    <span>{item.sourceType} · {new Date(item.createdAt).toLocaleString()}</span>
                    {(item.verifiedAmount || item.extractedAmount || item.expectedAmount) && (
                      <small>Verified {Number(item.verifiedAmount || 0).toLocaleString()} ETB
                        {!item.verifiedAmount && item.extractedAmount ? ` · Extracted ${Number(item.extractedAmount).toLocaleString()} ETB` : ''}
                        {item.expectedAmount ? ` · Expected ${Number(item.expectedAmount).toLocaleString()} ETB` : ''}
                      </small>
                    )}
                    {(item.rejectReason || item.reviewNote) && <small>{item.rejectReason || item.reviewNote}</small>}
                    {item.duplicateOf && <small>Duplicate of deposit #{item.duplicateOf}</small>}
                  </div>
                  <span className={`deposit-status-badge status-${status.toLowerCase()}`}>{status.replace('_', ' ')}</span>
                </article>
              )
            })}
          </section>
        </>
      )}
    </section>
  )
}
