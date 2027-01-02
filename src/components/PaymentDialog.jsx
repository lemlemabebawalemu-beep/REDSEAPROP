import { useEffect, useState } from 'react'
import { useLanguage } from '../contexts/LanguageContext'
import { useSiteSettings } from '../contexts/SiteSettingsContext'
import { getMarketplaceCategoryLabel } from '../utils/marketplaceCategories'
import './PaymentDialog.css'

async function paymentRequest(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  })
  const result = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(result.error || `Payment request failed (${response.status}).`)
  return result
}

function readFileAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(',')[1] || '')
    reader.onerror = () => reject(new Error('Could not read the selected receipt file.'))
    reader.readAsDataURL(file)
  })
}

const providerOfficialLogoUrls = {
  chapa: 'https://chapa.co/favicon.ico',
  arifpay: 'https://arifpay.net/arifpaylogo.svg',
  santimpay: 'https://santimpay.com/favicon.ico',
  lakipay: 'https://lakipay.com/favicon.ico',
  'verify-et': 'https://verify.et/favicon.svg',
}

function providerInitials(name) {
  return String(name || 'Payment')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part[0])
    .join('')
    .toUpperCase()
}

export default function PaymentDialog({
  purpose,
  listingId,
  purchaseRequestId,
  purchaseRequest,
  listing,
  creditTopUp = false,
  singleViewPrice = 0,
  remainingViewCredits = 0,
  onClose,
  onPaid,
}) {
  const { t } = useLanguage()
  const siteSettings = useSiteSettings()
  const [methods, setMethods] = useState(null)
  const [accessSettings, setAccessSettings] = useState(null)
  const [selectedFastPayAccountId, setSelectedFastPayAccountId] = useState('')
  const [selectedGatewayId, setSelectedGatewayId] = useState('')
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState('')
  const [paymentAmountInput, setPaymentAmountInput] = useState(String(Number(singleViewPrice || 0)))
  const [transaction, setTransaction] = useState(null)
  const [transactionId, setTransactionId] = useState('')
  const [verificationReference, setVerificationReference] = useState('')
  const [verificationAccountSuffix, setVerificationAccountSuffix] = useState('')
  const [verificationPhone, setVerificationPhone] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let active = true
    paymentRequest('/api/payments/methods')
      .then(result => {
        if (!active) return
        setMethods(result.methods)
        setSelectedFastPayAccountId(String(result.methods.fastPay.accounts[0]?.id || ''))
        const gateways = result.methods.gateways || []
        const activeGateway = gateways.find(item =>
          item.id === result.methods.activeProvider && item.enabled)
        const preferredGatewayId = String(activeGateway?.id || gateways[0]?.id || '')
        setSelectedGatewayId(preferredGatewayId)
        const preferredMethod = result.methods.activeProvider === 'chapa' && result.methods.chapa?.enabled
          ? 'chapa'
          : activeGateway
            ? 'gateway'
            : result.methods.fastPay?.enabled
              ? 'fastpay'
              : result.methods.chapa?.enabled
                ? 'chapa'
                : preferredGatewayId
                  ? 'gateway'
                  : ''
        setSelectedPaymentMethod(preferredMethod)
      })
      .catch(requestError => { if (active) setError(requestError.message) })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (purpose !== 'listing_unlock') return undefined
    let active = true
    paymentRequest('/api/payments/eligibility')
      .then(result => { if (active) setAccessSettings(result) })
      .catch(requestError => { if (active) setError(requestError.message) })
    return () => { active = false }
  }, [purpose])

  useEffect(() => {
    setPaymentAmountInput(String(Number(singleViewPrice || 0)))
  }, [singleViewPrice])

  useEffect(() => {
    if (!transaction?.txRef || transaction.status !== 'proof_submitted'
      || transaction.verifyStatus === 'needs_review') return undefined
    const timer = window.setInterval(async () => {
      try {
        const result = await paymentRequest(`/api/payments/transactions/${encodeURIComponent(transaction.txRef)}`)
        setTransaction(current => ({ ...current, ...result }))
        if (result.status === 'paid') {
          setNotice(creditTopUp
            ? 'Payment approved. Your reusable view credits are ready.'
            : purpose === 'listing_unlock'
              ? 'Payment approved. The property details are now available.'
              : purpose === 'marketplace_purchase'
                ? 'Full purchase payment approved.'
                : 'Room booking deposit approved.')
          window.clearInterval(timer)
          onPaid?.(
            purpose === 'listing_unlock' ? listingId : undefined,
            result.remainingViewCredits,
          )
        } else if (result.status === 'rejected') {
          setNotice(result.reviewNote || 'Receipt was not approved. Contact the property office or submit a new payment.')
          window.clearInterval(timer)
        }
      } catch (requestError) {
        setError(requestError.message)
      }
    }, 1000)
    return () => window.clearInterval(timer)
  }, [creditTopUp, listingId, onPaid, purpose, transaction?.txRef, transaction?.status, transaction?.verifyStatus])

  async function beginPayment(method, fastPayAccountId, gatewayProviderId) {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await paymentRequest('/api/payments', {
        method: 'POST',
        body: JSON.stringify({
          purpose,
          method,
          listingId,
          purchaseRequestId,
          fastPayAccountId,
          gatewayProviderId,
          paymentAmount: purpose === 'listing_unlock' ? totalViewPrice : undefined,
        }),
      })
      if (result.freeView || result.paid) {
        setNotice(result.freeView
          ? 'Your free bonus view is unlocked.'
          : creditTopUp
            ? 'Payment is complete. Your view credits have been added.'
            : purpose === 'marketplace_purchase'
              ? 'Full purchase payment is complete.'
              : 'Payment is complete.')
        onPaid?.(
          purpose === 'listing_unlock' ? listingId : undefined,
          result.remainingViewCredits,
        )
        return
      }
      setTransaction(result.transaction)
      if (result.checkoutUrl) {
        window.location.assign(result.checkoutUrl)
        return
      }
      setMethods(current => ({ ...current, instructions: result.instructions }))
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  async function submitReceipt(event) {
    event.preventDefault()
    const file = event.currentTarget.elements.receipt?.files?.[0]
    const automaticVerification = Boolean(methods?.verifyEt?.enabled && instruction?.verifyEtBank)
    const isFastPayTransaction = transaction?.method === 'fastpay'
    const proofFields = methods?.fastPay?.proofFields || {}
    const transactionIdVisible = isFastPayTransaction && proofFields.transactionIdVisible !== false
    const transactionIdRequired = transactionIdVisible && proofFields.transactionIdRequired === true
    const receiptVisible = !isFastPayTransaction || proofFields.receiptVisible !== false
    const receiptRequired = receiptVisible && (isFastPayTransaction
      ? proofFields.receiptRequired !== false && !automaticVerification
      : !automaticVerification)
    if (!transaction?.txRef) {
      setError('Payment transaction is missing.')
      return
    }
    if (transactionIdRequired && !transactionId.trim()) {
      setError('Enter the transfer transaction ID.')
      return
    }
    if (receiptRequired && !file) {
      setError('Choose a transfer receipt to submit.')
      return
    }
    if (automaticVerification && !verificationReference.trim()) {
      setError('Enter the transfer receipt or transaction reference.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const body = {
        transactionId: transactionIdVisible ? transactionId.trim() : undefined,
        verifyBank: automaticVerification ? instruction.verifyEtBank : undefined,
        verifyReference: automaticVerification ? verificationReference.trim() : undefined,
        verifyAccountSuffix: automaticVerification ? verificationAccountSuffix.trim() : undefined,
        verifyPhone: automaticVerification ? verificationPhone.trim() : undefined,
      }
      if (file) {
        body.fileName = file.name
        body.mimeType = file.type
        body.dataBase64 = await readFileAsBase64(file)
      }
      const result = await paymentRequest(`/api/payments/transactions/${encodeURIComponent(transaction.txRef)}/receipt`, {
        method: 'POST',
        body: JSON.stringify(body),
      })
      setTransaction(current => ({
        ...current,
        status: result.status,
        verifyStatus: result.verifyStatus,
        reviewNote: result.reviewNote,
      }))
      setNotice(result.message || (creditTopUp
        ? 'Receipt sent. Your view credits will be added after Root verifies the transfer.'
        : purpose === 'marketplace_purchase'
          ? 'Receipt sent. Your full purchase payment will be confirmed after Root verifies the transfer.'
          : purpose === 'listing_unlock'
            ? 'Receipt sent. Your details will unlock after Root verifies the transfer.'
            : 'Receipt sent. Your room deposit will be confirmed after Root verifies the transfer.'))
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const instruction = methods?.instructions
  const automaticVerification = Boolean(methods?.verifyEt?.enabled && instruction?.verifyEtBank)
  const fastPayEnabled = methods?.fastPay?.enabled
  const chapaEnabled = methods?.chapa?.enabled
  const fastPayAccounts = methods?.fastPay?.accounts || []
  const gatewayProviders = methods?.gateways || []
  const baseViewPrice = Number(singleViewPrice || 0)
  const unitPriceCents = Math.round(baseViewPrice * 100)
  const totalViewPrice = Math.round((Number(paymentAmountInput) || 0) * 100) / 100
  const totalAmountCents = Math.round(totalViewPrice * 100)
  const eligibleViewCredits = unitPriceCents > 0
    ? Math.floor(totalAmountCents / unitPriceCents)
    : 0
  const remainderAmount = (totalAmountCents - eligibleViewCredits * unitPriceCents) / 100
  const maximumPaymentAmount = unitPriceCents > 0
    ? (unitPriceCents * 1001 - 1) / 100
    : undefined
  const canPurchaseCredits = purpose !== 'listing_unlock'
    || (eligibleViewCredits >= 1 && eligibleViewCredits <= 1000)
  const unlockDuration = accessSettings?.listingUnlockDuration || siteSettings.listingUnlockDuration || '24h'
  const sessionValue = Number(accessSettings?.listingUnlockSessionValue || siteSettings.listingUnlockSessionValue || 1)
  const sessionUnit = (accessSettings?.listingUnlockSessionUnit || siteSettings.listingUnlockSessionUnit) === 'minutes'
    ? 'minutes'
    : 'hours'
  const accessDurationText = unlockDuration === 'never'
    ? t('Until you leave the property details')
    : unlockDuration === 'session'
      ? `${t('Until you leave or for')} ${sessionValue} ${t(sessionUnit)}`
      : unlockDuration === 'weekly'
        ? `${Number(accessSettings?.listingUnlockWeeks || siteSettings.listingUnlockWeeks || 1)} ${t(Number(accessSettings?.listingUnlockWeeks || siteSettings.listingUnlockWeeks || 1) === 1 ? 'week' : 'weeks')}`
        : `${Number(accessSettings?.listingUnlockHours || siteSettings.listingUnlockHours || 24)} ${t('hours')}`
  const formatEtb = amount => Number(amount).toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })

  return (
    <div className="payment-dialog-backdrop" role="presentation" onMouseDown={event => {
      if (event.target === event.currentTarget) onClose()
    }}>
      <section className="payment-dialog" role="dialog" aria-modal="true" aria-labelledby="payment-dialog-title">
        <button className="payment-dialog-close" type="button" onClick={onClose} aria-label={t('Close')}>×</button>
        <span className="payment-dialog-eyebrow">{t('SECURE PAYMENT')}</span>
        <h2 id="payment-dialog-title">
          {creditTopUp
            ? 'Add property view credits · የንብረት እይታ ክሬዲት ይጨምሩ'
            : purpose === 'listing_unlock'
            ? 'Unlock property details · የንብረት ዝርዝሮችን ይክፈቱ'
            : purpose === 'marketplace_purchase'
              ? t('Pay full purchase amount')
              : t('Pay room deposit')}
        </h2>
        <p>{t('Choose how to pay.')}</p>

        {purpose === 'listing_unlock' && (
          <div className="payment-listing-summary">
            {listing && (
              <>
                <span>{t('You are unlocking this listing:')}</span>
                <strong className="payment-listing-title">{listing.title}</strong>
                <span className="payment-listing-category">{t(getMarketplaceCategoryLabel(listing.category))}</span>
              </>
            )}
            {creditTopUp && <span>{t('Buy reusable view credits for any approved property listing.')}</span>}
            <div className="payment-view-fee">
              <span>{t('Single-view fee')}</span>
              <strong>{formatEtb(baseViewPrice)} ETB</strong>
            </div>
            <div className="payment-credit-selector">
              <span>{t('Choose a preset or enter an amount')}</span>
              <div className="payment-credit-presets" aria-label={t('View credit quantity')}>
                {[1, 2, 3, 5, 10].map(count => (
                  <button
                    className={eligibleViewCredits === count && remainderAmount === 0 ? 'selected' : ''}
                    type="button"
                    key={count}
                    aria-pressed={eligibleViewCredits === count && remainderAmount === 0}
                    onClick={() => setPaymentAmountInput(String((unitPriceCents * count) / 100))}
                  >
                    {count}×
                  </button>
                ))}
              </div>
              <label>
                <span>{t('Amount to pay (ETB)')}</span>
                <input
                  type="number"
                  min={baseViewPrice}
                  max={maximumPaymentAmount}
                  step="0.01"
                  value={paymentAmountInput}
                  onChange={event => {
                    if (/^\d*\.?\d{0,2}$/.test(event.target.value)) setPaymentAmountInput(event.target.value)
                  }}
                  onBlur={() => {
                    if (paymentAmountInput === '' || !Number.isFinite(Number(paymentAmountInput))) {
                      setPaymentAmountInput(String(baseViewPrice))
                    }
                  }}
                />
              </label>
            </div>
            <div className="payment-view-total">
              <span>{t('Total to pay')}</span>
              <strong>{formatEtb(totalViewPrice)} ETB</strong>
            </div>
            <p className="payment-view-credit-balance">
              {formatEtb(baseViewPrice)} ETB {t('per view')} · <strong>{eligibleViewCredits}</strong> {t('eligible view credits')}
              {remainderAmount > 0 && ` · ${formatEtb(remainderAmount)} ETB remainder`}
            </p>
            <p className="payment-view-credit-balance">
              {t('Available view credits')}: <strong>{Number(remainingViewCredits || 0)}</strong>
              {' · '}{t('After payment')}: <strong>{Number(remainingViewCredits || 0) + eligibleViewCredits}</strong>
            </p>
            <p>
              <strong>{t('Access duration')}:</strong> {accessDurationText}.
              {unlockDuration === 'never' && ` ${t('The view credit is deducted when the detail opens.')}`}
            </p>
          </div>
        )}
        {purpose === 'marketplace_purchase' && purchaseRequest && (
          <div className="payment-listing-summary">
            <span>{t('Purchase or booking inquiry')}</span>
            <strong className="payment-listing-title">{purchaseRequest.listingTitle}</strong>
            <span>{t(getMarketplaceCategoryLabel(purchaseRequest.category))} · {purchaseRequest.quantity} {purchaseRequest.unit}</span>
            {purchaseRequest.checkInDate && purchaseRequest.checkOutDate && (
              <span>{purchaseRequest.checkInDate} – {purchaseRequest.checkOutDate}</span>
            )}
            <div className="payment-view-fee">
              <span>{t('Full amount due')}</span>
              <strong>{formatEtb(purchaseRequest.paymentDue ?? purchaseRequest.totalPrice)} ETB</strong>
            </div>
          </div>
        )}

        {error && <p className="payment-dialog-error" role="alert">{t(error)}</p>}
        {notice && <p className="payment-dialog-notice" role="status">{t(notice)}</p>}

        {!transaction && !notice && (
          <div className="payment-method-options">
            {methods && (
              <div className="payment-provider-switcher" aria-label={t('Payment provider')}>
                {fastPayEnabled && <button type="button" className={selectedPaymentMethod === 'fastpay' ? 'selected' : ''} onClick={() => setSelectedPaymentMethod('fastpay')}><span className="payment-provider-badge">FP</span>FastPay</button>}
                {chapaEnabled && <button type="button" className={selectedPaymentMethod === 'chapa' ? 'selected' : ''} onClick={() => setSelectedPaymentMethod('chapa')}><img className="payment-provider-logo" src={providerOfficialLogoUrls.chapa} alt="" />Chapa</button>}
                {gatewayProviders.map(provider => (
                  <button
                    type="button"
                    key={provider.id}
                    className={selectedPaymentMethod === 'gateway' && selectedGatewayId === provider.id ? 'selected' : ''}
                    onClick={() => {
                      setSelectedGatewayId(provider.id)
                      setSelectedPaymentMethod('gateway')
                    }}
                  >
                    {provider.logoUrl || providerOfficialLogoUrls[provider.id]
                      ? <img className="payment-provider-logo" src={provider.logoUrl || providerOfficialLogoUrls[provider.id]} alt="" />
                      : <span className="payment-provider-badge">{providerInitials(provider.name)}</span>}
                    {provider.name}
                  </button>
                ))}
              </div>
            )}
            {fastPayEnabled && selectedPaymentMethod === 'fastpay' && (
              <div className="payment-method-choice">
                <strong>{t('Bank or wallet transfer')}</strong>
                <div className="payment-fastpay-accounts" role="group" aria-label={t('Choose a bank or wallet')}>
                  {fastPayAccounts.map(account => (
                    <button
                      type="button"
                      key={account.id}
                      className={selectedFastPayAccountId === String(account.id) ? 'selected' : ''}
                      aria-pressed={selectedFastPayAccountId === String(account.id)}
                      onClick={() => setSelectedFastPayAccountId(String(account.id))}
                    >
                      {account.logoData
                        ? <img className="payment-fastpay-account-logo" src={account.logoData} alt="" />
                        : <span className="payment-provider-badge">{providerInitials(account.providerName)}</span>}
                      <span>{account.providerName}</span>
                    </button>
                  ))}
                </div>
                <button type="button" disabled={busy || !selectedFastPayAccountId || !canPurchaseCredits} onClick={() => beginPayment('fastpay', selectedFastPayAccountId)}>
                  {t('Continue with transfer')}
                </button>
              </div>
            )}
            {chapaEnabled && selectedPaymentMethod === 'chapa' && (
              <button type="button" disabled={busy || !canPurchaseCredits} onClick={() => beginPayment('chapa')}>
                <strong>Chapa</strong>
                <span>{t('Continue to secure checkout.')}</span>
              </button>
            )}
            {selectedPaymentMethod === 'gateway' && gatewayProviders.length > 0 && (
              <div className="payment-method-choice">
                <strong>{gatewayProviders.find(provider => provider.id === selectedGatewayId)?.name || t('Payment gateway')}</strong>
                <button type="button" disabled={busy || !selectedGatewayId || !canPurchaseCredits} onClick={() => beginPayment('gateway', undefined, selectedGatewayId)}>
                  {t('Continue with this gateway')}
                </button>
              </div>
            )}
            {methods && !fastPayEnabled && !chapaEnabled && gatewayProviders.length === 0 && (
              <p className="payment-dialog-unavailable">{t('No payment method is currently enabled. Please try again later.')}</p>
            )}
            {busy && <span className="payment-dialog-wait">{t('Starting payment…')}</span>}
          </div>
        )}

        {transaction && (
          <div className="payment-transaction-summary">
            <p><strong>{t('Amount:')}</strong> {Number(transaction.amount).toLocaleString()} {transaction.currency || 'ETB'}</p>
            <p><strong>{t('Reference:')}</strong> {transaction.txRef}</p>
            {instruction && (
              <div className="payment-bank-instructions">
                <h3>{t('Transfer to this account')}</h3>
                <p><strong>{t('Bank or wallet:')}</strong> {instruction.providerName}</p>
                <p><strong>{t('Account number:')}</strong> {instruction.accountNumber}</p>
                <p><strong>{t('Account holder:')}</strong> {instruction.accountHolder}</p>
                {instruction.message && <p>{instruction.message}</p>}
                {transaction.status === 'pending' && (
                  <form onSubmit={submitReceipt}>
                    {automaticVerification && (
                      <>
                        <p className="payment-dialog-verify-note">
                          Verify.et will check this payment with {instruction.providerName} and confirm the receiving account. No receipt file is needed when you provide the transaction reference.
                        </p>
                        <label>
                          <span>{t('Receipt or transaction reference')}</span>
                          <input
                            value={verificationReference}
                            onChange={event => setVerificationReference(event.target.value)}
                            maxLength="2048"
                            required
                          />
                        </label>
                        {instruction.verifyEtBank === 'boa' && (
                          <label>
                            <span>Sender account last 5 digits</span>
                            <input
                              value={verificationAccountSuffix}
                              onChange={event => setVerificationAccountSuffix(event.target.value.replace(/\D/g, '').slice(0, 5))}
                              inputMode="numeric"
                              required
                            />
                          </label>
                        )}
                        {instruction.verifyEtBank === 'cbe' && (
                          <label>
                            <span>CBE receiver account suffix (last 8 digits, for older FT receipts only)</span>
                            <input
                              value={verificationAccountSuffix}
                              onChange={event => setVerificationAccountSuffix(event.target.value.replace(/\D/g, '').slice(0, 8))}
                              inputMode="numeric"
                            />
                          </label>
                        )}
                        {instruction.verifyEtBank === 'cbebirr' && (
                          <label>
                            <span>Sender phone number</span>
                            <input
                              type="tel"
                              value={verificationPhone}
                              onChange={event => setVerificationPhone(event.target.value)}
                              maxLength="40"
                              required
                            />
                          </label>
                        )}
                      </>
                    )}
                    {transaction.method === 'fastpay' && methods?.fastPay?.proofFields?.transactionIdVisible !== false && (
                      <label>
                        <span>{t('Transfer transaction ID')}{methods?.fastPay?.proofFields?.transactionIdRequired ? ' *' : ` (${t('optional')})`}</span>
                        <input
                          name="transactionId"
                          value={transactionId}
                          onChange={event => setTransactionId(event.target.value)}
                          maxLength="2048"
                          required={Boolean(methods?.fastPay?.proofFields?.transactionIdRequired)}
                        />
                      </label>
                    )}
                    {(transaction.method !== 'fastpay' || methods?.fastPay?.proofFields?.receiptVisible !== false) && (
                      <label>
                        <span>{automaticVerification
                          ? 'Optional transfer receipt (PDF, JPG, or PNG, up to 5 MB)'
                          : t('Transfer receipt (PDF, JPG, or PNG, up to 5 MB)')}
                          {transaction.method === 'fastpay' && !methods?.fastPay?.proofFields?.receiptRequired && ` (${t('optional')})`}
                        </span>
                        <input
                          name="receipt"
                          type="file"
                          accept="application/pdf,image/jpeg,image/png"
                          required={transaction.method === 'fastpay'
                            ? Boolean(methods?.fastPay?.proofFields?.receiptRequired && !automaticVerification)
                            : !automaticVerification}
                        />
                      </label>
                    )}
                    <button type="submit" disabled={busy}>
                      {busy ? t('Sending…') : automaticVerification ? 'Verify transfer automatically' : t('Submit receipt for review')}
                    </button>
                  </form>
                )}
              </div>
            )}
            {transaction.status === 'proof_submitted' && (
              <p className="payment-dialog-pending">
                {transaction.verifyStatus === 'needs_review'
                  ? transaction.reviewNote || 'Automatic verification needs Root review.'
                  : automaticVerification
                    ? 'Verify.et is checking the transfer. This payment will update automatically.'
                    : t('Waiting for Root to verify your transfer receipt…')}
              </p>
            )}
            {transaction.status === 'rejected' && (
              <p className="payment-dialog-error">{transaction.reviewNote || 'Receipt was not approved.'}</p>
            )}
          </div>
        )}
        <button className="payment-dialog-cancel" type="button" onClick={onClose}>{t('Close')}</button>
      </section>
    </div>
  )
}
