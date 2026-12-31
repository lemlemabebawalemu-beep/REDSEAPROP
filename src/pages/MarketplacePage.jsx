import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useAccount } from '../contexts/AccountContext'
import { useLanguage } from '../contexts/LanguageContext'
import { useSiteSettings } from '../contexts/SiteSettingsContext'
import { useNavigationCounts } from '../contexts/NavigationCountsContext'
import { getMarketplaceCategoryLabel, marketplaceCategoryOptions } from '../utils/marketplaceCategories'
import { ethiopianCities } from '../utils/ethiopianCities'
import { getListingStockImage, resolveListingStockImage } from '../utils/listingStockImages'
import PaymentDialog from '../components/PaymentDialog'
import ListingShareButtons from '../components/ListingShareButtons'
import './MarketplacePage.css'

const categories = [
  { label: 'Buy a home', icon: '🏡', value: 'Home Buy', description: 'Find a home to buy in a neighborhood you love.' },
  { label: 'Rent a home', icon: '🔑', value: 'Home Rent', description: 'Explore apartments and homes available to rent.' },
  { label: 'Book a room', icon: '🛏️', value: 'Room Book', description: 'Find a comfortable room for a short or longer stay.' },
]

function getCategoryImage(category) {
  return getListingStockImage(category)
}

function useListingStockImage(category, enabled) {
  const fallbackImage = getListingStockImage(category)
  const [image, setImage] = useState(fallbackImage)

  useEffect(() => {
    let active = true
    setImage(fallbackImage)
    if (!enabled) return () => { active = false }
    resolveListingStockImage(category)
      .then(result => {
        if (active) setImage(result)
      })
      .catch(error => {
        if (active) console.error(`Could not load a stock image for "${category}":`, error)
      })
    return () => { active = false }
  }, [category, enabled, fallbackImage])

  return image
}

function sameCategory(first, second) {
  return String(first || '').trim().toLowerCase() === String(second || '').trim().toLowerCase()
}

function getListingImages(listing) {
  if (Array.isArray(listing?.imageData)) return listing.imageData
  return listing?.imageData ? [listing.imageData] : []
}

async function closeListingDetailView(listingId, keepalive = false) {
  const response = await fetch(`/api/marketplace/${encodeURIComponent(listingId)}/close-view`, {
    method: 'POST',
    keepalive,
  })
  const result = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(result.error || 'Could not close the listing view.')
  return result
}

function isListingFieldVisible(value) {
  return value !== false && value !== 'false'
}

function getCustomerAction(listing) {
  if (listing.customerAction === 'rent' || listing.category === 'Home Rent') return 'rent'
  if (listing.customerAction === 'book' || listing.category === 'Room Book') return 'book'
  return 'buy'
}

function getCustomerActionLabel(action) {
  return action === 'rent' ? 'Rent' : action === 'book' ? 'Book' : 'Buy'
}

function getInquiryActivity(request) {
  if (request.category === 'Room Book') {
    if (request.status === 'confirmed') return { icon: '🛏️', label: 'Room booked' }
    if (request.status === 'completed') return { icon: '✅', label: 'Room booking completed' }
    if (request.status === 'cancelled') return { icon: '✖️', label: 'Room booking cancelled' }
  }
  if (request.listingViewed) return { icon: '👀', label: 'Property viewed' }
  if (request.appointmentDate) {
    if (request.status === 'confirmed') return { icon: '👀', label: 'Viewing confirmed' }
    if (request.status === 'completed') return { icon: '✅', label: 'Viewing completed' }
    if (request.status === 'cancelled') return { icon: '✖️', label: 'Viewing cancelled' }
    return { icon: '👀', label: 'Viewing requested' }
  }
  const action = getCustomerAction(request)
  const actionLabel = action === 'rent' ? 'Rental' : action === 'book' ? 'Booking' : 'Purchase'
  if (request.status === 'confirmed') return { icon: action === 'rent' ? '🔑' : '✅', label: `${actionLabel} confirmed` }
  if (request.status === 'completed') return { icon: '✅', label: `${actionLabel} completed` }
  if (request.status === 'cancelled') return { icon: '✖️', label: `${actionLabel} cancelled` }
  return { icon: action === 'rent' ? '🔑' : action === 'book' ? '📅' : '🛍️', label: `${actionLabel} request sent` }
}

