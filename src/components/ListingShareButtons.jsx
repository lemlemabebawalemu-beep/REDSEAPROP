import { useState } from 'react'
import { useSiteSettings } from '../contexts/SiteSettingsContext'
import './ListingShareButtons.css'

export default function ListingShareButtons({ listing, compact = false }) {
  const settings = useSiteSettings()
  const [message, setMessage] = useState('')

  function getUrl() {
    return new URL(`/marketplace?product=${encodeURIComponent(listing.id)}`, window.location.origin).toString()
  }

  async function copyText(text) {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return
    }
    const textarea = document.createElement('textarea')
    textarea.value = text
    textarea.setAttribute('readonly', '')
    textarea.style.position = 'fixed'
    textarea.style.opacity = '0'
    document.body.appendChild(textarea)
    let copied = false
    try {
      textarea.select()
      copied = document.execCommand('copy')
    } finally {
      textarea.remove()
    }
    if (!copied) throw new Error('Clipboard copy was not available.')
  }

  async function copyLink() {
    setMessage('')
    try {
      await copyText(getUrl())
      setMessage('Link copied')
    } catch {
      setMessage('Could not copy the link. Check browser clipboard permissions.')
    }
  }

  async function shareLink() {
    setMessage('')
    const url = getUrl()
    try {
      if (navigator.share) {
        await navigator.share({
          title: listing.title || `${settings.brandName} listing`,
          text: listing.description || `View this listing on ${settings.brandName}.`,
          url,
        })
        setMessage('Share sheet opened')
        return
      }
      await copyText(url)
      setMessage('Link copied')
    } catch (error) {
      if (error.name !== 'AbortError') setMessage('Could not share this listing.')
    }
  }

  return (
    <div className={`listing-share-actions${compact ? ' compact' : ''}`}>
      <button type="button" onClick={shareLink} aria-label={`Share ${listing.title || 'listing'}`}>Share</button>
      <button type="button" onClick={copyLink} aria-label={`Copy link to ${listing.title || 'listing'}`}>Copy link</button>
      {message && <small role="status">{message}</small>}
    </div>
  )
}
