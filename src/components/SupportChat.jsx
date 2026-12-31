import { useCallback, useEffect, useRef, useState } from 'react'
import './SupportChat.css'

async function supportRequest(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  })
  const result = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(result.error || `Request failed (${response.status}).`)
  return result
}

function messageTime(value) {
  return new Date(value).toLocaleString()
}

export function AccountSupportChat() {
  const [messages, setMessages] = useState([])
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const loadInFlight = useRef(false)

  const load = useCallback(async () => {
    if (loadInFlight.current) return
    loadInFlight.current = true
    try {
      const result = await supportRequest('/api/account/support-chat')
      setMessages(result.messages || [])
      setError('')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      loadInFlight.current = false
    }
  }, [])

  useEffect(() => {
    load()
    const timer = window.setInterval(load, 5000)
    return () => window.clearInterval(timer)
  }, [load])

  async function send(event) {
    event.preventDefault()
    const message = draft.trim()
    if (!message || busy) return
    setBusy(true)
    setError('')
    try {
      await supportRequest('/api/account/support-chat', {
        method: 'POST',
        body: JSON.stringify({ message }),
      })
      setDraft('')
      await load()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="support-chat">
      <header className="support-chat-heading">
        <div>
          <span className="support-chat-eyebrow">PRIVATE SUPPORT</span>
          <h1>Chat with REDSEA support</h1>
          <p>Message the Root administrator or support staff. Agents and customers have separate conversations.</p>
        </div>
        <button type="button" onClick={load}>Refresh</button>
      </header>
      {error && <p className="support-chat-error" role="alert">{error}</p>}
      <div className="support-chat-thread" aria-live="polite">
        {messages.length === 0
          ? <p className="support-chat-empty">No messages yet. Send a message to contact support.</p>
          : messages.map(message => (
            <article
              className={`support-chat-message ${message.senderType === 'account' ? 'outgoing' : 'incoming'}`}
              key={message.id}
            >
              <strong>{message.senderType === 'account' ? 'You' : 'REDSEA Support'}</strong>
              <p>{message.message}</p>
              <time>{messageTime(message.createdAt)}</time>
            </article>
          ))}
      </div>
      <form className="support-chat-compose" onSubmit={send}>
        <label>
          <span>Message</span>
          <textarea
            value={draft}
            onChange={event => setDraft(event.target.value)}
            maxLength={2000}
            rows={3}
            placeholder="Write a message to support…"
            required
          />
        </label>
        <button type="submit" disabled={busy || !draft.trim()}>
          {busy ? 'Sending…' : 'Send message'}
        </button>
      </form>
    </section>
  )
}

export function RootSupportInbox() {
  const [conversations, setConversations] = useState([])
  const [selectedAccountId, setSelectedAccountId] = useState(null)
  const [selectedAccount, setSelectedAccount] = useState(null)
  const [messages, setMessages] = useState([])
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const loadInFlight = useRef(false)

  const load = useCallback(async () => {
    if (loadInFlight.current) return
    loadInFlight.current = true
    try {
      const suffix = selectedAccountId ? `?accountId=${encodeURIComponent(selectedAccountId)}` : ''
      const result = await supportRequest(`/api/root/support-chat${suffix}`)
      setConversations(result.conversations || [])
      setSelectedAccount(result.selectedAccount || null)
      setMessages(result.messages || [])
      setError('')
      if (!selectedAccountId && result.conversations?.length) {
        setSelectedAccountId(result.conversations[0].accountId)
      }
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      loadInFlight.current = false
    }
  }, [selectedAccountId])

  useEffect(() => {
    load()
    const timer = window.setInterval(load, 5000)
    return () => window.clearInterval(timer)
  }, [load])

  async function send(event) {
    event.preventDefault()
    const message = draft.trim()
    if (!selectedAccountId || !message || busy) return
    setBusy(true)
    setError('')
    try {
      await supportRequest(`/api/root/support-chat?accountId=${encodeURIComponent(selectedAccountId)}`, {
        method: 'POST',
        body: JSON.stringify({ message }),
      })
      setDraft('')
      await load()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="support-chat root-support-chat">
      <header className="support-chat-heading">
        <div>
          <span className="support-chat-eyebrow">CUSTOMER & AGENT SUPPORT</span>
          <h2>Support conversations</h2>
          <p>Customers and agents can message Root/staff here. Customer and agent conversations are kept separate.</p>
        </div>
        <button type="button" onClick={load}>Refresh</button>
      </header>
      {error && <p className="support-chat-error" role="alert">{error}</p>}
      {conversations.length === 0 ? (
        <p className="support-chat-empty">No support conversations yet.</p>
      ) : (
        <div className="root-support-chat-layout">
          <nav className="root-support-conversations" aria-label="Support conversations">
            {conversations.map(conversation => (
              <button
                type="button"
                key={conversation.accountId}
                className={Number(selectedAccountId) === Number(conversation.accountId) ? 'selected' : ''}
                onClick={() => setSelectedAccountId(conversation.accountId)}
              >
                <strong>{conversation.fullName}</strong>
                <span>{conversation.accountRole === 'provider' ? 'Agent' : 'Customer'} · {conversation.phone}</span>
                {Number(conversation.unreadCount) > 0 && (
                  <b className="support-chat-unread">{conversation.unreadCount}</b>
                )}
              </button>
            ))}
          </nav>
          <div className="root-support-conversation">
            {selectedAccount && (
              <h3>{selectedAccount.fullName} <small>{selectedAccount.accountRole === 'provider' ? 'Agent' : 'Customer'}</small></h3>
            )}
            <div className="support-chat-thread" aria-live="polite">
              {messages.map(message => (
                <article
                  className={`support-chat-message ${message.senderType === 'root' ? 'outgoing' : 'incoming'}`}
                  key={message.id}
                >
                  <strong>{message.senderType === 'root' ? 'You / Support' : selectedAccount?.fullName || 'Account'}</strong>
                  <p>{message.message}</p>
                  <time>{messageTime(message.createdAt)}</time>
                </article>
              ))}
            </div>
            <form className="support-chat-compose" onSubmit={send}>
              <label>
                <span>Reply</span>
                <textarea
                  value={draft}
                  onChange={event => setDraft(event.target.value)}
                  maxLength={2000}
                  rows={3}
                  placeholder="Write a support reply…"
                  required
                  disabled={!selectedAccount}
                />
              </label>
              <button type="submit" disabled={busy || !selectedAccount || !draft.trim()}>
                {busy ? 'Sending…' : 'Send reply'}
              </button>
            </form>
          </div>
        </div>
      )}
    </section>
  )
}