function OfferCard({
  listing,
  onOpen,
  onFavorite,
  favoriteBusy = false,
  lockEnabled = false,
  unlocking = false,
  imageStyle = 'original',
}) {
  const settings = useSiteSettings()
  const listingLockEnabled = listing.lockEnabled ?? lockEnabled
  const locked = listingLockEnabled && !listing.isUnlocked
  const modernLockedPreview = locked && imageStyle === 'modern'
  const stockImage = useListingStockImage(
    listing.category,
    imageStyle === 'modern' && (locked || getListingImages(listing).length === 0),
  )
  const shouldShowField = visible => visible !== false || locked
  const shadowFieldClass = visible => locked && visible === false ? ' marketplace-offer-field-shadowed' : ''
  const listingImages = getListingImages(listing)
  const image = modernLockedPreview || (imageStyle === 'modern' && listingImages.length === 0)
    ? stockImage
    : listingImages[0]
    ? { src: listingImages[0], alt: listing.title }
    : getCategoryImage(listing)
  const imageVisible = modernLockedPreview || listing.showImage !== false

  return (
    <article className={`marketplace-offer-card${locked ? ' is-locked' : ''}`}>
      <button
        className="marketplace-offer-open"
        onClick={() => onOpen(listing)}
        disabled={locked && unlocking}
        aria-label={locked ? `Open or unlock ${listing.title} details` : `Open ${listing.title} details`}
      />
      {shouldShowField(listing.showImage) && (
        <div className="marketplace-offer-art">
          <div
            className={`marketplace-offer-image-layer${shadowFieldClass(imageVisible)}`}
            aria-hidden={locked && !imageVisible}
          >
            {image && <img src={image.src} alt={!imageVisible ? '' : image.alt || listing.title} loading="lazy" />}
          </div>
          {image?.sourceUrl && (
            <a
              className="marketplace-stock-image-credit"
              href={image.sourceUrl}
              target="_blank"
              rel="noreferrer"
              onClick={event => event.stopPropagation()}
              title={`${image.credit} · ${image.license}`}
            >
              Photo: {image.credit} · {image.license}
            </a>
          )}
          {shouldShowField(listing.showOwnerName) && (locked && listing.showOwnerName === false
            ? (
              <span className="marketplace-offer-provider-identity marketplace-offer-field-shadowed" aria-hidden="true">
                <span className="marketplace-offer-seller">{listing.providerName || 'Property owner'}</span>
                <span className="marketplace-verified-badge" aria-hidden="true">
                  <svg viewBox="0 0 20 20" aria-hidden="true">
                    <circle cx="10" cy="10" r="9" />
                    <path d="m5.8 10.1 2.7 2.7 5.8-6" />
                  </svg>
                  <span>Verified</span>
                </span>
              </span>
            )
            : (
              <Link
                className={`marketplace-offer-provider-identity${shadowFieldClass(listing.showOwnerName)}`}
                to={`/providers/${listing.providerId}?listing=${encodeURIComponent(listing.id)}`}
                aria-label={`View ${listing.providerName || 'property owner'} profile and listings`}
              >
                <span className="marketplace-offer-seller">{listing.providerName || 'Property owner'}</span>
                <span className="marketplace-verified-badge" aria-label="Verified property owner">
                  <svg viewBox="0 0 20 20" aria-hidden="true">
                    <circle cx="10" cy="10" r="9" />
                    <path d="m5.8 10.1 2.7 2.7 5.8-6" />
                  </svg>
                  <span>Verified</span>
                </span>
              </Link>
            ))}
          <div className="marketplace-offer-art-tags">
            <span>{getMarketplaceCategoryLabel(listing.category)}</span>
            <span><i aria-hidden="true" />{listing.category === 'Room Book' && listing.availableQuantity === 0 ? ' Fully booked today' : ' Available'}</span>
          </div>
        </div>
      )}
      <div className="marketplace-offer-copy">
        <div>
          <div className="marketplace-offer-title-row">
            <h3 className={locked ? 'marketplace-offer-field-shadowed' : undefined} aria-hidden={locked}>{listing.title}</h3>
            {shouldShowField(listing.showAmount) && (
              <div
                className={`marketplace-offer-price${shadowFieldClass(listing.showAmount)}`}
                aria-hidden={locked && listing.showAmount === false}
              >
                <strong>{Number(listing.price).toLocaleString()} ETB</strong>
                <span>/ {listing.unit}</span>
              </div>
            )}
          </div>
          {shouldShowField(listing.showOwnerName) && (
            <p
              className={`marketplace-offer-provider${shadowFieldClass(listing.showOwnerName)}`}
              aria-hidden={locked && listing.showOwnerName === false}
            >
              {listing.providerName || 'Property owner'}
            </p>
          )}
          {shouldShowField(listing.showDescription) && (
            <p
              className={`marketplace-offer-description${shadowFieldClass(listing.showDescription)}`}
              aria-hidden={locked && listing.showDescription === false}
            >
              {listing.description || `A property listing from a ${settings.brandName} owner.`}
            </p>
          )}
          <div className="marketplace-offer-specs">
            <span className={`marketplace-offer-field${shadowFieldClass(listing.showAmount)}`} aria-hidden={locked && listing.showAmount === false}>
              {listing.unit}
            </span>
            {shouldShowField(listing.showLocation) && (
              <span
                className={`marketplace-offer-field${shadowFieldClass(listing.showLocation)}`}
                aria-hidden={locked && listing.showLocation === false}
              >
                {listing.city || 'Location not set'}{listing.country ? `, ${listing.country}` : ''}
              </span>
            )}
            <span>{listing.category === 'Room Book'
              ? `${listing.availableQuantity ?? listing.quantity} rooms available today`
              : `${listing.quantity || 1} ${['Home Buy', 'Home Rent'].includes(listing.category) ? 'available' : 'units available'}`}</span>
            {shouldShowField(listing.showPropertyType) && listing.propertyType && (
              <span
                className={`marketplace-offer-field${shadowFieldClass(listing.showPropertyType)}`}
                aria-hidden={locked && listing.showPropertyType === false}
              >
                {listing.propertyType}
              </span>
            )}
            {listing.condition && <span>{listing.condition === 'new' ? 'New' : 'Used'}</span>}
            {listing.color && <span>{listing.color}</span>}
            {listing.size && <span>Size {listing.size}</span>}
            {listing.mass && <span>{listing.mass} {listing.massUnit || 'kg'}</span>}
            {shouldShowField(listing.showOwnerName) && listing.ownerName && (
              <span
                className={`marketplace-offer-field${shadowFieldClass(listing.showOwnerName)}`}
                aria-hidden={locked && listing.showOwnerName === false}
              >
                {listing.ownerName}
              </span>
            )}
            <span>Available now</span>
            <span aria-label={`${listing.viewCount || 0} customer views`}>👁 {listing.viewCount || 0} views</span>
            <span aria-label={`${listing.favoriteCount || 0} favorites`}>♥ {listing.favoriteCount || 0}</span>
            <span aria-label={`${listing.bookingCount || 0} bookings`}>📅 {listing.bookingCount || 0}</span>
          </div>
        </div>
        {locked && (
          <button
            type="button"
            className="marketplace-offer-lock"
            onClick={() => onOpen(listing)}
            disabled={unlocking}
          >
            <span aria-hidden="true">🔒</span>
            <strong>{unlocking ? 'Opening…' : 'Details are locked'}</strong>
            <small className="marketplace-offer-lock-instructions">
              <span>👉 Click here to view details and continue to buy, rent, or book.</span>
              <span lang="am">👉 ዝርዝሩን ለማየት እዚህ ይጫኑ፤ ለመግዛት፣ ለመከራየት ወይም ለማስያዝ ይቀጥሉ።</span>
              <span>Payment is requested only if needed · ክፍያ ካስፈለገ ብቻ ይጠየቃል።</span>
            </small>
          </button>
        )}
      </div>
      <div className="marketplace-offer-actions">
        <button
          type="button"
          className={`marketplace-offer-action marketplace-favorite-button${listing.isFavorite ? ' is-favorite' : ''}`}
          onClick={() => onFavorite(listing)}
          disabled={favoriteBusy}
          aria-label={listing.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
          title={listing.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
        >
          {listing.isFavorite ? '♥' : '♡'}
        </button>
        <button
          type="button"
          className="marketplace-offer-action marketplace-detail-button"
          onClick={() => onOpen(listing)}
          aria-label={`Open ${listing.title} details`}
          title="Open property details"
        >
          ↗
        </button>
        <ListingShareButtons listing={listing} compact />
      </div>
    </article>
  )
}

function ProductDetail({ listing, onBack, user, onBuy, lockEnabled, onUnlock, unlocking }) {
  const settings = useSiteSettings()
  const availableViewCredits = Number(user?.remainingViewCredits ?? listing.remainingViewCredits ?? 0)
  const listingImages = getListingImages(listing)
  const showImage = isListingFieldVisible(listing.showImage)
  const showAmount = isListingFieldVisible(listing.showAmount)
  const showOwnerName = isListingFieldVisible(listing.showOwnerName)
  const showDescription = isListingFieldVisible(listing.showDescription)
  const showLocation = isListingFieldVisible(listing.showLocation)
  const showPropertyType = isListingFieldVisible(listing.showPropertyType)
  const image = listingImages[0]
    ? { src: listingImages[0], alt: listing.title }
    : getCategoryImage(listing.category)
  const shadowFieldClass = visible => isListingFieldVisible(visible) ? '' : ' marketplace-product-field-shadowed'
  const [activeImageIndex, setActiveImageIndex] = useState(0)
  const [videoData, setVideoData] = useState('')
  const [videoError, setVideoError] = useState('')
  const [fullscreenTarget, setFullscreenTarget] = useState(null)
  const [expandedMedia, setExpandedMedia] = useState('')
  const imageMediaRef = useRef(null)
  const videoMediaRef = useRef(null)
  const listingLockEnabled = listing.lockEnabled ?? lockEnabled

  useEffect(() => {
    if (!listing.hasVideo) {
      setVideoData('')
      setVideoError('')
      return undefined
    }
    if (listingLockEnabled && !listing.isUnlocked) {
      setVideoData('')
      setVideoError('')
      return undefined
    }
    let active = true
    fetch(`/api/marketplace/${listing.id}/media`)
      .then(async response => {
        const result = await response.json()
        if (!response.ok) throw new Error(result.error || 'Could not load listing video.')
        if (active) {
          setVideoData(result.videoData || '')
          setVideoError('')
        }
      })
      .catch(error => {
        if (active) setVideoError(error.message)
      })
    return () => { active = false }
  }, [listing.hasVideo, listing.id, listing.isUnlocked, listingLockEnabled])

  useEffect(() => {
    const handleFullscreenChange = () => setFullscreenTarget(document.fullscreenElement)
    document.addEventListener('fullscreenchange', handleFullscreenChange)
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange)
  }, [])

  async function toggleMediaFullscreen(target, kind) {
    if (document.fullscreenElement) {
      await document.exitFullscreen()
      return
    }
    if (target?.requestFullscreen) {
      try {
        await target.requestFullscreen()
        return
      } catch {
        setExpandedMedia(kind)
        return
      }
    }
    setExpandedMedia(kind)
  }

  function minimizeMedia() {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {})
      return
    }
    setExpandedMedia('')
  }

  if (listingLockEnabled && !listing.isUnlocked) {
    return (
      <section className="marketplace-product-detail">
        <button className="marketplace-back-button" onClick={onBack}>
          <span aria-hidden="true">←</span> Back to offers
        </button>
        <div className="marketplace-product-lock-card">
          <span aria-hidden="true">🔒</span>
          <h2>Unlock property details</h2>
          <p>Payment is required to open listing details when access is locked or has expired.</p>
          <button type="button" className="marketplace-buy-button" disabled={unlocking} onClick={() => onUnlock(listing)}>
            {unlocking ? 'Opening…' : 'Open listing details'}
          </button>
        </div>
      </section>
    )
  }

  return (
    <section className="marketplace-product-detail" aria-labelledby="marketplace-product-title">
      <button className="marketplace-back-button" onClick={onBack}>
        <span aria-hidden="true">←</span> Back to offers
      </button>
      <div className="marketplace-product-detail-card">
        <div
          className={`marketplace-product-detail-media${shadowFieldClass(showImage)}`}
          aria-hidden={!showImage}
        >
          <div
            ref={imageMediaRef}
            className={`marketplace-product-detail-image${expandedMedia === 'image' ? ' marketplace-media-expanded' : ''}`}
          >
            {listingImages[activeImageIndex] ? (
              <img
                src={listingImages[activeImageIndex]}
                alt={!showImage ? '' : `${listing.title} image ${activeImageIndex + 1}`}
              />
            ) : image && <img src={image.src} alt={!showImage ? '' : listing.title} />}
            <span>{getMarketplaceCategoryLabel(listing.category)}</span>
            <button
              type="button"
              className="marketplace-media-fullscreen-button"
              onClick={() => fullscreenTarget === imageMediaRef.current || expandedMedia === 'image'
                ? minimizeMedia()
                : toggleMediaFullscreen(imageMediaRef.current, 'image')}
              aria-label={fullscreenTarget === imageMediaRef.current || expandedMedia === 'image' ? 'Minimize product image' : 'Maximize product image'}
            >
              {fullscreenTarget === imageMediaRef.current || expandedMedia === 'image' ? '↙ Minimize' : '⛶ Maximize'}
            </button>
          </div>
          {listingImages.length > 1 && (
            <div className="marketplace-product-image-thumbnails" aria-label="Property images">
              {listingImages.map((listingImage, index) => (
                <button
                  type="button"
                  key={`${listingImage.slice(0, 80)}-${index}`}
                  className={activeImageIndex === index ? 'selected' : ''}
                  disabled={!showImage}
                  onClick={() => setActiveImageIndex(index)}
                  aria-label={`Show property image ${index + 1}`}
                >
                  <img src={listingImage} alt="" />
                </button>
              ))}
            </div>
          )}
          {videoData && (
            <div
              ref={videoMediaRef}
              className={`marketplace-product-detail-video${expandedMedia === 'video' ? ' marketplace-media-expanded' : ''}`}
            >
              <video src={videoData} controls preload="metadata" aria-label={`${listing.title} video`} />
              <button
                type="button"
                className="marketplace-media-fullscreen-button"
                onClick={() => fullscreenTarget === videoMediaRef.current || expandedMedia === 'video'
                  ? minimizeMedia()
                  : toggleMediaFullscreen(videoMediaRef.current, 'video')}
                aria-label={fullscreenTarget === videoMediaRef.current || expandedMedia === 'video' ? 'Minimize product video' : 'Maximize product video'}
              >
                {fullscreenTarget === videoMediaRef.current || expandedMedia === 'video' ? '↙ Minimize' : '⛶ Maximize'}
              </button>
            </div>
          )}
          {videoError && <p className="marketplace-media-error" role="alert">{videoError}</p>}
        </div>
        <div className="marketplace-product-detail-copy">
          <span className="marketplace-eyebrow">PROPERTY LISTING</span>
          <h2 id="marketplace-product-title">{listing.title}</h2>
          <p
            className={`marketplace-product-provider${shadowFieldClass(showOwnerName)}`}
            aria-hidden={!showOwnerName}
          >
            {listing.providerId ? (
              <Link
                to={`/providers/${listing.providerId}?listing=${encodeURIComponent(listing.id)}`}
                tabIndex={!showOwnerName ? -1 : undefined}
              >
                {listing.providerName || 'Property owner'}
              </Link>
            ) : (
              <span>{listing.providerName || 'Approved provider'}</span>
            )}
            <span className="marketplace-verified-badge" aria-label="Verified property owner">
              <svg viewBox="0 0 20 20" aria-hidden="true">
                <circle cx="10" cy="10" r="9" />
                <path d="m5.8 10.1 2.7 2.7 5.8-6" />
              </svg>
              <span>Verified</span>
            </span>
          </p>
          <strong
            className={`marketplace-product-price${shadowFieldClass(showAmount)}`}
            aria-hidden={!showAmount}
          >
            {Number(listing.price).toLocaleString()} ETB <small>/ {listing.unit}</small>
          </strong>
          {listing.ownerPhone && (
            <a
              className={`marketplace-owner-call${shadowFieldClass(showOwnerName)}`}
              href={`tel:${listing.ownerPhone}`}
              aria-hidden={!showOwnerName}
              tabIndex={!showOwnerName ? -1 : undefined}
            >
              <span aria-hidden="true">📞</span>
              <span>
                <small>Call owner / agent</small>
                <strong>{listing.ownerPhone}</strong>
              </span>
            </a>
          )}
          <p
            className={shadowFieldClass(showDescription)}
            aria-hidden={!showDescription}
          >
            {listing.description || `A property listing from a ${settings.brandName} owner.`}
          </p>
          <dl>
            <div><dt>Category</dt><dd>{getMarketplaceCategoryLabel(listing.category)}</dd></div>
            <div className={shadowFieldClass(showLocation)} aria-hidden={!showLocation}>
              <dt>Location</dt><dd>{listing.city || 'Not set'}{listing.country ? `, ${listing.country}` : ''}</dd>
            </div>
            <div className={shadowFieldClass(showPropertyType)} aria-hidden={!showPropertyType}>
              <dt>Type</dt><dd>{listing.propertyType || 'Not set'}</dd>
            </div>
            {listing.condition && <div><dt>Condition</dt><dd>{listing.condition === 'new' ? 'New' : listing.condition === 'used' ? 'Used' : listing.condition}</dd></div>}
            {listing.color && <div><dt>Color type</dt><dd>{listing.color}</dd></div>}
            {listing.size && <div><dt>Size</dt><dd>{listing.size}</dd></div>}
            {listing.mass && <div><dt>Mass / weight</dt><dd>{listing.mass} {listing.massUnit || 'kg'}</dd></div>}
            <div>
              <dt>{listing.category === 'Room Book' ? 'Rooms available today' : 'Quantity available'}</dt>
              <dd>{listing.category === 'Room Book' ? listing.availableQuantity ?? listing.quantity : listing.quantity || 1}</dd>
            </div>
            <div className={shadowFieldClass(showOwnerName)} aria-hidden={!showOwnerName}>
              <dt>Owner / agent phone number</dt>
              <dd>{!showOwnerName
                ? listing.ownerPhone || 'Not provided'
                : <a href={`tel:${listing.ownerPhone}`}>{listing.ownerPhone || 'Not provided'}</a>}</dd>
            </div>
            {(!showOwnerName || listing.ownerName) && (
              <div className={shadowFieldClass(showOwnerName)} aria-hidden={!showOwnerName}>
                <dt>Owner / agent / business</dt><dd>{listing.ownerName || 'Not provided'}</dd>
              </div>
            )}
          </dl>
          <div className="marketplace-view-eligibility">
            <span>Available view credits</span>
            <strong>{availableViewCredits}</strong>
            <small>View eligibility: {availableViewCredits > 0 ? `${availableViewCredits} view${availableViewCredits === 1 ? '' : 's'} available` : 'No paid view credit yet'}</small>
          </div>
          {user?.role === 'customer' ? (
            <>
              <div className="marketplace-product-buy">
                <button type="button" className="marketplace-buy-button" onClick={() => onBuy(listing)}>
                  {getCustomerActionLabel(getCustomerAction(listing))}
                </button>
                {['Home Buy', 'Home Rent', 'Room Book'].includes(listing.category) && (
                  <button
                    type="button"
                    className="marketplace-secondary-button"
                    onClick={() => window.location.assign(`/checkout?listing=${listing.id}&visit=1`)}
                  >
                    Request a visit appointment
                  </button>
                )}
                <small>
                  Send a {getCustomerAction(listing)} request. The owner or agent confirms availability and terms before payment.
                </small>
              </div>
            </>
          ) : (
            <p className="marketplace-buy-customer-note">
              {user ? 'A customer account is required to contact the property owner.' : 'Sign in with a customer account to contact the property owner.'}
            </p>
          )}
          <ListingShareButtons listing={listing} />
        </div>
      </div>
    </section>
  )
}

