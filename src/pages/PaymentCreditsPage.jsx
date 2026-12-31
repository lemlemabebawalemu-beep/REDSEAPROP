import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import PaymentDialog from '../components/PaymentDialog'
import DepositVerification from '../components/DepositVerification'
import WithdrawalPanel from '../components/WithdrawalPanel'
import { useAccount } from '../contexts/AccountContext'
import { useLanguage } from '../contexts/LanguageContext'
import './PaymentCreditsPage.css'

export default function PaymentCreditsPage() {
  const { user, isLoading: accountLoading, setUser } = useAccount()
  const { t } = useLanguage()
  const [searchParams, setSearchParams] = useSearchParams()
  const [eligibility, setEligibility] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [showPayment, setShowPayment] = useState(false)
  const [customerWallet, setCustomerWallet] = useState(null)
  const [customerPayments, setCustomerPayments] = useState([])

  const loadEligibility = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const response = await fetch('/api/payments/eligibility')
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not load view-credit eligibility.')
      setEligibility(result)
      setUser(current => current
        ? { ...current, remainingViewCredits: Number(result.remainingViewCredits || 0) }
        : current)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }, [setUser])

  useEffect(() => {
    if (accountLoading) return
    if (user?.role !== 'customer') {
      setLoading(false)
      return
    }
    loadEligibility()
    fetch('/api/customer/wallet')
      .then(response => response.json())
      .then(result => {
        setCustomerWallet(result.wallet || null)
        setCustomerPayments(result.payments || [])
      })
      .catch(() => {})
  }, [accountLoading, loadEligibility, user?.role])

  useEffect(() => {
    const txRef = searchParams.get('payment_ref')
    if (!txRef || accountLoading || user?.role !== 'customer') return undefined
    let active = true
    fetch(`/api/payments/chapa/verify?tx_ref=${encodeURIComponent(txRef)}`)
      .then(async response => {
        const result = await response.json()
        if (!response.ok) throw new Error(result.error || 'Chapa payment is not verified yet.')
        if (!active) return
        const remainingViewCredits = Number(result.remainingViewCredits || 0)
        setUser(current => current ? { ...current, remainingViewCredits } : current)
        setEligibility(current => current
          ? { ...current, remainingViewCredits }
          : current)
        setNotice('Payment verified. Your view credits are ready for any approved property listing.')
        const nextParams = new URLSearchParams(searchParams)
        nextParams.delete('payment_ref')
        setSearchParams(nextParams, { replace: true })
      })
      .catch(requestError => {
        if (active) setError(requestError.message)
      })
    return () => { active = false }
  }, [accountLoading, searchParams, setSearchParams, setUser, user?.role])

  const handlePaid = useCallback((_, remainingViewCredits) => {
    if (Number.isFinite(Number(remainingViewCredits))) {
      const balance = Number(remainingViewCredits)
      setUser(current => current ? { ...current, remainingViewCredits: balance } : current)
      setEligibility(current => current ? { ...current, remainingViewCredits: balance } : current)
    }
    setShowPayment(false)
    setNotice('Payment verified. Your view credits are ready for any approved property listing.')
  }, [setUser])

  const remainingViewCredits = Number(user?.remainingViewCredits
    ?? eligibility?.remainingViewCredits
    ?? 0)
  const singleViewPrice = Number(eligibility?.singleViewPrice || 0)
  const accessDuration = eligibility?.listingUnlockDuration || '24h'
  const accessDurationText = accessDuration === 'never'
    ? t('Until you leave the property details')
    : accessDuration === 'session'
      ? `${t('Until you leave or for')} ${Number(eligibility?.listingUnlockSessionValue || 1)} ${t(eligibility?.listingUnlockSessionUnit === 'minutes' ? 'minutes' : 'hours')}`
      : accessDuration === 'weekly'
        ? `${Number(eligibility?.listingUnlockWeeks || 1)} ${t(Number(eligibility?.listingUnlockWeeks || 1) === 1 ? 'week' : 'weeks')}`
        : `${Number(eligibility?.listingUnlockHours || 24)} ${t('hours')}`

  if (accountLoading || loading) {
    return <section className="view-credit-page marketplace-page"><div className="marketplace-message" role="status">{t('Loading payment eligibility…')}</div></section>
  }

  if (user?.role !== 'customer') {
    return (
      <section className="view-credit-page marketplace-page">
        <div className="marketplace-empty">
          <h1>{t('Property detail view credits')}</h1>
          <p>{t('Sign in with a customer account to manage property view credits.')}</p>
        </div>
      </section>
    )
  }

  return (
    <section className="view-credit-page marketplace-page">
      <header className="marketplace-heading">
        <div>
          <span className="marketplace-eyebrow">{t('OPTIONAL PAYMENT')}</span>
          <h1>{t('Property detail view credits')}</h1>
          <p>{t('Optionally add reusable credits to view details on any approved property listing.')}</p>
        </div>
      </header>

      <div className="view-credit-panel">
        <div className="view-credit-balance">
          <span>{t('Available views')}</span>
          <strong>{remainingViewCredits}</strong>
        </div>
        <div className="view-credit-price">
          <span>{t('Configured fee per view')}</span>
          <strong>{singleViewPrice.toLocaleString()} ETB</strong>
        </div>
        <div className="view-credit-duration">
          <span>{t('Access duration')}</span>
          <strong>{accessDurationText}</strong>
        </div>
        <p>{t('Choose how many views to add. The total is calculated using the configured per-view fee. Credits are shared across property listings.')}</p>
        {error && (
          <div className="marketplace-message marketplace-error" role="alert">
            <span>{t(error)}</span>
            <button type="button" onClick={loadEligibility}>{t('Try again')}</button>
          </div>
        )}
        {notice && <div className="marketplace-message" role="status">{t(notice)}</div>}
        {!error && eligibility && (!eligibility.lockEnabled || singleViewPrice <= 0) ? (
          <p className="view-credit-unavailable">{t('Optional view-credit payments are not currently available.')}</p>
        ) : !error && eligibility ? (
          <button className="view-credit-purchase-button" type="button" onClick={() => setShowPayment(true)}>
            {t('Add view credits')}
          </button>
        ) : null}
        <small>{t('This optional payment is separate from the per-listing payment popup, which remains available when opening a property with no credits.')}</small>
      </div>

      <div className="view-credit-panel customer-wallet-panel">
        <div className="view-credit-balance">
          <span>Wallet balance</span>
          <strong>{Number(customerWallet?.depositBalance || 0).toLocaleString()} ETB</strong>
        </div>
        <h2>Payment history</h2>
        {customerPayments.length === 0 ? (
          <p>No paid or pending marketplace payments yet.</p>
        ) : (
          <div className="customer-payment-history">
            {customerPayments.map(payment => (
              <article key={payment.txRef}>
                <strong>{Number(payment.paidAmount || payment.amount).toLocaleString()} ETB</strong>
                <span>{payment.purpose.replaceAll('_', ' ')} · {payment.status}</span>
                <small>{payment.paymentProvider} · {new Date(payment.createdAt).toLocaleString()}</small>
              </article>
            ))}
          </div>
        )}
      </div>

      <DepositVerification onDepositChanged={() => {
        fetch('/api/customer/wallet')
          .then(async response => {
            const result = await response.json()
            if (!response.ok) throw new Error(result.error || 'Could not refresh wallet balance.')
            setCustomerWallet(result.wallet || null)
          })
          .catch(requestError => console.error('Could not refresh wallet after deposit:', requestError))
      }} />
      <WithdrawalPanel />

      {showPayment && (
        <PaymentDialog
          purpose="listing_unlock"
          creditTopUp
          singleViewPrice={singleViewPrice}
          remainingViewCredits={remainingViewCredits}
          onClose={() => setShowPayment(false)}
          onPaid={handlePaid}
        />
      )}
    </section>
  )
}
