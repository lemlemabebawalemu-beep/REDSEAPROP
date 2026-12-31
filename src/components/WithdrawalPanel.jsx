import { useCallback, useEffect, useRef, useState } from 'react'
import './WithdrawalPanel.css'

const methods = [
  ['telebirr', 'Telebirr'],
  ['cbe', 'Commercial Bank of Ethiopia'],
  ['boa', 'Bank of Abyssinia'],
  ['awash', 'Awash Bank'],
  ['bank_transfer', 'Other bank transfer'],
  ['other', 'Other'],
]

function createIdempotencyKey() {
  if (window.crypto?.randomUUID) return window.crypto.randomUUID()
  const bytes = new Uint8Array(16)
  window.crypto.getRandomValues(bytes)
  return Array.from(bytes, value => value.toString(16).padStart(2, '0')).join('')
}

export default function WithdrawalPanel() {
  const [wallet, setWallet] = useState(null)
  const [withdrawals, setWithdrawals] = useState([])
  const [form, setForm] = useState({
    walletType: 'deposit',
    amount: '',
    method: 'telebirr',
    destinationAccount: '',
    accountHolderName: '',
  })
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const idempotencyKey = useRef('')

  const load = useCallback(async () => {
    setError('')
    try {
      const response = await fetch('/api/withdrawals')
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not load withdrawals.')
      setWallet(result.wallet || null)
      setWithdrawals(result.withdrawals || [])
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    if (!idempotencyKey.current) idempotencyKey.current = createIdempotencyKey()
    try {
      const response = await fetch('/api/withdrawals', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idempotencyKey.current,
        },
        body: JSON.stringify({ ...form, amount: Number(form.amount) }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not submit withdrawal.')
      idempotencyKey.current = ''
      setNotice(result.duplicate
        ? 'This request was already received. Its existing status is shown below.'
        : 'Withdrawal request submitted. Funds are reserved while it is processed.')
      setForm(current => ({ ...current, amount: '', destinationAccount: '', accountHolderName: '' }))
      await load()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const availableBalance = wallet
    ? Number(wallet[`${form.walletType}Balance`] || 0)
    : 0

  return (
    <section className="withdrawal-panel">
      <div className="withdrawal-heading">
        <div>
          <span className="withdrawal-eyebrow">WALLET</span>
          <h2>Withdraw funds</h2>
          <p>Withdrawal requests reserve the selected wallet balance until they are paid or rejected.</p>
        </div>
        <button type="button" onClick={load} disabled={loading || busy}>Refresh</button>
      </div>

      <div className="withdrawal-balances">
        {[
          ['view', 'View profit'],
          ['transaction', 'Booking / buying'],
          ['deposit', 'Deposit wallet'],
        ].map(([key, label]) => (
          <article key={key}>
            <span>{label}</span>
            <strong>{Number(wallet?.[`${key}Balance`] || 0).toLocaleString()} ETB</strong>
          </article>
        ))}
        <article>
          <span>Reserved</span>
          <strong>{Number(wallet?.lockedBalance || 0).toLocaleString()} ETB</strong>
        </article>
      </div>

      {error && <p className="withdrawal-message error" role="alert">{error}</p>}
      {notice && <p className="withdrawal-message" role="status">{notice}</p>}

      <form className="withdrawal-form" onSubmit={submit}>
        <label>
          <span>Wallet</span>
          <select value={form.walletType} onChange={event => setForm(current => ({ ...current, walletType: event.target.value }))}>
            <option value="view">View profit</option>
            <option value="transaction">Booking / buying profit</option>
            <option value="deposit">Deposit</option>
          </select>
        </label>
        <label>
          <span>Amount (ETB) · available {availableBalance.toLocaleString()}</span>
          <input type="number" min="0.01" max="10000000" step="0.01" value={form.amount}
            onChange={event => setForm(current => ({ ...current, amount: event.target.value }))} required />
        </label>
        <label>
          <span>Payment method</span>
          <select value={form.method} onChange={event => setForm(current => ({ ...current, method: event.target.value }))}>
            {methods.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label>
          <span>Destination account</span>
          <input value={form.destinationAccount} maxLength={120}
            onChange={event => setForm(current => ({ ...current, destinationAccount: event.target.value }))} required />
        </label>
        <label>
          <span>Account holder name</span>
          <input value={form.accountHolderName} maxLength={120}
            onChange={event => setForm(current => ({ ...current, accountHolderName: event.target.value }))} required />
        </label>
        <button type="submit" disabled={busy || loading}>{busy ? 'Submitting…' : 'Request withdrawal'}</button>
      </form>

      <section className="withdrawal-history">
        <h3>Withdrawal history</h3>
        {loading ? <p>Loading withdrawals…</p> : withdrawals.length === 0 ? (
          <p>No withdrawal requests yet.</p>
        ) : withdrawals.map(item => (
          <article key={item.id}>
            <div className="withdrawal-history-main">
              <strong>{Number(item.amount).toLocaleString()} ETB · {item.status.replaceAll('_', ' ')}</strong>
              <span>{item.method} · {item.destinationAccount} · {item.accountHolderName}</span>
              <small>{item.walletType} wallet · fee {Number(item.fee).toLocaleString()} ETB · net {Number(item.netAmount).toLocaleString()} ETB · {new Date(item.createdAt).toLocaleString()}</small>
            </div>
            {item.payoutReference && <small>Payout reference: {item.payoutReference}</small>}
            {item.failureReason && <p className="withdrawal-message error">{item.failureReason}</p>}
            {item.reviewNote && <p className="withdrawal-review-note">Review note: {item.reviewNote}</p>}
          </article>
        ))}
      </section>
    </section>
  )
}
