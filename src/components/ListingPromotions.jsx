import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getListingStockImage, resolveListingStockImage } from '../utils/listingStockImages'
import './ListingPromotions.css'

function listingLocation(listing) {
  return [listing.city, listing.country].filter(Boolean).join(', ') || 'Location not specified'
}

function listingPrice(listing) {
  if (listing.price === null || !Number.isFinite(Number(listing.price))) return 'Contact for price'
  const amount = `${Number(listing.price).toLocaleString()} ETB`
  return listing.unit ? `${amount} / ${listing.unit}` : amount
}

function listingType(listing) {
  return listing.propertyType || listing.category || 'Property'
}

export default function ListingPromotions({ tickerEnabled, bannerEnabled }) {
  const [listings, setListings] = useState([])
  const [activeIndex, setActiveIndex] = useState(0)
  const [stockImage, setStockImage] = useState(null)
  const activeListing = listings[activeIndex]

  useEffect(() => {
    if (!tickerEnabled && !bannerEnabled) {
      setListings([])
      return undefined
    }

    let active = true
    let inFlight = false
    const refresh = async () => {
      if (inFlight) return
      inFlight = true
      try {
        const response = await fetch('/api/marketplace/promotions', { cache: 'no-store' })
        const result = await response.json()
        if (!response.ok) throw new Error(result.error || 'Could not load listing promotions.')
        if (active) setListings(Array.isArray(result.listings) ? result.listings : [])
      } catch (error) {
        if (active) console.error('Could not load listing promotions:', error)
      } finally {
        inFlight = false
      }
    }
    refresh()
    const timer = window.setInterval(refresh, 60000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [tickerEnabled, bannerEnabled])

  useEffect(() => {
    setActiveIndex(0)
  }, [listings.length])

  useEffect(() => {
    if (!bannerEnabled || !activeListing || listings.length < 2) return undefined
    const timer = window.setInterval(() => {
      setActiveIndex(index => (index + 1) % listings.length)
    }, 5500)
    return () => window.clearInterval(timer)
  }, [activeListing, bannerEnabled, listings.length])

  useEffect(() => {
    if (!bannerEnabled || !activeListing || activeListing.imageData) {
      setStockImage(null)
      return undefined
    }
    let active = true
    const category = listingType(activeListing)
    setStockImage(getListingStockImage(category))
    resolveListingStockImage(category).then(image => {
      if (active) setStockImage(image)
    })
    return () => { active = false }
  }, [activeListing?.id, activeListing?.imageData, activeListing?.propertyType, activeListing?.category, bannerEnabled])

  if ((!tickerEnabled && !bannerEnabled) || listings.length === 0) return null

  const goToSlide = direction => {
    setActiveIndex(index => (index + direction + listings.length) % listings.length)
  }

  return (
    <div className="listing-promotions">
      {tickerEnabled && (
        <div className="listing-promo-ticker" aria-label="Recent property listings">
          <div className="listing-promo-ticker-track">
            {[...listings, ...listings].map((listing, index) => (
              <Link
                className="listing-promo-ticker-item"
                key={`${listing.id}-${index}`}
                to={`/marketplace?product=${encodeURIComponent(listing.id)}`}
                tabIndex={index >= listings.length ? -1 : undefined}
                aria-hidden={index >= listings.length}
              >
                <strong>{listing.title}</strong>
                <span>{listingType(listing)}</span>
                <span>{listingLocation(listing)}</span>
                <b>{listingPrice(listing)}</b>
              </Link>
            ))}
          </div>
        </div>
      )}
      {bannerEnabled && activeListing && (
        <section className="listing-promo-banner" aria-label="Featured property listings">
          <Link
            className="listing-promo-banner-link"
            to={`/marketplace?product=${encodeURIComponent(activeListing.id)}`}
            aria-label={`View ${activeListing.title}`}
          >
            <img
              className="listing-promo-banner-image"
              src={activeListing.imageData || stockImage?.src || getListingStockImage(listingType(activeListing)).src}
              alt={activeListing.imageData ? activeListing.title : stockImage?.alt || `${listingType(activeListing)} preview`}
            />
            <span className="listing-promo-banner-shade" />
            <span className="listing-promo-banner-copy">
              <span className="listing-promo-type">{listingType(activeListing)}</span>
              <strong>{activeListing.title}</strong>
              <span>{listingLocation(activeListing)}</span>
              <b>{listingPrice(activeListing)}</b>
            </span>
          </Link>
          {stockImage?.sourceUrl && !activeListing.imageData && (
            <a className="listing-promo-image-credit" href={stockImage.sourceUrl} target="_blank" rel="noreferrer">
              Image source
            </a>
          )}
          {listings.length > 1 && (
            <div className="listing-promo-controls">
              <button type="button" onClick={() => goToSlide(-1)} aria-label="Previous featured listing">‹</button>
              <span>{activeIndex + 1} / {listings.length}</span>
              <button type="button" onClick={() => goToSlide(1)} aria-label="Next featured listing">›</button>
            </div>
          )}
        </section>
      )}
    </div>
  )
}
