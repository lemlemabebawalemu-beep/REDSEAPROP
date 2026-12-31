import { useCallback, useEffect, useState } from 'react'
import './BidRequestThread.css'

const supportedAttachmentTypes = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'video/mp4',
  'video/webm',
])

function readAttachment(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve({
      name: file.name,
      type: file.type,
      data: String(reader.result),
    })
    reader.onerror = () => reject(new Error('Could not read the selected attachment.'))
    reader.readAsDataURL(file)
  })
}

export default function BidRequestThread({ endpoint }) {
  const [messages, setMessages] = useState([])
  const [message, setMessage] = useState('')
  const [attachment, setAttachment] = useState(null)
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')

  const loadMessages = useCallback(async () => {
    try {
      const response = await fetch(endpoint)
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not load this conversation.')
      setMessages(result.messages || [])
      setError('')
    } catch (loadError) {
      setError(loadError.message)
    } finally {
      setLoading(false)
    }
  }, [endpoint])

  useEffect(() => {
    setLoading(true)
    loadMessages()
    const timer = window.setInterval(loadMessages, 15000)
    return () => window.clearInterval(timer)
  }, [loadMessages])

  async function chooseAttachment(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!supportedAttachmentTypes.has(file.type)) {
      setError('Choose a JPEG, PNG, or WebP image, or an MP4 or WebM video.')
      return
    }
    if (file.size > 8 * 1024 * 1024) {
      setError('Attachments must be no larger than 8 MB.')
      return
    }
    try {
      setAttachment(await readAttachment(file))
      setError('')
    } catch (readError) {
      setError(readError.message)
    }
  }

  async function submitMessage(event) {
    event.preventDefault()
    if (!message.trim() && !attachment) return
    setSending(true)
    setError('')
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message, attachment }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not send this message.')
      setMessages(result.messages || [])
      setMessage('')
      setAttachment(null)
    } catch (sendError) {
      setError(sendError.message)
    } finally {
      setSending(false)
    }
  }

  return (
    <section className="bid-thread" aria-label="Bid request conversation">
      <div className="bid-thread-messages" aria-live="polite">
        {loading ? <p className="bid-thread-empty">Loading conversation…</p>
          : messages.length === 0 ? <p className="bid-thread-empty">No replies yet. Send a message to start the conversation.</p>
            : messages.map(item => (
              <article className={`bid-thread-message bid-thread-message-${item.senderType}`} key={item.id}>
                <div className="bid-thread-message-heading">
                  <strong>{item.senderName}</strong>
                  <time dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleString()}</time>
                </div>
                {item.message && <p>{item.message}</p>}
                {item.attachmentData && item.attachmentType.startsWith('image/') && (
                  <a href={item.attachmentData} target="_blank" rel="noreferrer" className="bid-thread-attachment-link">
                    <img src={item.attachmentData} alt={item.attachmentName || 'Conversation attachment'} />
                  </a>
                )}
                {item.attachmentData && item.attachmentType.startsWith('video/') && (
                  <video controls preload="metadata" src={item.attachmentData}>
                    Your browser does not support embedded video.
                  </video>
                )}
              </article>
            ))}
      </div>
      {error && <p className="bid-thread-error" role="alert">{error}</p>}
      <form className="bid-thread-form" onSubmit={submitMessage}>
        <label>
          <span>Message</span>
          <textarea value={message} onChange={event => setMessage(event.target.value)} maxLength={2000} rows={2} />
        </label>
        <div className="bid-thread-form-actions">
          <label className="bid-thread-attach">
            <span>{attachment ? `Attached: ${attachment.name}` : 'Add image/video'}</span>
            <input type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm" onChange={chooseAttachment} />
          </label>
          {attachment && <button type="button" className="bid-thread-remove" onClick={() => setAttachment(null)}>Remove</button>}
          <button type="submit" disabled={sending || (!message.trim() && !attachment)}>
            {sending ? 'Sending…' : 'Send'}
          </button>
        </div>
        <small>Images and MP4/WebM videos up to 8 MB.</small>
      </form>
    </section>
  )
}
