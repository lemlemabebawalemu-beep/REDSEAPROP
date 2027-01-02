import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import './PurchaseReceiptDialog.css'

export default function PurchaseReceiptDialog({ requestId, buttonClassName = '' }) {
  const [open, setOpen] = useState(false)
  const [pdfUrl, setPdfUrl] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!open) return undefined

    const controller = new AbortController()
    let objectUrl = ''

    async function loadReceipt() {
      setLoading(true)
      setError('')
      setPdfUrl('')
      try {
        const response = await fetch(`/api/receipts/purchase-requests/${encodeURIComponent(requestId)}`, {
          signal: controller.signal,
        })
        if (!response.ok) {
          const result = await response.json().catch(() => ({}))
          throw new Error(result.error || `Could not generate the receipt (${response.status}).`)
        }

        const receipt = await response.blob()
        if (receipt.type !== 'application/pdf' || receipt.size === 0) {
          throw new Error('The receipt response was not a valid PDF.')
        }
        objectUrl = URL.createObjectURL(receipt)
        setPdfUrl(objectUrl)
      } catch (receiptError) {
        if (receiptError.name !== 'AbortError') setError(receiptError.message)
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    loadReceipt()
    return () => {
      controller.abort()
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [open, requestId])

  function closeDialog() {
    setOpen(false)
    setPdfUrl('')
  }

  return (
    <>
      <button
        type="button"
        className={buttonClassName}
        onClick={() => setOpen(true)}
      >
        Generate receipt PDF
      </button>
      {open && createPortal(
        <div
          className="purchase-receipt-backdrop"
          onMouseDown={event => {
            if (event.target === event.currentTarget) closeDialog()
          }}
          onKeyDown={event => {
            if (event.key === 'Escape') closeDialog()
          }}
        >
          <section
            className="purchase-receipt-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="purchase-receipt-title"
          >
            <header className="purchase-receipt-header">
              <div>
                <span>PAYMENT CONFIRMATION</span>
                <h2 id="purchase-receipt-title">Your receipt</h2>
              </div>
              <button
                type="button"
                className="purchase-receipt-close"
                onClick={closeDialog}
                aria-label="Close receipt preview"
                autoFocus
              >
                ×
              </button>
            </header>
            <div className="purchase-receipt-content">
              {loading && <p role="status">Preparing your receipt PDF…</p>}
              {error && <p className="purchase-receipt-error" role="alert">{error}</p>}
              {pdfUrl && (
                <iframe
                  className="purchase-receipt-preview"
                  src={pdfUrl}
                  title="Payment receipt PDF preview"
                />
              )}
            </div>
            <footer className="purchase-receipt-actions">
              <button type="button" className="purchase-receipt-cancel" onClick={closeDialog}>
                Back to website
              </button>
              {pdfUrl && (
                <a
                  className="purchase-receipt-download"
                  href={pdfUrl}
                  download={`REDSEA-receipt-${requestId}.pdf`}
                >
                  Download receipt PDF
                </a>
              )}
            </footer>
          </section>
        </div>,
        document.body,
      )}
    </>
  )
}