export function ProviderProfilePage() {
  const settings = useSiteSettings()
  const { providerId } = useParams()
  const [searchParams] = useSearchParams()
  const listingId = searchParams.get('listing') || ''
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    setProfile(null)
    setError('')
    setLoading(true)

    if (!listingId) {
      setError('Open a provider profile from a product detail page.')
      setLoading(false)
      return () => {
        active = false
      }
    }

    fetch(`/api/providers/${providerId}?listingId=${encodeURIComponent(listingId)}`)
      .then(async response => {
        const result = await response.json()
        if (!response.ok) throw new Error(result.error || 'Could not load this provider profile.')
        if (active) setProfile(result)
      })
      .catch(requestError => {
        if (active) setError(requestError.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [providerId, listingId])

  const productUrl = `/marketplace?product=${encodeURIComponent(listingId)}`
  const listing = profile?.listing
  const relatedListings = profile?.relatedListings || []
  const provider = profile?.provider
  const listingImages = getListingImages(listing)
  const image = listingImages[0]
    ? { src: listingImages[0], alt: listing.title }
    : listing && getCategoryImage(listing.category)
  const otherListings = relatedListings.filter(item => item.id !== listing?.id)

  return (
    <section className="marketplace-page marketplace-provider-profile">
      <Link className="marketplace-back-button" to={productUrl}>
        <span aria-hidden="true">←</span> Back to product
      </Link>
      {loading ? (
        <div className="marketplace-message" role="status">Loading provider profile…</div>
      ) : error ? (
        <div className="marketplace-message marketplace-error" role="alert">{error}</div>
      ) : provider && listing ? (
        <>
          <section className="marketplace-provider-profile-card">
            <div className="marketplace-provider-profile-heading">
              <div className="marketplace-provider-avatar" aria-hidden="true">
                {provider.name.trim().charAt(0).toUpperCase()}
              </div>
              <div>
                <span className="marketplace-eyebrow">PROVIDER PROFILE</span>
                <h1>{provider.name}</h1>
                <p>Verified {settings.brandName} host</p>
              </div>
              <span className="marketplace-verified-badge" aria-label="Verified Partner">
                <svg viewBox="0 0 20 20" aria-hidden="true">
                  <circle cx="10" cy="10" r="9" />
                  <path d="m5.8 10.1 2.7 2.7 5.8-6" />
                </svg>
                <span>Verified Partner</span>
              </span>
            </div>
            <dl className="marketplace-provider-profile-details">
              <div>
                <dt>Verification</dt>
                <dd>Approved provider</dd>
              </div>
              <div>
                <dt>Approved categories</dt>
                <dd>{provider.categories.map(getMarketplaceCategoryLabel).join(', ')}</dd>
              </div>
            </dl>
          </section>

          <section className="marketplace-provider-products" aria-labelledby="marketplace-provider-products-title">
            <div className="marketplace-section-heading">
              <div>
                <span className="marketplace-eyebrow">PRODUCT DETAILS</span>
                <h2 id="marketplace-provider-products-title">Selected property</h2>
              </div>
            </div>
            <article className="marketplace-provider-product-card">
              {image && (
                <div className="marketplace-provider-product-image">
                  <img src={image.src} alt={listing.title} />
                </div>
              )}
              <div className="marketplace-provider-product-copy">
                <span className="marketplace-eyebrow">{getMarketplaceCategoryLabel(listing.category)}</span>
                <h3>{listing.title}</h3>
                <p>{listing.description || 'A property listing from this owner or agent.'}</p>
                <strong>{Number(listing.price).toLocaleString()} ETB <small>/ {listing.unit}</small></strong>
                <Link to={productUrl}>Open property details <span aria-hidden="true">→</span></Link>
              </div>
            </article>
          </section>
          {otherListings.length > 0 && (
            <section className="marketplace-provider-products marketplace-provider-related" aria-labelledby="marketplace-provider-related-title">
              <div className="marketplace-section-heading">
                <div>
                  <span className="marketplace-eyebrow">MORE FROM THIS PROVIDER</span>
                  <h2 id="marketplace-provider-related-title">More properties</h2>
                </div>
              </div>
              <div className="marketplace-provider-related-grid">
                {otherListings.map(item => {
                  const relatedImages = getListingImages(item)
                  const relatedImage = relatedImages[0]
                    ? { src: relatedImages[0], alt: item.title }
                    : getCategoryImage(item.category)
                  const relatedUrl = `/providers/${provider.id}?listing=${encodeURIComponent(item.id)}`
                  return (
                    <article className="marketplace-provider-related-card" key={item.id}>
                      {relatedImage && <img src={relatedImage.src} alt={item.title} loading="lazy" />}
                      <div>
                        <span className="marketplace-eyebrow">{getMarketplaceCategoryLabel(item.category)}</span>
                        <h3>{item.title}</h3>
                        <p>{item.description || 'Another property listing from this owner or agent.'}</p>
                        <strong>{Number(item.price).toLocaleString()} ETB <small>/ {item.unit}</small></strong>
                        <Link to={relatedUrl}>View property details <span aria-hidden="true">→</span></Link>
                        <ListingShareButtons listing={item} compact />
                      </div>
                    </article>
                  )
                })}
              </div>
            </section>
          )}
        </>
      ) : null}
    </section>
  )
}

function MarketplaceCategoryCard({ item, index, selected, listings, imageStyle, onSelect }) {
  const settings = useSiteSettings()
  const sampleListing = listings.find(listing => (
    (!item.value || sameCategory(listing.category, item.value))
    && listing.showImage !== false
    && getListingImages(listing).length > 0
  ))
  const imageCategory = item.value || sampleListing?.category || 'Home Buy'
  const stockImage = useListingStockImage(imageCategory, imageStyle === 'modern' || !sampleListing)
  const cardImage = imageStyle === 'original' && sampleListing
    ? { src: getListingImages(sampleListing)[0], alt: sampleListing.title }
    : stockImage

  return (
    <button
      className={`marketplace-category-card${selected ? ' selected' : ''}`}
      aria-pressed={selected}
      onClick={() => onSelect(item)}
    >
      <span className={`marketplace-category-art category-art-${index + 1}`}>
        <img src={cardImage.src} alt={cardImage.alt || item.label} loading={index === 0 ? 'eager' : 'lazy'} />
        <span className="marketplace-category-icon" aria-hidden="true">{item.icon}</span>
        <span className="marketplace-category-image-label">{settings.brandName} · {item.label}</span>
      </span>
      <span className="marketplace-category-card-copy">
        <strong>{item.label}</strong>
        <small>{item.description || `Browse offers listed under ${item.label}.`}</small>
        <span>View listings <b aria-hidden="true">→</b></span>
      </span>
    </button>
  )
}

export default function MarketplacePage() {
  const { user, isLoading: accountLoading, setUser } = useAccount()
  const { t } = useLanguage()
  const siteSettings = useSiteSettings()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const [listings, setListings] = useState([])
  const recordedListingViews = useRef(new Set())
  const activeProductIdRef = useRef(null)
  const [category, setCategory] = useState('')
  const [showListings, setShowListings] = useState(false)
  const [selectedListing, setSelectedListing] = useState(null)
  const [favoriteBusyId, setFavoriteBusyId] = useState(null)
  const [favoriteMessage, setFavoriteMessage] = useState('')
  const [search, setSearch] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [locationCity, setLocationCity] = useState('')
  const [locationCountry, setLocationCountry] = useState('Ethiopia')
  const [locationInitialized, setLocationInitialized] = useState(false)
  const [propertyType, setPropertyType] = useState('')
  const [allMarketCategoryFilter, setAllMarketCategoryFilter] = useState('')
  const [lockEnabled, setLockEnabled] = useState(false)
  const [listingCardImageStyle, setListingCardImageStyle] = useState('original')
  const [viewFee, setViewFee] = useState(0)
  const [unlockingId, setUnlockingId] = useState(null)
  const [unlockMessage, setUnlockMessage] = useState('')
  const [paymentListingId, setPaymentListingId] = useState(null)
  const [paymentViewFee, setPaymentViewFee] = useState(null)
  const effectiveImageStyle = siteSettings.settingsLoaded
    ? (siteSettings.listingCardImageStyle === 'modern' ? 'modern' : 'original')
    : listingCardImageStyle

  const loadListings = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const response = await fetch('/api/marketplace')
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not load property listings.')
      setListings(result.listings)
      setLockEnabled(Boolean(result.lockEnabled))
      setListingCardImageStyle(result.listingCardImageStyle === 'modern' ? 'modern' : 'original')
      setViewFee(Number(result.viewFee || 0))
      return result.listings
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }, [])

  const openPaidListing = useCallback(async (listingId, remainingViewCredits) => {
    setPaymentListingId(null)
    setPaymentViewFee(null)
    if (Number.isFinite(Number(remainingViewCredits))) {
      setUser(current => current
        ? { ...current, remainingViewCredits: Number(remainingViewCredits) }
        : current)
    }
    const refreshedListings = await loadListings()
    if (!listingId) return
    const paidListingId = String(listingId)
    const refreshedListing = refreshedListings?.find(listing => String(listing.id) === paidListingId)
    if (refreshedListing) {
      setUser(current => current
        ? { ...current, remainingViewCredits: Number(refreshedListing.remainingViewCredits || 0) }
        : current)
    }
    setListings(current => current.map(listing => String(listing.id) === paidListingId
      ? { ...listing, isUnlocked: true }
      : listing))
    setSelectedListing(current => current && String(current.id) === paidListingId
      ? { ...current, ...refreshedListing, isUnlocked: true }
      : current)
    const params = new URLSearchParams(searchParams)
    params.delete('payment_ref')
    params.delete('listing_id')
    params.set('product', paidListingId)
    setSearchParams(params, { replace: true })
  }, [loadListings, searchParams, setSearchParams, setUser])

  useEffect(() => {
    loadListings()
  }, [loadListings])

  useEffect(() => {
    const txRef = searchParams.get('payment_ref')
    if (!txRef || accountLoading || user?.role !== 'customer') return undefined
    let active = true
    fetch(`/api/payments/chapa/verify?tx_ref=${encodeURIComponent(txRef)}`)
      .then(async response => {
        const result = await response.json()
        if (!response.ok) throw new Error(result.error || 'Chapa payment is not verified yet.')
        if (!active) return
        if (!result.listingId) throw new Error('The verified payment is not linked to a property listing.')
        setUnlockMessage('Chapa payment verified. Property details are available.')
        await openPaidListing(result.listingId, result.remainingViewCredits)
      })
      .catch(requestError => {
        if (active) setUnlockMessage(requestError.message)
      })
    return () => { active = false }
  }, [accountLoading, loadListings, openPaidListing, searchParams, user?.role])

  useEffect(() => {
    window.addEventListener('focus', loadListings)
    return () => window.removeEventListener('focus', loadListings)
  }, [loadListings])

  useEffect(() => {
    const productId = searchParams.get('product')
    activeProductIdRef.current = productId
  }, [searchParams])

  useEffect(() => {
    if (user?.role !== 'customer') return undefined
    const closeOnPageExit = () => {
      const productId = activeProductIdRef.current
      if (!productId) return
      closeListingDetailView(productId, true)
        .catch(requestError => console.error('Could not expire listing access after leaving details:', requestError))
    }
    window.addEventListener('pagehide', closeOnPageExit)
    return () => window.removeEventListener('pagehide', closeOnPageExit)
  }, [user?.role])

  useEffect(() => {
    const nextExpiry = listings
      .filter(listing => listing.isUnlocked && listing.unlockExpiresAt)
      .map(listing => Date.parse(listing.unlockExpiresAt))
      .filter(expiry => Number.isFinite(expiry) && expiry > Date.now())
      .sort((first, second) => first - second)[0]
    if (!nextExpiry) return undefined
    const timer = window.setTimeout(loadListings, Math.max(0, nextExpiry - Date.now() + 25))
    return () => window.clearTimeout(timer)
  }, [listings, loadListings])

  useEffect(() => {
    if (accountLoading || locationInitialized) return
    const cacheKey = `redsea-location-filter:${user?.id || 'guest'}`
    let cached = null
    try {
      cached = JSON.parse(localStorage.getItem(cacheKey) || 'null')
    } catch {
      cached = null
    }
    setLocationCity(cached?.city || user?.city || '')
    setLocationCountry(cached?.country || 'Ethiopia')
    setLocationInitialized(true)
  }, [accountLoading, locationInitialized, user?.city, user?.id])

  useEffect(() => {
    const productId = searchParams.get('product')
    if (!productId) {
      setSelectedListing(null)
      return
    }

    setShowListings(true)
    if (accountLoading) {
      setSelectedListing(null)
      return
    }

    const listing = listings.find(item => String(item.id) === productId)
    if (!listing) {
      setSelectedListing(null)
      return
    }
    setCategory(listing.category)
    setSelectedListing(listing)
    if (user?.role === 'customer') {
      const viewKey = `${user.id}:${listing.id}`
      if (!recordedListingViews.current.has(viewKey)) {
        recordedListingViews.current.add(viewKey)
        fetch(`/api/marketplace/${listing.id}/view`, { method: 'POST' })
          .then(async response => {
            if (!response.ok) {
              const result = await response.json()
              throw new Error(result.error || 'Could not record listing view.')
            }
          })
            .catch(requestError => {
              recordedListingViews.current.delete(viewKey)
              setError(requestError.message)
            })
      }
    }

  }, [accountLoading, listings, searchParams, user?.role])

  const filteredListings = useMemo(() => {
    const query = search.trim().toLowerCase()
    return listings.filter(listing => {
      const activeCategory = category || allMarketCategoryFilter
      const matchesCategory = !activeCategory || sameCategory(listing.category, activeCategory)
      const matchesSearch = !query || [listing.title, listing.description, listing.category]
        .some(value => String(value ?? '').toLowerCase().includes(query))
      const matchesCity = !locationCity || listing.city?.toLowerCase() === locationCity.toLowerCase()
      const matchesCountry = !locationCountry || listing.country?.toLowerCase() === locationCountry.toLowerCase()
      const matchesPropertyType = !propertyType || listing.propertyType?.toLowerCase() === propertyType.toLowerCase()
      return matchesCategory && matchesSearch && matchesCity && matchesCountry && matchesPropertyType
    })
  }, [allMarketCategoryFilter, category, listings, locationCity, locationCountry, propertyType, search])

  const marketCategories = useMemo(() => {
    const categoriesByKey = new Map()
    listings.forEach(listing => {
      if (listing.category && !categoriesByKey.has(listing.category.toLowerCase())) {
        categoriesByKey.set(listing.category.toLowerCase(), listing.category)
      }
    })
    return [...categoriesByKey.values()].sort((first, second) => (
      getMarketplaceCategoryLabel(first).localeCompare(getMarketplaceCategoryLabel(second))
    ))
  }, [listings])

  useEffect(() => {
    const query = searchParams.get('search') || ''
    const requestedCategory = searchParams.get('category') || ''
    const showAllMarket = searchParams.get('market') === 'all'
    const productId = searchParams.get('product')
    const listedCategory = marketCategories.find(value => sameCategory(value, requestedCategory))
      || marketplaceCategoryOptions.find(item => sameCategory(item.id, requestedCategory))?.id
    setSearch(query)
    setCategory(listedCategory || '')
    setPropertyType('')
    setAllMarketCategoryFilter('')
    setShowListings(Boolean(query || listedCategory || showAllMarket || productId))
  }, [marketCategories, searchParams])

  const marketTabs = useMemo(() => {
    const builtInIds = new Set(marketplaceCategoryOptions.map(item => item.id.toLowerCase()))
    const listedCategoryIds = new Set(marketCategories.map(value => value.toLowerCase()))
    const extraCategories = marketCategories
      .filter(value => !builtInIds.has(value.toLowerCase()))
      .map(value => ({ value, label: getMarketplaceCategoryLabel(value), icon: '◈' }))
    const builtInMarketCategories = marketplaceCategoryOptions
      .filter(item => !['Home Buy', 'Home Rent', 'Room Book'].includes(item.id)
        && listedCategoryIds.has(item.id.toLowerCase()))
      .map(item => ({ value: item.id, label: item.label, icon: item.icon }))
    const listedHomeCategories = categories
    return [
      ...listedHomeCategories,
      { label: 'All Market', icon: '▦', value: '', description: 'Browse every property, product, and service listing.' },
      ...builtInMarketCategories,
      ...extraCategories,
    ]
  }, [marketCategories])

  const propertyTypes = useMemo(() => [...new Set(
    listings
      .filter(listing => {
        const activeCategory = category || allMarketCategoryFilter
        return !activeCategory || sameCategory(listing.category, activeCategory)
      })
      .map(listing => listing.propertyType)
      .filter(Boolean),
  )].sort((first, second) => first.localeCompare(second)), [allMarketCategoryFilter, category, listings])

  const locationCities = useMemo(() => [...new Set([
    ...ethiopianCities,
    user?.city,
    ...listings.map(listing => listing.city),
  ].filter(Boolean))].sort(), [listings, user?.city])

  const locationCountries = useMemo(() => [...new Set([
    'Ethiopia',
    ...listings.map(listing => listing.country),
  ].filter(Boolean))].sort(), [listings])

  function changeLocation(city, country) {
    setLocationCity(city)
    setLocationCountry(country)
    const cacheKey = `redsea-location-filter:${user?.id || 'guest'}`
    localStorage.setItem(cacheKey, JSON.stringify({ city, country }))
  }

  async function unlockListing(listing) {
    if (!(listing.lockEnabled ?? lockEnabled)) return listing
    setUnlockingId(listing.id)
    setUnlockMessage('')
    try {
      const response = await fetch(`/api/marketplace/${listing.id}/demo-unlock`, { method: 'POST' })
      const result = await response.json()
      if (response.status === 402 && result.requiresPayment) {
        setUser(current => current
          ? { ...current, remainingViewCredits: Number(result.remainingViewCredits || 0) }
          : current)
        setPaymentViewFee(Number(result.feeAmount ?? viewFee))
        setPaymentListingId(listing.id)
        return null
      }
      if (!response.ok) throw new Error(result.error || 'Could not unlock this listing.')
      const refreshedListings = await loadListings()
      const refreshedListing = refreshedListings?.find(item => item.id === listing.id)
      if (!refreshedListing) {
        throw new Error('The listing unlocked, but its latest details could not be loaded. Please reload and try again.')
      }
      const updated = {
        ...listing,
        ...refreshedListing,
        isUnlocked: true,
        unlockExpiresAt: result.unlockExpiresAt || null,
        remainingViewCredits: Number(result.remainingViewCredits ?? listing.remainingViewCredits ?? 0),
      }
      setUser(current => current
        ? { ...current, remainingViewCredits: updated.remainingViewCredits }
        : current)
      setListings(current => current.map(item => item.id === listing.id ? updated : item))
      setSelectedListing(current => current?.id === listing.id ? updated : current)
      setUnlockMessage(result.freeView
        ? 'Free bonus view unlocked.'
        : 'Listing details are available.')
      return updated
    } catch (requestError) {
      setUnlockMessage(requestError.message)
      return null
    } finally {
      setUnlockingId(null)
    }
  }

  async function openListing(listing) {
    if (listing.lockEnabled ?? lockEnabled) {
      const unlocked = await unlockListing(listing)
      if (!unlocked) return
      listing = unlocked
    }
    const params = new URLSearchParams(searchParams)
    params.set('product', String(listing.id))
    setSearchParams(params)
  }

  function selectCategory(item) {
    setCategory(item.value)
    setAllMarketCategoryFilter('')
    setPropertyType('')
    setSelectedListing(null)
    setSearchParams(item.value ? { category: item.value } : { market: 'all' })
    setSearch('')
    setShowListings(true)
  }

  async function toggleFavorite(listing) {
    if (!user) {
      setFavoriteMessage('Sign in to save offers to your favorites.')
      return
    }
    setFavoriteBusyId(listing.id)
    setFavoriteMessage('')
    try {
      const response = await fetch(`/api/favorites/${listing.id}`, {
        method: listing.isFavorite ? 'DELETE' : 'POST',
      })
      const result = await response.json()
      if (!response.ok) {
        if (response.status === 401) {
          navigate('/login')
          return
        }
        throw new Error(result.error || 'Could not update your favorites.')
      }
      setListings(current => current.map(item => item.id === listing.id
        ? { ...item, isFavorite: result.isFavorite }
        : item))
    } catch (requestError) {
      setFavoriteMessage(requestError.message)
    } finally {
      setFavoriteBusyId(null)
    }
  }

  function startPurchaseRequest(listing) {
    navigate(`/checkout?listing=${encodeURIComponent(listing.id)}`)
  }

  function closeProduct() {
    const params = new URLSearchParams(searchParams)
    params.delete('product')
    setSearchParams(params)
  }

  const greetingName = accountLoading ? 'there' : user?.fullName?.trim() || 'there'

  return (
    <section className="marketplace-page">
      <header className="marketplace-heading">
        <div>
          <span className="marketplace-eyebrow">{siteSettings.brandName}</span>
          <p className="marketplace-greeting">
            Hey, {greetingName} <span role="img" aria-label="waving hand">👋</span>
          </p>
          <h1>Explore the market</h1>
          <p>Find homes, products, services, and bookings from approved providers.</p>
        </div>
      </header>

      <div className="marketplace-filter-toolbar">
        <div className="marketplace-category-row" role="group" aria-label="Filter offers by category">
          {marketTabs.map(item => (
            <button
              key={item.label}
              className={`marketplace-category-pill${category === item.value ? ' selected' : ''}`}
              aria-pressed={category === item.value}
              onClick={() => selectCategory(item)}
            >
              <span aria-hidden="true">{item.icon}</span>
              {item.label}
            </button>
          ))}
        </div>

        <section className="marketplace-location-filter" aria-label={t('LOCATION FILTER')}>
          <div>
            <span className="marketplace-eyebrow">{t('LOCATION FILTER')}</span>
            <strong>{t('Show properties near you')}</strong>
          </div>
          <label>
            <span>{t('City / area')}</span>
            <select value={locationCity} onChange={event => changeLocation(event.target.value, locationCountry)}>
              <option value="">{t('All cities')}</option>
              {locationCities.map(city => <option key={city} value={city}>{city}</option>)}
            </select>
          </label>
          <label>
            <span>{t('Country')}</span>
            <select value={locationCountry} onChange={event => changeLocation(locationCity, event.target.value)}>
              <option value="">{t('All countries')}</option>
              {locationCountries.map(country => <option key={country} value={country}>{country}</option>)}
            </select>
          </label>
        </section>
      </div>

      {!category && showListings && (
        <label className="marketplace-market-filter">
          <span>{t('Market category')}</span>
          <select
            value={allMarketCategoryFilter}
            onChange={event => {
              setAllMarketCategoryFilter(event.target.value)
              setPropertyType('')
            }}
          >
            <option value="">{t('All categories')}</option>
            {marketCategories.map(item => (
              <option key={item} value={item}>{getMarketplaceCategoryLabel(item)}</option>
            ))}
          </select>
        </label>
      )}

      {propertyTypes.length > 0 && (category || allMarketCategoryFilter) && (
        <section className="marketplace-type-filter" aria-label="Filter properties by type">
          <span className="marketplace-eyebrow">{t('PRODUCT / SERVICE TYPE')}</span>
          <div className="marketplace-type-row" role="group" aria-label="Filter by property, product, or service type">
            <button
              type="button"
              className={!propertyType ? 'selected' : ''}
              aria-pressed={!propertyType}
              onClick={() => setPropertyType('')}
            >
              All types
            </button>
            {propertyTypes.map(type => (
              <button
                type="button"
                key={type}
                className={propertyType === type ? 'selected' : ''}
                aria-pressed={propertyType === type}
                onClick={() => setPropertyType(type)}
              >
                {type}
              </button>
            ))}
          </div>
        </section>
      )}

      {!showListings && <section className="marketplace-category-section" aria-labelledby="marketplace-categories-heading">
        <div className="marketplace-section-heading">
          <div>
            <span className="marketplace-eyebrow">FIND THE RIGHT PLACE</span>
            <h2 id="marketplace-categories-heading">Explore the market</h2>
          </div>
        </div>
        <div className="marketplace-category-card-grid">
          {marketTabs.map((item, index) => (
            <MarketplaceCategoryCard
              key={item.value}
              item={item}
              index={index}
              selected={category === item.value}
              listings={listings}
              imageStyle={effectiveImageStyle}
              onSelect={selectCategory}
            />
          ))}
        </div>
      </section>}

      {selectedListing && (
        <ProductDetail
          listing={selectedListing}
          onBack={closeProduct}
          user={user}
          onBuy={startPurchaseRequest}
          lockEnabled={selectedListing.lockEnabled ?? lockEnabled}
          onUnlock={unlockListing}
          unlocking={unlockingId === selectedListing.id}
        />
      )}

      {showListings && !selectedListing && (
        <section className="marketplace-results-view" aria-labelledby="marketplace-offers-heading">
          <div className="marketplace-results-topline">
            <button className="marketplace-back-button" onClick={() => {
              setShowListings(false)
              setSearchParams({})
            }}>
              <span aria-hidden="true">←</span> Categories
            </button>
          </div>
          <div className="marketplace-section-heading marketplace-offers-heading">
            <div>
              <span className="marketplace-eyebrow">AVAILABLE MARKET OFFERS</span>
              <h2 id="marketplace-offers-heading">{category ? getMarketplaceCategoryLabel(category) : 'All Market'}</h2>
            </div>
            {!loading && <span className="marketplace-result-count">{filteredListings.length} listings</span>}
          </div>

          {error && (
            <div className="marketplace-message marketplace-error" role="alert">
              <span>{error}</span>
              <button onClick={loadListings}>Try again</button>
            </div>
          )}

          {favoriteMessage && (
            <div className="marketplace-message marketplace-favorite-message" role="status">
              <span>{favoriteMessage}</span>
              {!user && <Link to="/login">Sign in</Link>}

            </div>
          )}

          {unlockMessage && (
            <div className="marketplace-message" role="status">
              <span>{unlockMessage}</span>
            </div>
          )}

          {loading ? (
            <div className="marketplace-message" role="status">Loading properties…</div>
          ) : !error && filteredListings.length === 0 ? (
            <div className="marketplace-empty">
              <span className="marketplace-empty-icon" aria-hidden="true">⌂</span>
              <h3>{listings.length === 0 ? 'New property listings are on the way' : 'No properties match your search'}</h3>
              <p>
                {listings.length === 0
                  ? 'Approved providers can list properties, products, and services across market categories.'
                  : 'Try a different search or choose another category.'}
              </p>
              {listings.length === 0 && <Link to="/sell">List an offer <span aria-hidden="true">→</span></Link>}
            </div>
          ) : (
            <div className="marketplace-offer-grid">
              {filteredListings.map(listing => (
                <OfferCard
                  key={listing.id}
                  listing={listing}
                  onOpen={openListing}
                  onFavorite={toggleFavorite}
                  favoriteBusy={favoriteBusyId === listing.id}
                  lockEnabled={listing.lockEnabled ?? lockEnabled}
                  unlocking={unlockingId === listing.id}
                  imageStyle={effectiveImageStyle}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {paymentListingId && (
        <PaymentDialog
          purpose="listing_unlock"
          listingId={paymentListingId}
          listing={listings.find(listing => listing.id === paymentListingId)}
          singleViewPrice={paymentViewFee ?? viewFee}
          remainingViewCredits={Number(user?.remainingViewCredits
            ?? listings.find(listing => listing.id === paymentListingId)?.remainingViewCredits
            ?? 0)}
          onClose={() => {
            setPaymentListingId(null)
            setPaymentViewFee(null)
          }}
          onPaid={openPaidListing}
        />
      )}

      <aside className="marketplace-sell-callout">
        <div>
          <span className="marketplace-eyebrow">FOR PROPERTY OWNERS AND AGENTS</span>
          <h2>List in the All Market</h2>
          <p>Apply to list property, products, or services in your market category.</p>
        </div>
        <Link to="/sell">List your offer <span aria-hidden="true">→</span></Link>
      </aside>

    </section>
  )
}

export function FavoritesPage() {
  const { user, isLoading: accountLoading, setUser } = useAccount()
  const siteSettings = useSiteSettings()
  const navigate = useNavigate()
  const [favorites, setFavorites] = useState([])
  const [lockEnabled, setLockEnabled] = useState(false)
  const [listingCardImageStyle, setListingCardImageStyle] = useState('original')
  const [viewFee, setViewFee] = useState(0)
  const [unlockingId, setUnlockingId] = useState(null)
  const [paymentListingId, setPaymentListingId] = useState(null)
  const [paymentViewFee, setPaymentViewFee] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const effectiveImageStyle = siteSettings.settingsLoaded
    ? (siteSettings.listingCardImageStyle === 'modern' ? 'modern' : 'original')
    : listingCardImageStyle

  const loadFavorites = useCallback(async () => {
    if (!user) {
      setFavorites([])
      setLockEnabled(false)
      setLoading(false)
      return
    }
    setLoading(true)
    setError('')
    try {
      const response = await fetch('/api/favorites')
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not load your favorites.')
      setFavorites(result.favorites)
      setLockEnabled(Boolean(result.lockEnabled))
      setListingCardImageStyle(result.listingCardImageStyle === 'modern' ? 'modern' : 'original')
      setViewFee(Number(result.viewFee || 0))
      return result.favorites
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    if (!accountLoading) loadFavorites()
  }, [accountLoading, loadFavorites])

  useEffect(() => {
    window.addEventListener('focus', loadFavorites)
    return () => window.removeEventListener('focus', loadFavorites)
  }, [loadFavorites])

  useEffect(() => {
    const nextExpiry = favorites
      .filter(listing => listing.isUnlocked && listing.unlockExpiresAt)
      .map(listing => Date.parse(listing.unlockExpiresAt))
      .filter(expiry => Number.isFinite(expiry) && expiry > Date.now())
      .sort((first, second) => first - second)[0]
    if (!nextExpiry) return undefined
    const timer = window.setTimeout(loadFavorites, Math.max(0, nextExpiry - Date.now() + 25))
    return () => window.clearTimeout(timer)
  }, [favorites, loadFavorites])

  async function removeFavorite(listingId) {
    setError('')
    try {
      const response = await fetch(`/api/favorites/${listingId}`, { method: 'DELETE' })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not remove this favorite.')
      setFavorites(current => current.filter(listing => listing.id !== listingId))
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  async function openFavorite(listing) {
    if (!(listing.lockEnabled ?? lockEnabled)) {
      navigate(`/marketplace?product=${encodeURIComponent(listing.id)}`)
      return
    }
    setUnlockingId(listing.id)
    setError('')
    try {
      const response = await fetch(`/api/marketplace/${listing.id}/demo-unlock`, { method: 'POST' })
      const result = await response.json()
      if (response.status === 402 && result.requiresPayment) {
        setUser(current => current
          ? { ...current, remainingViewCredits: Number(result.remainingViewCredits || 0) }
          : current)
        setPaymentViewFee(Number(result.feeAmount ?? viewFee))
        setPaymentListingId(listing.id)
        return
      }
      if (!response.ok) throw new Error(result.error || 'Could not open this saved listing.')
      setUser(current => current
        ? { ...current, remainingViewCredits: Number(result.remainingViewCredits ?? listing.remainingViewCredits ?? 0) }
        : current)
      setFavorites(current => current.map(item => item.id === listing.id
        ? {
          ...item,
          isUnlocked: true,
          unlockExpiresAt: result.unlockExpiresAt || null,
          remainingViewCredits: Number(result.remainingViewCredits ?? item.remainingViewCredits ?? 0),
        }
        : item))
      navigate(`/marketplace?product=${encodeURIComponent(listing.id)}`)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setUnlockingId(null)
    }
  }

  async function openPaidFavorite(listingId, remainingViewCredits) {
    setPaymentListingId(null)
    setPaymentViewFee(null)
    if (Number.isFinite(Number(remainingViewCredits))) {
      setUser(current => current
        ? { ...current, remainingViewCredits: Number(remainingViewCredits) }
        : current)
    }
    const refreshedFavorites = await loadFavorites()
    const refreshedListing = refreshedFavorites?.find(listing => String(listing.id) === String(listingId))
    if (refreshedListing) {
      setUser(current => current
        ? { ...current, remainingViewCredits: Number(refreshedListing.remainingViewCredits || 0) }
        : current)
    }
    if (listingId) navigate(`/marketplace?product=${encodeURIComponent(listingId)}`)
  }

  return (
    <section className="marketplace-page marketplace-favorites-page">
      <header className="marketplace-heading">
        <div>
          <span className="marketplace-eyebrow">SAVED OFFERS</span>
          <h1>Your favorites</h1>
          <p>Offers you have saved to come back to later.</p>
        </div>
      </header>
      {accountLoading || loading ? (
        <div className="marketplace-message" role="status">Loading your favorites…</div>
      ) : !user ? (
        <div className="marketplace-empty">
          <span className="marketplace-empty-icon" aria-hidden="true">♡</span>
          <h2>Sign in to see your favorites</h2>
          <p>Your saved offers are stored with your account.</p>
          <Link to="/login">Sign in</Link>
        </div>
      ) : error ? (
        <div className="marketplace-message marketplace-error" role="alert">
          <span>{error}</span>
          <button onClick={loadFavorites}>Try again</button>
        </div>
      ) : favorites.length === 0 ? (
        <div className="marketplace-empty">
          <span className="marketplace-empty-icon" aria-hidden="true">♡</span>
          <h2>No favorites saved yet</h2>
          <p>Tap the heart on an offer to save it here.</p>
          <Link to="/marketplace">Browse offers</Link>
        </div>
      ) : (
        <div className="marketplace-offer-grid marketplace-favorites-grid">
          {favorites.map(listing => (
            <OfferCard
              key={listing.id}
              listing={{ ...listing, isFavorite: true }}
              onOpen={openFavorite}
              onFavorite={savedListing => removeFavorite(savedListing.id)}
              unlocking={unlockingId === listing.id}
              lockEnabled={listing.lockEnabled ?? lockEnabled}
              imageStyle={effectiveImageStyle}
            />
          ))}
        </div>
      )}
      {paymentListingId && (
        <PaymentDialog
          purpose="listing_unlock"
          listingId={paymentListingId}
          listing={favorites.find(listing => listing.id === paymentListingId)}
          singleViewPrice={paymentViewFee ?? viewFee}
          remainingViewCredits={Number(user?.remainingViewCredits
            ?? favorites.find(listing => listing.id === paymentListingId)?.remainingViewCredits
            ?? 0)}
          onClose={() => {
            setPaymentListingId(null)
            setPaymentViewFee(null)
          }}
          onPaid={openPaidFavorite}
        />
      )}
    </section>
  )
}

export function PurchaseRequestsPage() {
  const { user, isLoading: accountLoading } = useAccount()
  const navigationCounts = useNavigationCounts()
  const siteSettings = useSiteSettings()
  const [searchParams, setSearchParams] = useSearchParams()
  const [requests, setRequests] = useState([])
  const [activeTab, setActiveTab] = useState('active')
  const [bookingPage, setBookingPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [paymentRequestId, setPaymentRequestId] = useState(null)
  const requestLoadInFlight = useRef(false)

  const markRequestTabRead = useCallback(async tab => {
    try {
      const response = await fetch('/api/account/nav-read', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tab }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not clear inquiry updates.')
    } catch (requestError) {
      setError(requestError.message)
    }
  }, [])

  const loadRequests = useCallback(async (showLoading = true) => {
    if (user?.role !== 'customer') {
      setRequests([])
      setLoading(false)
      return
    }
    if (requestLoadInFlight.current) return
    requestLoadInFlight.current = true
    if (showLoading) setLoading(true)
    setError('')
    try {
      const response = await fetch('/api/purchase-requests')
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not load your purchase requests.')
      setRequests(result.requests)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      if (showLoading) setLoading(false)
      requestLoadInFlight.current = false
    }
  }, [user])

  useEffect(() => {
    if (!accountLoading && user?.role === 'customer') markRequestTabRead('inquiries')
  }, [accountLoading, markRequestTabRead, user?.id, user?.role])

  const bookingRequests = requests.filter(request => (
    ['confirmed', 'completed'].includes(request.status) || Number(request.paidAmount) > 0
  ))
  const appointmentRequests = requests.filter(request => Boolean(request.appointmentDate))
  const visibleRequests = activeTab === 'bookings'
    ? bookingRequests
    : activeTab === 'appointments'
      ? appointmentRequests
    : requests.filter(request => activeTab === 'active'
      ? ['pending', 'confirmed'].includes(request.status)
      : ['completed', 'cancelled'].includes(request.status))
  const bookingPageCount = Math.max(1, Math.ceil(
    (activeTab === 'appointments' ? appointmentRequests.length : bookingRequests.length) / 10,
  ))
  const visiblePageRequests = activeTab === 'bookings'
    ? bookingRequests.slice((bookingPage - 1) * 10, bookingPage * 10)
    : activeTab === 'appointments'
      ? appointmentRequests.slice((bookingPage - 1) * 10, bookingPage * 10)
    : visibleRequests
  const selectedPaymentRequest = requests.find(request => request.id === paymentRequestId)
  const selectedPaymentDue = selectedPaymentRequest
    ? Math.max(0, Math.round((
      Number(selectedPaymentRequest.totalPrice) - Number(selectedPaymentRequest.paidAmount || 0)
    ) * 100) / 100)
    : 0

  useEffect(() => {
    if (accountLoading || user?.role !== 'customer') return undefined
    loadRequests()
    const interval = window.setInterval(() => loadRequests(false), 1000)
    return () => window.clearInterval(interval)
  }, [accountLoading, loadRequests])

  useEffect(() => {
    setBookingPage(current => Math.min(current, bookingPageCount))
  }, [bookingPageCount])

  useEffect(() => {
    const txRef = searchParams.get('payment_ref')
    if (!txRef || accountLoading || user?.role !== 'customer') return undefined
    let active = true
    fetch(`/api/payments/chapa/verify?tx_ref=${encodeURIComponent(txRef)}`)
      .then(async response => {
        const result = await response.json()
        if (!response.ok) throw new Error(result.error || 'Chapa payment is not verified yet.')
        if (!active) return
        await loadRequests(false)
        const params = new URLSearchParams(searchParams)
        params.delete('payment_ref')
        setSearchParams(params, { replace: true })
      })
      .catch(requestError => { if (active) setError(requestError.message) })
    return () => { active = false }
  }, [accountLoading, loadRequests, searchParams, setSearchParams, user?.role])

  return (
    <section className="marketplace-page marketplace-purchases-page">
      <header className="marketplace-heading">
        <div>
          <span className="marketplace-eyebrow">YOUR ACCOUNT</span>
          <h1>My inquiries</h1>
          <p>Track your inquiries to property owners and agents.</p>
        </div>
        <button className="marketplace-refresh-button" type="button" onClick={() => loadRequests(true)}>Refresh</button>
      </header>
      {accountLoading || loading ? (
        <div className="marketplace-message" role="status">Loading your inquiries…</div>
      ) : !user ? (
        <div className="marketplace-empty">
          <span className="marketplace-empty-icon" aria-hidden="true">🧾</span>
          <h2>Sign in to view your requests</h2>
          <p>Your property inquiries are saved to your customer account.</p>
          <Link to="/login">Sign in</Link>
        </div>
      ) : user.role !== 'customer' ? (
        <div className="marketplace-empty">
          <span className="marketplace-empty-icon" aria-hidden="true">🧾</span>
          <h2>Customer account required</h2>
          <p>Property inquiries are available from customer accounts.</p>
        </div>
      ) : error ? (
        <div className="marketplace-message marketplace-error" role="alert">
          <span>{error}</span>
          <button onClick={loadRequests}>Try again</button>
        </div>
      ) : (
        <>
          <div className="truck-request-tabs" role="tablist" aria-label="Inquiry status">
            <button type="button" role="tab" aria-selected={activeTab === 'active'} onClick={() => { setActiveTab('active'); markRequestTabRead('inquiries') }}>
              Active <span>{requests.filter(request => ['pending', 'confirmed'].includes(request.status)).length}</span>
              {navigationCounts.activeInquiries > 0 && <span className="truck-tab-unread" aria-label={`${navigationCounts.activeInquiries} unread active inquiries`}>{navigationCounts.activeInquiries}</span>}
            </button>
            <button type="button" role="tab" aria-selected={activeTab === 'past'} onClick={() => { setActiveTab('past'); markRequestTabRead('inquiries') }}>
              Past <span>{requests.filter(request => ['completed', 'cancelled'].includes(request.status)).length}</span>
              {navigationCounts.pastInquiries > 0 && <span className="truck-tab-unread" aria-label={`${navigationCounts.pastInquiries} unread past inquiries`}>{navigationCounts.pastInquiries}</span>}
            </button>
            <button type="button" role="tab" aria-selected={activeTab === 'bookings'} onClick={() => {
              setActiveTab('bookings')
              setBookingPage(1)
              markRequestTabRead('bookings')
            }}>
              Bookings & purchases <span>{bookingRequests.length}</span>
              {navigationCounts.bookings > 0 && <span className="truck-tab-unread" aria-label={`${navigationCounts.bookings} unread booking updates`}>{navigationCounts.bookings}</span>}
            </button>
            <button type="button" role="tab" aria-selected={activeTab === 'appointments'} onClick={() => {
              setActiveTab('appointments')
              setBookingPage(1)
            }}>
              Appointments <span>{appointmentRequests.length}</span>
            </button>
            <Link className="truck-request-tab-link" role="tab" aria-selected="false" to="/bid-requests">
              Bid requests
              {navigationCounts.bidRequests > 0 && <span className="truck-tab-unread" aria-label={`${navigationCounts.bidRequests} unread bid requests`}>{navigationCounts.bidRequests}</span>}
            </Link>
          </div>
          {visibleRequests.length === 0 ? (
            <div className="marketplace-empty">
              <span className="marketplace-empty-icon" aria-hidden="true">{activeTab === 'active' ? '🚚' : '🧾'}</span>
              <h2>{activeTab === 'active' ? 'No active inquiries' : activeTab === 'bookings' ? 'No bookings or purchases yet' : activeTab === 'appointments' ? 'No appointment requests yet' : 'No past inquiries'}</h2>
              <p>{activeTab === 'active'
                ? 'Choose a property listing and send an inquiry to the owner or agent.'
                : activeTab === 'bookings'
                  ? 'Confirmed, completed, and paid property bookings or purchases will appear here.'
                  : activeTab === 'appointments'
                    ? 'Visit appointment requests with date and time will appear here.'
                  : 'Completed and cancelled inquiries will appear here.'}</p>
              <Link to="/marketplace">Browse properties</Link>
            </div>
          ) : (
            <div className="marketplace-purchase-request-list">
              {visiblePageRequests.map(request => {
                const ownerName = request.ownerName || request.providerName || 'Property owner'
                const ownerPhone = typeof request.ownerPhone === 'string' ? request.ownerPhone.trim() : ''
                const callPhone = ownerPhone.replace(/[^\d+]/g, '')
                const canCallOwner = /^\+?[1-9]\d{7,14}$/.test(callPhone)
                const activity = getInquiryActivity(request)
                const action = getCustomerAction(request)
                const actionLabel = action === 'rent' ? 'Rental' : action === 'book' ? 'Booking' : 'Purchase'
                const amountDue = Math.max(0, Math.round(
                  (Number(request.totalPrice) - Number(request.paidAmount || 0)) * 100,
                ) / 100)
                const paymentPending = ['pending', 'proof_submitted'].includes(request.purchasePaymentStatus)
                  || (request.category === 'Room Book'
                    && ['pending', 'proof_submitted'].includes(request.depositPaymentStatus))
                const paymentSettled = amountDue <= 0
                return (
                  <article className="marketplace-purchase-request-card" key={request.id}>
                    <div>
                      <div className="marketplace-request-highlights">
                        <span className={`marketplace-request-status status-${request.status}`}>{request.status}</span>
                        <span className="marketplace-request-activity">{actionLabel} request</span>
                        <span className="marketplace-request-activity">
                          <span aria-hidden="true">{activity.icon}</span> {activity.label}
                        </span>
                      </div>
                      <h2>{request.listingTitle}</h2>
                      <p>{getMarketplaceCategoryLabel(request.category)} · {request.quantity} {request.unit}</p>
                      <p>Message: {request.deliveryAddress || 'No message provided'} · {request.deliveryPhone || 'Phone not provided'}</p>
                      <div className="marketplace-owner-contact" aria-label="Owner or agent contact details">
                        <span className="marketplace-owner-contact-name">
                          <small>Owner / agent</small>
                          <strong>{ownerName}</strong>
                        </span>
                        {ownerPhone ? (
                          canCallOwner ? (
                            <a className="marketplace-owner-call" href={`tel:${callPhone}`} aria-label={`Call ${ownerName} at ${ownerPhone}`}>
                              <span aria-hidden="true">📞</span> Call owner / agent · <strong>{ownerPhone}</strong>
                            </a>
                          ) : (
                            <span className="marketplace-owner-phone">
                              <span aria-hidden="true">📞</span> {ownerPhone}
                            </span>
                          )
                        ) : (
                          <span className="marketplace-owner-phone">📞 Phone not available</span>
                        )}
                      </div>
                      {request.appointmentDate && <p>Visit appointment date: {request.appointmentDate}</p>}
                      {request.appointmentTime && <p>Visit appointment time: {request.appointmentTime}</p>}
                      {request.checkInDate && <p>Check-in date: {request.checkInDate}</p>}
                      {request.checkOutDate && <p>Check-out date: {request.checkOutDate}</p>}
                      {request.depositPaymentStatus && <p>Room deposit payment: {request.depositPaymentStatus.replace('_', ' ')}</p>}
                      {request.purchasePaymentStatus === 'proof_submitted' && <p>Full payment receipt is waiting for Root review.</p>}
                      {(request.purchasePaymentStatus === 'paid'
                        || request.depositPaymentStatus === 'paid'
                        || paymentSettled) && (
                        <button
                          type="button"
                          className="marketplace-receipt-button"
                          onClick={() => window.open(
                            `/api/receipts/purchase-requests/${request.id}`,
                            '_blank',
                            'noopener,noreferrer',
                          )}
                        >
                          Generate receipt PDF
                        </button>
                      )}
                      <small>Confirm the listing availability and terms directly with the owner.</small>
                      <small>Submitted {request.createdAt}</small>
                    </div>
                    <div className="marketplace-purchase-request-payment">
                      <strong>{Number(request.totalPrice).toLocaleString()} ETB</strong>
                      {request.listingId && (
                        <button
                          className="marketplace-inquiry-action"
                          type="button"
                          aria-label={`${getCustomerActionLabel(action)} ${request.listingTitle}`}
                          onClick={() => setPaymentRequestId(request.id)}
                        >
                          {getCustomerActionLabel(action)}
                        </button>
                      )}
                      {paymentSettled && <span>Paid in full</span>}
                      {activeTab === 'active' && request.status === 'confirmed' && amountDue > 0 && !paymentPending && (
                        <button type="button" onClick={() => setPaymentRequestId(request.id)}>
                          {action === 'rent'
                            ? 'Rent now'
                            : action === 'book'
                              ? 'Book now'
                              : 'Buy now'} · {amountDue.toLocaleString()} ETB
                        </button>
                      )}
                      {siteSettings.marketplacePaymentsEnabled === true
                        || siteSettings.marketplacePaymentsEnabled === 'true'
                        ? request.status === 'confirmed' && amountDue > 0 && !paymentPending && (
                          <button type="button" onClick={() => setPaymentRequestId(request.id)}>
                            {action === 'rent'
                              ? 'Pay rent'
                              : action === 'book'
                                ? 'Pay booking total'
                                : 'Pay purchase total'} · {amountDue.toLocaleString()} ETB
                          </button>
                        )
                        : null}
                    </div>
                  </article>
                )
              })}
            </div>
          )}
          {(activeTab === 'bookings' || activeTab === 'appointments') && bookingPageCount > 1 && (
            <nav className="marketplace-request-pagination" aria-label="Bookings and purchases pagination">
              <button type="button" disabled={bookingPage === 1} onClick={() => setBookingPage(page => page - 1)}>← Previous</button>
              <span>Page {bookingPage} of {bookingPageCount} · {activeTab === 'appointments' ? appointmentRequests.length : bookingRequests.length} items</span>
              <button type="button" disabled={bookingPage === bookingPageCount} onClick={() => setBookingPage(page => page + 1)}>Next →</button>
            </nav>
          )}
        </>
      )}
      {paymentRequestId && (
        <PaymentDialog
          purpose="marketplace_purchase"
          purchaseRequestId={paymentRequestId}
          purchaseRequest={selectedPaymentRequest
            ? { ...selectedPaymentRequest, paymentDue: selectedPaymentDue }
            : null}
          onClose={() => setPaymentRequestId(null)}
          onPaid={() => {
            setPaymentRequestId(null)
            loadRequests(false)
          }}
        />
      )}
    </section>
  )
}
