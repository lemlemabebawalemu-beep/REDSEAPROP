import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAccount } from '../contexts/AccountContext'
import { useSiteSettings } from '../contexts/SiteSettingsContext'
import { getMarketplaceCategoryLabel, marketplaceCategoryOptions } from '../utils/marketplaceCategories'
import { ethiopianCities } from '../utils/ethiopianCities'
import BidRequestThread from '../components/BidRequestThread'
import './CustomerToolsPage.css'

const bidRequestCategories = marketplaceCategoryOptions.map(item => item.id)

async function readJson(response, message) {
  const result = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(result.error || message)
  return result
}

function SignInPrompt({ title, text }) {
  return (
    <div className="customer-tool-empty">
      <span aria-hidden="true">🔐</span>
      <h2>{title}</h2>
      <p>{text}</p>
      <Link to="/login">Sign in</Link>
    </div>
  )
}

function getCustomerAction(item) {
  if (item.customerAction === 'rent' || item.category === 'Home Rent') return 'rent'
  if (item.customerAction === 'book' || item.category === 'Room Book') return 'book'
  return 'buy'
}

function getActionNoun(action) {
  return action === 'rent' ? 'rental' : action === 'book' ? 'booking' : 'purchase'
}

const cityCoordinates = {
  'Addis Ababa': [9.03, 38.74], Adama: [8.54, 39.27], Adigrat: [14.28, 39.46],
  'Arba Minch': [6.03, 37.55], Asosa: [10.07, 34.53], Axum: [14.12, 38.72],
  'Bahir Dar': [11.59, 37.39], Bishoftu: [8.75, 38.98], 'Dire Dawa': [9.59, 41.87],
  Dessie: [11.13, 39.63], Dilla: [6.41, 38.31], Gambela: [8.25, 34.58],
  Gondar: [12.61, 37.47], Harar: [9.31, 42.12], Hawassa: [7.06, 38.48],
  Jigjiga: [9.35, 42.8], Jimma: [7.67, 36.83], Mekelle: [13.5, 39.47],
  Nekemte: [9.09, 36.55], Shashamane: [7.2, 38.6], Woldia: [11.83, 39.6],
}

function estimateDistanceKm(start, destination) {
  const from = cityCoordinates[String(start || '').trim()]
  const to = cityCoordinates[String(destination || '').trim()]
  if (!from || !to) return null
  const rad = value => value * Math.PI / 180
  const dLat = rad(to[0] - from[0])
  const dLon = rad(to[1] - from[1])
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(rad(from[0])) * Math.cos(rad(to[0])) * Math.sin(dLon / 2) ** 2
  return Math.round(6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)))
}

export function CartPage() {
  const { user, isLoading: accountLoading } = useAccount()
  const navigate = useNavigate()
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadCart = useCallback(async () => {
    if (user?.role !== 'customer') {
      setItems([])
      setLoading(false)
      return
    }
    setLoading(true)
    setError('')
    try {
      const result = await readJson(await fetch('/api/cart'), 'Could not load your cart.')
      setItems(result.items)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    if (!accountLoading) loadCart()
  }, [accountLoading, loadCart])

  async function updateQuantity(listingId, quantity) {
    setError('')
    try {
      await readJson(await fetch(`/api/cart/${listingId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ quantity: Number(quantity) }),
      }), 'Could not update this cart item.')
      await loadCart()
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  async function removeItem(listingId) {
    setError('')
    try {
      await readJson(await fetch(`/api/cart/${listingId}`, { method: 'DELETE' }), 'Could not remove this cart item.')
      setItems(current => current.filter(item => item.listingId !== listingId))
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  const total = useMemo(
    () => items.reduce((sum, item) => sum + Number(item.price) * Number(item.quantity), 0),
    [items],
  )

  return (
    <section className="customer-tool-page">
      <header className="customer-tool-heading">
        <span className="marketplace-eyebrow">YOUR ACCOUNT</span>
        <h1>Booking shortlist</h1>
        <p>Keep property listings together while you decide which owner to contact.</p>
      </header>
      {accountLoading || loading ? (
        <div className="customer-tool-notice" role="status">Loading your shortlist…</div>
      ) : !user ? (
        <SignInPrompt title="Sign in to save properties" text="Your shortlist is saved with your customer account." />
      ) : user.role !== 'customer' ? (
        <SignInPrompt title="Customer account required" text="Your property shortlist is available with a customer account." />
      ) : error ? (
        <div className="customer-tool-notice customer-tool-error" role="alert">
          <span>{error}</span><button onClick={loadCart}>Try again</button>
        </div>
      ) : items.length === 0 ? (
        <div className="customer-tool-empty">
          <span aria-hidden="true">🛒</span>
          <h2>Your shortlist is empty</h2>
          <p>Save a property from its listing to keep it here.</p>
          <Link to="/marketplace">Browse properties</Link>
        </div>
      ) : (
        <>
          <div className="customer-cart-list">
            {items.map(item => (
              <article className="customer-cart-item" key={item.listingId}>
                <div className="customer-cart-item-info">
                  <span>{getMarketplaceCategoryLabel(item.category)}</span>
                  <h2>{item.title}</h2>
                  <p>{item.providerName} · {Number(item.price).toLocaleString()} ETB / {item.unit}</p>
                  <Link to={`/marketplace?product=${item.listingId}`}>View offer details ↗</Link>
                </div>
                <label className="customer-cart-quantity">
                  Quantity ({item.unit})
                  <input
                    type="number"
                    min="0.001"
                    max="10000"
                    step="0.001"
                    defaultValue={item.quantity}
                    onBlur={event => {
                      if (Number(event.target.value) !== Number(item.quantity)) updateQuantity(item.listingId, event.target.value)
                    }}
                  />
                </label>
                <strong className="customer-cart-subtotal">
                  {(Number(item.price) * Number(item.quantity)).toLocaleString()} ETB
                </strong>
                <button className="customer-tool-remove" onClick={() => removeItem(item.listingId)}>Remove</button>
              </article>
            ))}
          </div>
          <div className="customer-cart-total">
            <span>Estimated total <small>Payment is not collected in the cart.</small></span>
            <strong>{total.toLocaleString()} ETB</strong>
          </div>
          <div className="customer-cart-checkout">
            <p>Delivery charges are confirmed by the provider. No payment is collected now.</p>
            <button type="button" onClick={() => navigate('/checkout?cart=1')}>Continue to checkout</button>
          </div>
        </>
      )}
    </section>
  )
}

export function CheckoutPage() {
  const { user, isLoading: accountLoading } = useAccount()
  const siteSettings = useSiteSettings()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const isCartCheckout = searchParams.get('cart') === '1'
  const listingId = searchParams.get('listing')
  const bidId = searchParams.get('bid')
  const isBidCheckout = Boolean(bidId)
  const isVisitRequest = searchParams.get('visit') === '1'
  const [items, setItems] = useState([])
  const [quantity, setQuantity] = useState('1')
  const [deliveryRequested, setDeliveryRequested] = useState(false)
  const [startLocation, setStartLocation] = useState('')
  const [deliveryLocation, setDeliveryLocation] = useState('')
  const [deliveryAddress, setDeliveryAddress] = useState('')
  const [deliveryPhone, setDeliveryPhone] = useState('')
  const [appointmentDate, setAppointmentDate] = useState('')
  const [appointmentTime, setAppointmentTime] = useState('')
  const [checkInDate, setCheckInDate] = useState('')
  const [checkOutDate, setCheckOutDate] = useState('')
  const [availableRoomsForDates, setAvailableRoomsForDates] = useState(null)
  const [checkingRoomAvailability, setCheckingRoomAvailability] = useState(false)
  const checkInRef = useRef(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [confirmation, setConfirmation] = useState(null)

  const loadCheckoutItems = useCallback(async () => {
    if (user?.role !== 'customer') {
      setItems([])
      setLoading(false)
      return
    }

    setLoading(true)
    setError('')
    try {
      if (isCartCheckout) {
        const result = await readJson(await fetch('/api/cart'), 'Could not load your cart.')
        setItems(result.items.map(item => ({ ...item, id: item.listingId })))
        return
      }

      if (bidId) {
        const result = await readJson(await fetch(`/api/bid-requests/${encodeURIComponent(bidId)}`), 'Could not load this accepted provider offer.')
        const bid = result.bid
        setQuantity(String(bid.quantity))
        setItems([{
          listingId: bid.listingId,
          title: bid.listingTitle,
          category: bid.category,
          customerAction: bid.customerAction,
          providerName: bid.providerName,
          unit: bid.unit,
          price: bid.offeredPrice,
          quantity: bid.quantity,
        }])
        return
      }

      if (!listingId) {
        setItems([])
        setError('Choose a product or return to your cart to continue.')
        return
      }

      const result = await readJson(await fetch('/api/marketplace'), 'Could not load this product.')
      const listing = result.listings.find(item => String(item.id) === listingId)
      if (!listing) throw new Error('This product is no longer available.')
      setItems([{ ...listing, listingId: listing.id, totalRoomQuantity: listing.quantity, quantity: 1 }])
    } catch (requestError) {
      setError(requestError.message)
      setItems([])
    } finally {
      setLoading(false)
    }
  }, [bidId, isCartCheckout, listingId, user])

  useEffect(() => {
    if (!accountLoading) loadCheckoutItems()
  }, [accountLoading, loadCheckoutItems])

  useEffect(() => {
    if (user?.phone) setDeliveryPhone(current => current || user.phone)
  }, [user?.phone])

  const roomListingId = items.find(item => item.category === 'Room Book')?.listingId

  useEffect(() => {
    if (!roomListingId || !checkInDate || !checkOutDate || checkOutDate <= checkInDate) {
      setAvailableRoomsForDates(null)
      setCheckingRoomAvailability(false)
      return
    }

    const controller = new AbortController()
    setCheckingRoomAvailability(true)
    fetch(`/api/marketplace/${roomListingId}/availability?checkInDate=${encodeURIComponent(checkInDate)}&checkOutDate=${encodeURIComponent(checkOutDate)}`, {
      signal: controller.signal,
    })
      .then(response => readJson(response, 'Could not check room availability.'))
      .then(result => setAvailableRoomsForDates(Number(result.availableQuantity)))
      .catch(requestError => {
        if (requestError.name !== 'AbortError') setError(requestError.message)
      })
      .finally(() => {
        if (!controller.signal.aborted) setCheckingRoomAvailability(false)
      })

    return () => controller.abort()
  }, [checkInDate, checkOutDate, roomListingId])

  useEffect(() => {
    if (items[0]?.category !== 'Room Book') return
    const timer = window.setTimeout(() => {
      if (checkInRef.current?.showPicker) {
        try {
          checkInRef.current.showPicker()
        } catch {
          checkInRef.current.focus()
        }
      }
    }, 120)
    return () => window.clearTimeout(timer)
  }, [items])

  const total = useMemo(() => items.reduce(
    (sum, item) => {
      const itemQuantity = Number(isCartCheckout || isBidCheckout ? item.quantity : quantity)
      const nights = item.category === 'Room Book' && checkInDate && checkOutDate
        ? Math.max(0, Math.round((Date.parse(`${checkOutDate}T00:00:00Z`) - Date.parse(`${checkInDate}T00:00:00Z`)) / 86400000))
        : item.category === 'Room Book' ? 0 : 1
      return sum + Number(item.price) * itemQuantity * nights
    },
    0,
  ), [checkInDate, checkOutDate, isBidCheckout, isCartCheckout, items, quantity])
  const roomNights = checkInDate && checkOutDate
    ? Math.max(0, Math.round((Date.parse(`${checkOutDate}T00:00:00Z`) - Date.parse(`${checkInDate}T00:00:00Z`)) / 86400000))
    : 0
  const hasRoomBooking = items.some(item => item.category === 'Room Book')
  const primaryAction = items.length === 1 ? getCustomerAction(items[0]) : ''
  const actionNoun = getActionNoun(primaryAction)
  const marketplacePaymentsEnabled = siteSettings.marketplacePaymentsEnabled === true
    || siteSettings.marketplacePaymentsEnabled === 'true'
  const requestedRoomQuantity = hasRoomBooking
    ? Number(isCartCheckout || isBidCheckout ? items.find(item => item.category === 'Room Book')?.quantity : quantity)
    : 0
  const roomDepositAmount = hasRoomBooking
    ? Math.min(total, Number(siteSettings.roomBookingDepositAmount || 0))
    : 0
  const distanceKm = estimateDistanceKm(startLocation, deliveryLocation)

  async function submitCheckout(event) {
    event.preventDefault()
    setSubmitting(true)
    setError('')
    try {
      const response = await fetch(
        isCartCheckout ? '/api/cart/checkout' : '/api/purchase-requests',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(isCartCheckout
            ? {
              deliveryAddress, deliveryPhone, appointmentDate, appointmentTime, checkInDate, checkOutDate,
              deliveryRequested, startLocation, deliveryLocation, distanceKm,
            }
            : isBidCheckout
              ? {
                bidRequestId: Number(bidId), deliveryAddress, deliveryPhone, appointmentDate, appointmentTime,
                checkInDate, checkOutDate, deliveryRequested, startLocation, deliveryLocation, distanceKm,
              }
              : {
                listingId,
                quantity: Number(quantity || 1),
                deliveryAddress,
                deliveryPhone,
                appointmentDate,
                appointmentTime,
                checkInDate,
                checkOutDate,
                visitRequest: isVisitRequest,
                deliveryRequested,
                startLocation,
                deliveryLocation,
                distanceKm,
              }),
        },
      )
      const result = await readJson(response, 'Could not submit your purchase request.')
      setConfirmation({
        requestCount: isCartCheckout ? result.requests.length : 1,
        total: isCartCheckout
          ? result.requests.reduce((sum, purchaseRequest) => sum + Number(purchaseRequest.totalPrice), 0)
          : Number(result.request.totalPrice),
      })
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSubmitting(false)
    }
  }

  if (accountLoading || loading) {
    return <section className="customer-tool-page"><div className="customer-tool-notice" role="status">Loading checkout…</div></section>
  }
  if (!user || user.role !== 'customer') {
    return <section className="customer-tool-page"><SignInPrompt title="Customer account required" text="Sign in with a customer account to continue checkout." /></section>
  }
  if (confirmation) {
    return (
      <section className="customer-tool-page">
        <div className="customer-checkout-confirmation">
          <span aria-hidden="true">✓</span>
          <h1>{primaryAction ? `${actionNoun[0].toUpperCase()}${actionNoun.slice(1)} request sent` : 'Requests sent'}</h1>
          <p>
            {confirmation.requestCount} {primaryAction ? `${actionNoun} request` : 'request'}{confirmation.requestCount === 1 ? '' : 's'} sent. This does not confirm a sale, lease, or booking.
          </p>
          <strong>{hasRoomBooking ? 'Estimated stay total' : primaryAction === 'rent' ? 'Listed rental total' : 'Listed price'}: {confirmation.total.toLocaleString()} ETB</strong>
          {hasRoomBooking && !marketplacePaymentsEnabled && (
            <strong>Deposit quote: {roomDepositAmount.toLocaleString()} ETB</strong>
          )}
          <p>The property owner or agent will confirm availability and terms with you.</p>
          <Link to="/truck">Track your request</Link>
        </div>
      </section>
    )
  }

  return (
    <section className="customer-tool-page customer-checkout-page">
      <header className="customer-tool-heading">
        <span className="marketplace-eyebrow">{primaryAction ? `${actionNoun.toUpperCase()} REQUEST` : 'MARKET REQUEST'}</span>
        <h1>{primaryAction ? `${primaryAction === 'buy' ? 'Buy' : primaryAction === 'rent' ? 'Rent' : 'Book'} this offer` : 'Contact the provider'}</h1>
        <p>Send your contact details and request. The owner or agent confirms availability and terms before payment.</p>
      </header>
      {error && <div className="customer-tool-notice customer-tool-error" role="alert">{error}</div>}
      {items.length === 0 ? (
        <div className="customer-tool-empty">
          <span aria-hidden="true">⌂</span>
          <h2>{error ? 'Inquiry unavailable' : 'No property selected'}</h2>
          <p>{error || 'Choose a property listing to send an inquiry.'}</p>
          <Link to={isCartCheckout ? '/cart' : '/marketplace'}>{isCartCheckout ? 'Back to shortlist' : 'Browse properties'}</Link>
        </div>
      ) : (
        <form className="customer-checkout-layout" onSubmit={submitCheckout}>
          <div className="customer-checkout-form">
            <section className="customer-checkout-panel">
              <h2>Your inquiry</h2>
              <label>
                <span>Message to the owner or agent</span>
                <textarea
                  value={deliveryAddress}
                  onChange={event => setDeliveryAddress(event.target.value)}
                  maxLength="500"
                  placeholder="Ask a question or suggest a time to view the property. Include preferred stay dates for room bookings."
                  required
                />
              </label>
              {!hasRoomBooking && (
                <label>
                  <span>Buy quantity <b>Optional</b></span>
                  <input
                    type="number"
                    min="0.001"
                    max="10000"
                    step="0.001"
                    value={quantity}
                    onChange={event => setQuantity(event.target.value)}
                    placeholder="1"
                  />
                  <small>Leave blank to buy 1 {items[0]?.unit || 'unit'}.</small>
                </label>
              )}
              {!hasRoomBooking && (
                <label>
                  <input
                    type="checkbox"
                    checked={deliveryRequested}
                    onChange={event => setDeliveryRequested(event.target.checked)}
                  />
                  <span>Request delivery <b>Optional</b></span>
                </label>
              )}
              {deliveryRequested && (
                <>
                  <label>
                    <span>Start station / location</span>
                    <input
                      value={startLocation}
                      onChange={event => setStartLocation(event.target.value)}
                      list="checkout-cities"
                      placeholder="Select or type the start city / station"
                      maxLength="120"
                      required
                    />
                  </label>
                  <label>
                    <span>Delivery location</span>
                    <input
                      value={deliveryLocation}
                      onChange={event => setDeliveryLocation(event.target.value)}
                      list="checkout-cities"
                      placeholder="Select or type the delivery city / location"
                      maxLength="120"
                      required
                    />
                  </label>
                  <datalist id="checkout-cities">
                    {ethiopianCities.map(city => <option key={city} value={city} />)}
                  </datalist>
                  <div className="customer-tool-notice" role="status">
                    <strong>{distanceKm === null ? 'Distance unavailable' : `${distanceKm} km estimated`}</strong>
                    <small>{distanceKm === null
                      ? 'Use exact Ethiopian city names for a local straight-line kilometer estimate.'
                      : 'Straight-line estimate. The provider confirms the actual road distance and delivery fee.'}</small>
                  </div>
                </>
              )}
              <label>
                <span>Phone number</span>
                <input
                  type="tel"
                  value={deliveryPhone}
                  onChange={event => setDeliveryPhone(event.target.value)}
                  maxLength="40"
                  required
                />
              </label>
              {items[0]?.category === 'Room Book' ? (
                <>
                  <div className="customer-room-date-grid">
                    <label>
                      <span>Check-in date</span>
                      <input
                        ref={checkInRef}
                        type="date"
                        value={checkInDate}
                        onChange={event => setCheckInDate(event.target.value)}
                        onFocus={event => event.target.showPicker?.()}
                        min={new Date().toISOString().slice(0, 10)}
                        required
                      />
                    </label>
                    <label>
                      <span>Check-out date</span>
                      <input
                        type="date"
                        value={checkOutDate}
                        onChange={event => setCheckOutDate(event.target.value)}
                        onFocus={event => event.target.showPicker?.()}
                        min={checkInDate || new Date().toISOString().slice(0, 10)}
                        required
                      />
                    </label>
                  </div>
                  {!isCartCheckout && !isBidCheckout && (
                    <label>
                      <span>Rooms to book</span>
                      <input
                        type="number"
                        min="1"
                        max={availableRoomsForDates ?? items[0].totalRoomQuantity ?? 1}
                        step="1"
                        value={quantity}
                        onChange={event => setQuantity(event.target.value)}
                        required
                      />
                    </label>
                  )}
                </>
              ) : (
                <>
                <label>
                  <span>Visit appointment date <b>{isVisitRequest ? 'Required' : 'Optional'}</b></span>
                  <input
                    type="date"
                    value={appointmentDate}
                    onChange={event => setAppointmentDate(event.target.value)}
                    onFocus={event => event.target.showPicker?.()}
                    min={new Date().toISOString().slice(0, 10)}
                    required={isVisitRequest}
                  />
                </label>
                  <label>
                    <span>Visit appointment time <b>{isVisitRequest ? 'Required' : 'Optional'}</b></span>
                    <input
                      type="time"
                      value={appointmentTime}
                      onChange={event => setAppointmentTime(event.target.value)}
                      required={isVisitRequest}
                    />
                  </label>
                </>
              )}
              <p>The owner or agent can confirm availability, viewing times, and final terms with you directly.</p>
            </section>
          </div>
          <aside className="customer-checkout-summary">
            <h2>Offer details</h2>
            <div className="customer-checkout-items">
              {items.map(item => {
                const itemQuantity = Number(isCartCheckout || isBidCheckout ? item.quantity : quantity)
                return (
                  <article key={item.listingId ?? item.id ?? item.title}>
                    <div>
                      <strong>{item.title}</strong>
                      {item.providerName && <span>Owner or agent: {item.providerName}</span>}
                      <span>{Number(item.price).toLocaleString()} ETB {item.unit}</span>
                    </div>
                    <strong>{(itemQuantity * Number(item.price) * (item.category === 'Room Book' ? roomNights : 1)).toLocaleString()} ETB</strong>
                  </article>
                )
              })}
            </div>
            <div className="customer-checkout-total">
              <span>{hasRoomBooking ? `Estimated stay total${roomNights ? ` · ${roomNights} night${roomNights === 1 ? '' : 's'}` : ''}` : 'Listed price'}</span>
              <strong>{total.toLocaleString()} ETB</strong>
            </div>
            {hasRoomBooking && !marketplacePaymentsEnabled && (
              <div className="customer-checkout-total">
                <span>Fixed deposit quote</span><strong>{roomDepositAmount.toLocaleString()} ETB</strong>
              </div>
            )}
            <p>{hasRoomBooking
              ? marketplacePaymentsEnabled
                ? 'This is the full estimated room cost for your selected dates. If the owner confirms the booking, pay the full amount online from My inquiries.'
                : 'This is the estimated room cost for your selected dates. No online payment is collected yet.'
              : marketplacePaymentsEnabled
                ? `If the owner or agent confirms your ${primaryAction ? actionNoun : 'request'}, pay the full listed total online from My inquiries.`
                : 'No payment is collected on this website. Confirm price and terms directly with the owner.'}</p>
            {hasRoomBooking && roomListingId && checkInDate && checkOutDate && (
              <p className="customer-tool-notice" role="status">
                {checkingRoomAvailability
                  ? 'Checking room availability…'
                  : availableRoomsForDates === null
                    ? 'Room availability could not be confirmed.'
                    : `${availableRoomsForDates} room${availableRoomsForDates === 1 ? '' : 's'} available for these dates.`}
              </p>
            )}
            <button
              type="submit"
              disabled={submitting
                || (hasRoomBooking && Boolean(roomListingId) && (
                  checkingRoomAvailability
                  || !roomNights
                  || !Number.isFinite(requestedRoomQuantity)
                  || requestedRoomQuantity <= 0
                  || availableRoomsForDates === 0
                  || availableRoomsForDates === null
                  || availableRoomsForDates < requestedRoomQuantity
                ))}
            >
              {submitting
                ? 'Sending request…'
                : primaryAction
                  ? `Send ${actionNoun} request`
                  : 'Send requests'}
            </button>
            <button className="customer-checkout-back" type="button" onClick={() => navigate(isCartCheckout ? '/cart' : isBidCheckout ? '/bid-requests' : `/marketplace?product=${encodeURIComponent(listingId)}`)}>
              Back
            </button>
          </aside>
        </form>
      )}
    </section>
  )
}

export function BidRequestsPage() {
  const { user, isLoading: accountLoading } = useAccount()
  const [searchParams] = useSearchParams()
  const [listings, setListings] = useState([])
  const [bids, setBids] = useState([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [selectedId, setSelectedId] = useState(searchParams.get('listing') || '')
  const [productName, setProductName] = useState('')
  const [category, setCategory] = useState('')
  const [unit, setUnit] = useState('')
  const [openThreadId, setOpenThreadId] = useState(null)
  const [historyFilter, setHistoryFilter] = useState('all')
  const [historyPage, setHistoryPage] = useState(1)

  const loadData = useCallback(async () => {
    if (user?.role !== 'customer') {
      setLoading(false)
      return
    }
    setLoading(true)
    setError('')
    try {
      const [marketplace, bidResult] = await Promise.all([
        readJson(await fetch('/api/marketplace'), 'Could not load available offers.'),
        readJson(await fetch('/api/bid-requests'), 'Could not load your bid requests.'),
      ])
      setListings(marketplace.listings)
      setBids(bidResult.bids)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    if (!accountLoading) loadData()
  }, [accountLoading, loadData])

  useEffect(() => {
    if (accountLoading || user?.role !== 'customer') return
    fetch('/api/account/nav-read', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tab: 'bidRequests' }),
    }).then(async response => {
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not clear bid request updates.')
    }).catch(requestError => setError(requestError.message))
  }, [accountLoading, user?.id, user?.role])

  const refreshBids = useCallback(async () => {
    if (user?.role !== 'customer') return
    try {
      const result = await readJson(await fetch('/api/bid-requests'), 'Could not refresh provider responses.')
      setBids(result.bids)
      setError('')
    } catch (requestError) {
      setError(requestError.message)
    }
  }, [user])

  useEffect(() => {
    if (accountLoading || user?.role !== 'customer') return undefined
    let active = true
    let timer
    const refresh = async () => {
      if (!active) return
      await refreshBids()
      if (active) timer = window.setTimeout(refresh, 15000)
    }
    timer = window.setTimeout(refresh, 15000)
    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [accountLoading, refreshBids, user?.role])

  useEffect(() => {
    const listingId = searchParams.get('listing')
    if (listingId) setSelectedId(listingId)
  }, [searchParams])

  const selectedListing = listings.find(listing => String(listing.id) === selectedId)
  const historyCounts = {
    all: bids.length,
    waiting: bids.filter(bid => bid.status === 'pending').length,
    accepted: bids.filter(bid => bid.status === 'accepted').length,
    past: bids.filter(bid => bid.status === 'declined').length,
  }
  const historyBids = bids.filter(bid => (
    historyFilter === 'all'
    || (historyFilter === 'waiting' && bid.status === 'pending')
    || (historyFilter === 'accepted' && bid.status === 'accepted')
    || (historyFilter === 'past' && bid.status === 'declined')
  ))
  const historyPageSize = 8
  const historyPageCount = Math.max(1, Math.ceil(historyBids.length / historyPageSize))
  const visibleHistoryBids = historyBids.slice(
    (historyPage - 1) * historyPageSize,
    historyPage * historyPageSize,
  )

  useEffect(() => {
    setHistoryPage(current => Math.min(current, historyPageCount))
  }, [historyPageCount])

  useEffect(() => {
    if (!selectedListing) return
    setProductName(selectedListing.title)
    setCategory(selectedListing.category)
    setUnit(selectedListing.unit)
  }, [selectedListing])

  async function submitBid(event) {
    event.preventDefault()
    const formElement = event.currentTarget
    setError('')
    setNotice('')
    setBusy(true)
    const form = Object.fromEntries(new FormData(formElement))
    try {
      const result = await readJson(await fetch('/api/bid-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, listingId: selectedId || null }),
      }), 'Could not send your bid request.')
      formElement.reset()
      setSelectedId('')
      setProductName('')
      setCategory('')
      setUnit('')
      setNotice(`Your request was sent to ${result.providerCount} approved provider${result.providerCount === 1 ? '' : 's'}.`)
      await loadData()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="customer-tool-page">
      <header className="customer-tool-heading">
        <span className="marketplace-eyebrow">YOUR ACCOUNT</span>
        <h1>My bid requests</h1>
        <p>Request any product from approved providers without unlocking an offer. Responses refresh automatically while this page is open.</p>
      </header>
      {accountLoading || loading ? (
        <div className="customer-tool-notice" role="status">Loading your bid requests…</div>
      ) : !user ? (
        <SignInPrompt title="Sign in to request a bid" text="Your bid requests are saved to your customer account." />
      ) : user.role !== 'customer' ? (
        <SignInPrompt title="Customer account required" text="Bid requests are available to customers." />
      ) : (
        <>
          {error && <p className="customer-tool-notice customer-tool-error" role="alert">{error}</p>}
          {notice && <p className="customer-tool-notice customer-tool-success" role="status">{notice}</p>}
          <form className="customer-bid-form" onSubmit={submitBid}>
            <h2>Send a standard bid request</h2>
            <label>
              <span>Existing product reference (optional)</span>
              <select value={selectedId} onChange={event => setSelectedId(event.target.value)}>
                <option value="">No listing reference</option>
                {listings.map(listing => (
                  <option value={listing.id} key={listing.id}>{listing.title} · {listing.providerName}</option>
                ))}
              </select>
            </label>
            {selectedListing && (
              <p className="customer-bid-asking-price">
                Reference listing price: {Number(selectedListing.price).toLocaleString()} ETB / {selectedListing.unit}
              </p>
            )}
            <label>
              <span>Product name</span>
              <input
                name="productName"
                value={productName}
                onChange={event => setProductName(event.target.value)}
                maxLength="120"
                required
              />
            </label>
            <div className="customer-bid-fields">
              <label>
                <span>Category</span>
                <select name="category" value={category} onChange={event => setCategory(event.target.value)} required>
                  <option value="">Choose a category</option>
                  {bidRequestCategories.map(value => (
                    <option value={value} key={value}>{getMarketplaceCategoryLabel(value)}</option>
                  ))}
                </select>
              </label>
              <label>
                <span>Unit (e.g. kg, sack, bundle)</span>
                <input
                  name="unit"
                  value={unit}
                  onChange={event => setUnit(event.target.value)}
                  maxLength="40"
                  required
                />
              </label>
            </div>
            <div className="customer-bid-fields">
              <label>
                <span>Quantity ({unit || 'unit'})</span>
                <input name="quantity" type="number" min="0.001" max="10000" step="0.001" defaultValue="1" required />
              </label>
              <label>
                <span>Your bid (ETB per {unit || 'unit'})</span>
                <input name="offeredPrice" type="number" min="0.01" max="1000000000" step="0.01" required />
              </label>
            </div>
            <label>
              <span>Message to providers (optional)</span>
              <textarea name="message" rows="3" maxLength="1000" />
            </label>
            <p className="customer-bid-asking-price">
              This request goes to every approved provider, regardless of category. Unlocking is not required.
            </p>
            <button type="submit" disabled={busy}>
              {busy ? 'Sending…' : 'Send to all approved providers'}
            </button>
          </form>

          <div className="customer-tool-list-heading"><h2>Request history</h2></div>
          <div className="customer-bid-history-tabs" role="tablist" aria-label="Bid request history">
            {[
              ['all', 'Sent requests'],
              ['waiting', 'Waiting'],
              ['accepted', 'Accepted'],
              ['past', 'Past'],
            ].map(([value, label]) => (
              <button
                type="button"
                role="tab"
                aria-selected={historyFilter === value}
                key={value}
                onClick={() => {
                  setHistoryFilter(value)
                  setHistoryPage(1)
                }}
              >
                {label} <span>{historyCounts[value]}</span>
              </button>
            ))}
          </div>
          {historyBids.length === 0 ? (
            <div className="customer-tool-empty compact">
              <p>{bids.length === 0 ? 'You have not sent a bid request yet.' : `No ${historyFilter} bid requests to show.`}</p>
            </div>
          ) : (
            <div className="customer-tool-record-list">
              {visibleHistoryBids.map(bid => (
                <article className="customer-tool-record" key={bid.id}>
                  <div>
                    <span className={`customer-request-status status-${bid.status}`}>
                      {bid.status === 'accepted' ? `Confirmed by ${bid.providerName}` : bid.status}
                    </span>
                    <h3>{bid.listingTitle}</h3>
                    <p>Sent to {bid.providerName} · {bid.quantity} {bid.unit} · Your bid {Number(bid.offeredPrice).toLocaleString()} ETB / {bid.unit}</p>
                    {bid.createdAt && <small>Sent {new Date(bid.createdAt).toLocaleString()}</small>}
                    {bid.askingPrice != null && (
                      <p>
                        Reference listing: {bid.referenceProductName} · {Number(bid.askingPrice).toLocaleString()} ETB / {bid.referenceUnit}
                      </p>
                    )}
                    {bid.message && <small>{bid.message}</small>}
                  </div>
                  {bid.status === 'accepted' && !bid.purchaseRequestId ? (
                    <Link className="customer-bid-order-link" to={`/checkout?bid=${bid.id}`}>Review offer &amp; send purchase request</Link>
                  ) : bid.purchaseRequestId ? (
                    <Link to="/truck">Purchase request sent · Track it ↗</Link>
                  ) : (
                    <span className="customer-bid-waiting">
                      {bid.status === 'declined' ? 'Provider declined this bid.' : 'Waiting for this provider to respond.'}
                    </span>
                  )}
                  <button
                    className="customer-bid-order-link"
                    type="button"
                    onClick={() => setOpenThreadId(current => current === bid.id ? null : bid.id)}
                  >
                    {openThreadId === bid.id ? 'Hide conversation' : 'Open conversation'}
                  </button>
                  {openThreadId === bid.id && (
                    <BidRequestThread endpoint={`/api/bid-requests/${bid.id}/messages`} />
                  )}
                </article>
              ))}
            </div>
          )}
          {historyPageCount > 1 && (
            <nav className="customer-bid-history-pagination" aria-label="Bid request history pagination">
              <button type="button" disabled={historyPage === 1} onClick={() => setHistoryPage(page => page - 1)}>
                ← Previous
              </button>
              <span>Page {historyPage} of {historyPageCount} · {historyBids.length} requests</span>
              <button type="button" disabled={historyPage === historyPageCount} onClick={() => setHistoryPage(page => page + 1)}>
                Next →
              </button>
            </nav>
          )}
        </>
      )}
    </section>
  )
}

const assistantCategoryAliases = {
  'Home Buy': ['buy', 'sale', 'purchase', 'house', 'home', 'apartment'],
  'Home Rent': ['rent', 'rental', 'lease', 'house', 'home', 'apartment'],
  'Room Book': ['room', 'stay', 'bedroom', 'booking', 'book'],
}

function formatAssistantListing(listing) {
  const details = listing.description ? `; details: ${listing.description.slice(0, 180)}` : ''
  return `• ${listing.title} — ${getMarketplaceCategoryLabel(listing.category)}; ${Number(listing.price).toLocaleString()} ETB per ${listing.unit}; provider: ${listing.providerName || 'Approved provider'}${details}`
}

function answerAssistant(question, listings, settings) {
  const query = question.trim().normalize('NFC').toLowerCase()
  const isAmharic = /[\u1200-\u137f]/.test(query)
    || /\b(selam|dehna|endemin|amharic|amhara)\b/.test(query)
  if (!query) {
    return isAmharic
      ? 'ስለ ምርቶች፣ ዋጋዎች፣ የአቅራቢ ምዝገባ ወይም ድረ-ገጹን አጠቃቀም ይጠይቁኝ።'
      : 'Ask me about products, prices, provider applications, or how to use the website.'
  }

  const stopWords = new Set(['the', 'and', 'for', 'what', 'where', 'when', 'how', 'much', 'does', 'can', 'you', 'are', 'is', 'do', 'i', 'on', 'in', 'a', 'an', 'of', 'to', 'my', 'your', 'please', 'all', 'every', 'each', 'current', 'show', 'list', 'price', 'prices', 'cost', 'available', 'listing', 'listings', 'offer', 'offers', 'product', 'products', 'item', 'items', 'quantity', 'unit', 'units', 'stock', 'info', 'details', 'tell', 'me', 'እና', 'ነው', 'ነው?', 'ስለ', 'እባክህ', 'እባክዎ'])
  const searchTerms = (query.match(/[a-z0-9]+|[\u1200-\u137f]+/g) || [])
    .filter(term => term.length > 2 && !stopWords.has(term))
  const has = pattern => pattern.test(query)
  const asksCurrentOffer = has(/price|cost|how much|available|listing|offer|product|item|quantity|unit|stock|buy|order|ዋጋ|ስንት|አቅርቦት|ግዢ|ግዥ|ምርት|መጠን/)
  const mentionsListingCategory = Object.values(assistantCategoryAliases).flat().some(alias => query.includes(alias))
  const asksAllOffers = has(/\b(all|every|each)\b.{0,30}\b(products?|offers?|listings?|items?)\b|\b(products?|offers?|listings?|items?)\b.{0,30}\b(all|every|each)\b|ሁሉም|ሁሉን|ያሉትን ሁሉ/)
    || (searchTerms.length === 0 && has(/\b(products?|offers?|listings?|items?)\b|ምርቶች|አቅርቦቶች/))
  const isEthiopianFoodQuestion = has(/injera|enjera|እንጀራ|ethiopia.?food|ethiopian food|ethiopian cuisine|ethiopian cooking|ethiopian.*(equipment|kitchen)|kitchen equipment|cooking equipment|cooking tools|doro wot|doro wet|shiro|misir wot|misir wet|tibs|kitfo|genfo|gomen|atkilt|mitad|ምጣድ|ሽሮ|ዶሮ ወጥ|ምግብ|የማብሰያ ዕቃ|የማብሰያ እቃ/)
  const scoredListings = listings
    .map(listing => {
      const listingText = [listing.title, getMarketplaceCategoryLabel(listing.category), listing.category, listing.description, listing.providerName]
        .join(' ')
        .toLowerCase()
      const categoryAliases = assistantCategoryAliases[listing.category] || []
      const wordMatches = searchTerms.filter(term => listingText.includes(term)).length
      const categoryMatches = categoryAliases.some(alias => query.includes(alias))
      return { listing, score: wordMatches + (categoryMatches ? 2 : 0) }
    })
    .filter(match => match.score > 0)
    .sort((first, second) => second.score - first.score)
    .map(match => match.listing)
  const matchingListings = asksAllOffers ? listings : scoredListings
  const asksGeneralPrice = has(/price|prices|cost|how much|ዋጋ|ስንት|ዋጋው/)
    && searchTerms.length === 0
  const offersToDescribe = (asksGeneralPrice || asksAllOffers) && !matchingListings.length ? listings : matchingListings
  if ((offersToDescribe.length || asksAllOffers || asksGeneralPrice) && (!isEthiopianFoodQuestion || asksCurrentOffer || mentionsListingCategory)) {
    if (!offersToDescribe.length) {
      return isAmharic
        ? 'በአሁኑ ጊዜ የተዘረዘሩ አቅርቦቶች የሉም።'
        : 'There are no currently listed offers.'
    }
    const offers = offersToDescribe.map(formatAssistantListing).join('\n')
    return isAmharic
      ? `በአሁኑ የገበያ ዝርዝር ${offersToDescribe.length} ተዛማጅ አቅርቦት${offersToDescribe.length === 1 ? '' : 'ዎች'}፦\n${offers}\n\nዋጋው ለእያንዳንዱ የሚለካበት ክፍል ነው፤ ትክክለኛ የክምችት መጠን በዝርዝሩ ውስጥ አልተገለጸም።`
      : `Here are all ${offersToDescribe.length} matching current offer${offersToDescribe.length === 1 ? '' : 's'}:\n${offers}\n\nPrices are per listed unit. Exact in-stock quantities are not included in the listing data.`
  }

  if (asksCurrentOffer && searchTerms.length > 0 && !scoredListings.length) {
    return isAmharic
      ? 'ያ ምርት በአሁኑ የገበያ ዝርዝር ውስጥ አልተገኘም።'
      : 'I could not find a matching product in the current marketplace listings.'
  }

  if (!asksCurrentOffer && isEthiopianFoodQuestion) {
    if (has(/mitad|ምጣድ|equipment|tools|utensil|ዕቃ|እቃ/)) {
      return `የእንጀራ ማብሰያ እና የኢትዮጵያ ወጥ ቤት ዕቃዎች፦
• ምጣድ (mitad): እንጀራን ለመጋገር የሚያገለግል ጠፍጣፋ የማብሰያ ላይኛ ክፍል ነው። የኤሌክትሪክ እና ባህላዊ ዓይነቶች አሉ።
• የመፍላቻ ዕቃ እና ጎድጓዳ ሳህን: የእንጀራ ሊጥን ለመቀላቀልና ለማስፈላት። ዕቃው ንጹህ እና ለምግብ ደህንነት ተስማሚ መሆን አለበት።
• ድስት: ወጥ፣ ምስር እና ሽሮ ለማብሰል።
• መፍጫ (mukecha): ቅመምን ወይም እህልን ለመፍጨት የሚጠቅም ባህላዊ መሣሪያ ነው።
• መሶብ (mesob): እንጀራንና ምግብን ለማቅረብ የሚያገለግል ባህላዊ ቅርጫት ነው።
የሚመረጠው ዕቃ እንደ ምግቡ፣ የማብሰያ ኃይል ምንጭና የሚዘጋጀው መጠን ይለያያል።

Ethiopian cooking equipment:
• Mitad: a flat griddle used to cook injera; electric and traditional types are available.
• A clean fermentation container and mixing bowl for preparing injera batter.
• Pots for wot (stews), lentils, and shiro.
• Mukecha: a traditional mortar and pestle for grinding spices or grains.
• Mesob: a woven serving basket for injera and meals, not a cooking appliance.
Choose equipment based on the recipe, heat source, batch size, and food-safe materials.`
    }

    if (has(/doro wot|doro wet|shiro|misir wot|misir wet|tibs|kitfo|genfo|gomen|atkilt/)) {
      return `የኢትዮጵያ ምግብ ምሳሌዎች፦ ዶሮ ወጥ (doro wot) በቅመም የሚዘጋጅ የዶሮ ወጥ ነው፤ ሽሮ (shiro) ከተፈጨ ጥራጥሬ የሚዘጋጅ ወጥ ነው፤ ምስር ወጥ (misir wot) በቅመም የሚበስል የምስር ወጥ ነው፤ ጥብስ (tibs) የተጠበሰ ስጋ ነው፤ ክትፎ (kitfo) በተለምዶ በቅመም የሚዘጋጅ የተከተፈ ስጋ ምግብ ነው። እንጀራ ብዙ ጊዜ ከእነዚህ ወጦች ጋር ይቀርባል።

Common Ethiopian dishes include doro wot (spiced chicken stew), shiro (a stew made from ground legumes), misir wot (spiced lentils), tibs (sauteed or grilled meat), and kitfo (seasoned minced beef, traditionally served raw, lightly warmed, or cooked according to preference and food-safety practice). Injera is commonly served with these dishes. Recipes and preparation vary by region and household.`
    }

    return `እንጀራ (injera) በኢትዮጵያ በብዛት የሚበላ ለስላሳ፣ ቀዳዳ ያለው እና በመፍላት የሚዘጋጅ ጠፍጣፋ ዳቦ ነው። ብዙ ጊዜ ከጤፍ ዱቄትና ውሃ ይዘጋጃል፤ አንዳንድ አዘገጃጀቶች ሌሎች እህሎችንም ይቀላቅላሉ። ሊጡ ከተፈላ በኋላ በምጣድ (mitad) ላይ ይጋገራል። እንጀራ እንደ ሳህንና ማንኪያ በመጠቀም ከወጥ፣ ሽሮ፣ ምስር እና አትክልት ጋር ይቀርባል።

Injera is a soft, spongy, fermented Ethiopian flatbread, commonly made from teff flour and water. Some recipes blend teff with other grains. After fermentation, the batter is poured onto a hot mitad (flat griddle). Injera is served with wot (stews), shiro, lentils, and vegetables, and is used to scoop up the dishes. Preparation and ingredients vary by region and household.`
  }

  if (has(/offers|listings|available|አቅርቦት|ምርቶች|ምን.*(አሉ|ይገኛሉ|ይገኛል)/)) {
    if (!listings.length) {
      return isAmharic
        ? 'በአሁኑ ጊዜ የሚታዩ የአቅራቢ አቅርቦቶች የሉም። አዳዲስ አቅርቦቶች ሲጨመሩ የገበያ ገጹን ይመልከቱ።'
        : 'There are no provider offers available right now. Check the Marketplace again when new offers are added.'
    }
    const offers = listings.map(formatAssistantListing).join('\n')
    return isAmharic
      ? `በአሁኑ ጊዜ ${listings.length} አቅርቦቶች አሉ፦\n${offers}\n\nዋጋው ለእያንዳንዱ የሚለካበት ክፍል ነው፤ ትክክለኛ የክምችት መጠን በዝርዝሩ ውስጥ አልተገለጸም።`
      : `There ${listings.length === 1 ? 'is' : 'are'} ${listings.length} current offer${listings.length === 1 ? '' : 's'}:\n${offers}\n\nPrices are per listed unit. Exact in-stock quantities are not included in the listing data.`
  }
  if (has(/\b(hi|hello)\b.*\b(amharic|amhara)\b|\b(amharic|amhara)\b.*\b(hi|hello)\b/)) {
    return 'በአማርኛ “ሰላም” (Selam) ማለት Hello ወይም Hi ነው። “ሰላም ነው?” (Selam new?) ማለት “Hello, how are you?” ለማለት ይቀርባል።'
  }
  if (has(/\b(selam|dehna|endemin)\b|^(hi|hello|hey)\b|ሰላም|እንዴት ነው/)) {
    return isAmharic
      ? `ሰላም! (Selam!) እኔ የ${settings.brandName} ድረ-ገጽ ረዳት ነኝ። ስለ አሁኑ አቅርቦቶች፣ ግዢ፣ ክፍያ እና መለያ አጠቃቀም በአማርኛ ይጠይቁኝ።`
      : `Hello! I’m the ${settings.brandName} website assistant. Ask me about current offers, ordering, payment, or your account.`
  }
  if (has(/what is|describe|about|digitalasbeza|digital asbeza|asbeza.*(website|platform|mean|what)|ምንድን|ምንድነው|አስበዛ.*(ምን|ድረ|መድረክ)|ስለ.*(ድረ|ድረ-ገጽ|አስበዛ)/)) {
    return isAmharic
      ? `${settings.brandName} (ዲጂታል አስበዛ) በኢትዮጵያ ውስጥ ገዢዎችንና የምግብ አቅራቢዎችን የሚያገናኝ የመስመር ላይ የገበያ መድረክ ነው። የሚታዩት አቅርቦቶች እንደ ስጋ፣ ጤፍ፣ ሽንኩርት፣ ድንችና ቲማቲም ያሉ ምርቶችን ያካትታሉ፤ ምርቶችን በምድብና በአቅራቢ ማሰስ፣ ዋጋዎችን ማየት፣ ወደ ጋሪ ወይም ተወዳጆች ማስቀመጥ፣ የግዢ ጥያቄ ወይም የዋጋ ጨረታ መላክ ይችላሉ። አቅራቢዎችም ለመመዝገብ ማመልከትና ከተፈቀደላቸው በኋላ አቅርቦቶችን ማቅረብ ይችላሉ። የሚታዩት ዋጋዎችና ምርቶች በዚህ ድረ-ገጽ ላይ ባሉ አሁናዊ ዝርዝሮች ብቻ የተወሰኑ ናቸው፤ ይህ መረጃ የኢትዮጵያን ሁሉንም ገበያዎች በቀጥታ አይወክልም።`
      : `${settings.brandName} is a property website for homes for sale, homes for rent, and room bookings. Browse property listings, save favorites, and send inquiries to owners or agents.`
  }
  if (has(/price|cost|how much|ዋጋ|ስንት|ዋጋው/) && !has(/fee|payment|pay|charge|ክፍያ|መክፈል|ክፈል|ገንዘብ/)) {
    return isAmharic
      ? (listings.length
        ? `በአሁኑ ጊዜ ${listings.length} አቅርቦት${listings.length === 1 ? '' : 'ዎች'} ይገኛሉ። ዋጋው እንደ ምርቱና አቅራቢው ይለያያል፤ ትክክለኛውን የአሁኑ ዋጋ በገበያ ውስጥ ያለውን የምርት ዝርዝር ይመልከቱ።`
        : 'አሁን የአቅራቢ አቅርቦቶች አልተገኙም። በኋላ የገበያ ገጹን እንደገና ይመልከቱ።')
      : (listings.length
        ? `There ${listings.length === 1 ? 'is' : 'are'} ${listings.length} available offer${listings.length === 1 ? '' : 's'}. Prices vary by product and provider; check each current listing in the Marketplace.`
        : 'There are no provider offers available right now. Please check the Marketplace again later.')
  }
  if (has(/sell|provider|agent|provide|ሻጭ|አቅራቢ|መሸጥ|ንግድ/)) {
    return isAmharic
      ? `አቅራቢ ለመሆን ወደ “Sell on ${settings.brandName}” ገጽ ይሂዱ፣ የሚያቀርቡትን የምርት ምድብ ይምረጡ እና የሚያስፈልጉ የፈቃድ ዝርዝሮችንና ሰነዶችን ያስገቡ። አስተዳደሩ ካጸደቀ በኋላ አቅርቦቶችን ማተም ይችላሉ።`
      : `To list a property on ${settings.brandName}, open “List a property,” choose your property categories, and submit the required owner or agent details and documents. The administration team reviews applications before listings are enabled.`
  }
  if (has(/cart|basket|ጋሪ|ቅርጫት/)) {
    return isAmharic
      ? 'በምርት አቅርቦት ላይ ያለውን የጋሪ ምልክት በመጫን ምርቱን ወደ ጋሪ ያስገቡ። ጋሪው ከደንበኛ መለያዎ ጋር ይቀመጣል፤ ወደ ጋሪ ማስገባት ክፍያ አያስከፍልም።'
      : 'Use the cart button on an offer to save an item. Your cart is tied to your customer account; adding an item does not charge you.'
  }
  if (has(/favorite|favourite|saved|ተወዳጅ|የምወደው/)) {
    return isAmharic
      ? 'በአቅርቦት ላይ ያለውን የልብ ምልክት በመጫን ወደ ተወዳጆች ያስቀምጡት። የተቀመጡ አቅርቦቶችን በ“Favorite” ገጽ ማየት ይችላሉ፤ ለማስቀመጥ መለያ መግባት ያስፈልጋል።'
      : 'Select the heart on an offer to save it to Favorites. You can view saved offers on the Favorites page; you need to sign in to save them.'
  }
  if (has(/bid|bidding|ጨረታ|ዋጋ ማቅረብ/)) {
    return isAmharic
      ? 'የጨረታ ጥያቄ ለመላክ መጀመሪያ የአቅርቦቱን ዝርዝር ይክፈቱና ዝርዝሩን ይክፈቱ። ከዚያ “Make a bid” ይምረጡ፣ መጠንና የሚያቀርቡትን ዋጋ ያስገቡ። የአቅራቢውን ምላሽ በ“My bid requests” ይከታተሉ።'
      : 'To send a bid, open an offer and unlock its details first. Then choose “Make a bid,” enter your quantity and price, and follow the provider’s response under “My bid requests.”'
  }
  if (has(/buy|order|purchase|truck|delivery|ግዢ|ግዥ|ግዛ|መግዛት|ልገዛ|ይገዙ|ትዕዛዝ|ማድረስ|መላኪያ/)) {
    return isAmharic
      ? 'የግዢ ጥያቄ ለመላክ የምርቱን ዝርዝር ይክፈቱና “Buy” ይጫኑ። የጥያቄዎን ሁኔታ በ“Truck” ገጽ ይከታተሉ። ጥያቄ መላክ በራሱ ክፍያ አያስከፍልም፤ የመጨረሻ ዋጋንና የማድረሻ ዝርዝሮችን ከአቅራቢው ያረጋግጡ።'
      : 'Open an offer and select “Buy” to send a purchase request. Track its status on the Truck page. Sending a request does not collect payment; confirm final price and delivery details with the provider.'
  }
  if (has(/category|categories|tef|meat|yene|onion|shinkurt|potato|dinich|tomato|timatim|ምድብ|ምድቦች|ጤፍ|ስጋ|በሬ|ሽንኩርት|ድንች|ቲማቲም/)) {
    return isAmharic
      ? 'በገበያው የሚገኙ ምድቦች ስጋ፣ ጤፍ፣ ሽንኩርት፣ ድንች እና ቲማቲም ናቸው። የአሁኑን የምርት ዝርዝር ለማየት ወደ ገበያ ገጽ ይሂዱ።'
      : 'Marketplace categories include meat, teff, onions, potatoes, and tomatoes. Open the Marketplace to see which products are currently listed.'
  }
  if (has(/fee|payment|pay|charge|ክፍያ|መክፈል|ክፈል|ገንዘብ/)) {
    return isAmharic
      ? 'ወደ ጋሪ ማስገባትና የግዢ ጥያቄ መላክ ክፍያ አያስከፍልም። የአቅርቦት ዝርዝር መክፈቻ በአሁኑ ስርዓት ማሳያ ብቻ ነው፤ እውነተኛ ክፍያ አይፈጸምም። ክፍያ ከመፈጸምዎ በፊት ዋጋና ክፍያ መንገድ ከአቅራቢው ያረጋግጡ።'
      : 'Adding items to the cart and sending purchase requests do not collect payment. Offer-detail unlock is currently a demo confirmation only; no real payment is processed. Confirm price and payment arrangements with the provider before paying.'
  }
  if (has(/sign.?up|register|account|login|sign.?in|መመዝገብ|መለያ|መግባት|አካውንት/)) {
    return isAmharic
      ? 'የደንበኛ ወይም የአቅራቢ መለያ ለመፍጠር “Join / Sign in” ይምረጡና የምዝገባ መመሪያውን ይከተሉ። የአቅራቢ መለያ ከመፍቀዱ በፊት በአስተዳደሩ መጽደቅ ያስፈልገዋል።'
      : 'Choose “Join / Sign in” and follow the steps to create a customer or provider account. Provider accounts must be approved by the administration team before listings can be published.'
  }
  if (has(/service|services|slaughter|custom request|አገልግሎት|ማረድ|ማዘጋጀት|ልዩ ጥያቄ/)) {
    return isAmharic
      ? 'የድረ-ገጹ መረጃ የጋራ ግዢና እኩል ድርሻ፣ ልዩ የምርት ጥያቄ፣ የማቀነባበር እና የማድረስ አገልግሎቶችን ይገልጻል። የአሁኑን ተገኝነት፣ ዋጋና ዝርዝር ለማረጋገጥ በ“Message” ገጽ ያነጋግሩን።'
      : 'The website describes shared purchasing with equal portions, custom product requests, processing, and delivery services. Contact the team through the Message page to confirm current availability, prices, and details.'
  }
  if (has(/address|location|where.*(located|office)|አድራሻ|የት.*(ነው|ይገኛል)|ቦታ/)) {
    return isAmharic
      ? `የ${settings.brandName} አድራሻ፦ ${settings.address || 'አድራሻ አልተገለጸም'}።`
      : `${settings.brandName} address: ${settings.address || 'No address is listed.'}`
  }
  if (has(/contact|help|support|phone|email|እርዳታ|አግኙን|ስልክ|ኢሜይል/)) {
    return isAmharic
      ? `እርዳታ ለማግኘት የ“Message” ገጽን ይጠቀሙ${settings.phone ? ` ወይም በ${settings.phone} ይደውሉ` : ''}${settings.footerEmail ? `፤ ኢሜይል ${settings.footerEmail} ነው` : ''}።`
      : `You can contact ${settings.brandName} through the Message page${settings.phone ? ` or by phone at ${settings.phone}` : ''}${settings.footerEmail ? ` or email ${settings.footerEmail}` : ''}.`
  }
  return isAmharic
    ? `ስለ ${settings.brandName}፣ አሁን ያሉ አቅርቦቶች፣ የኢትዮጵያ ምግቦች እና የማብሰያ ዕቃዎች መረጃ መስጠት እችላለሁ። ለምሳሌ “እንጀራ ምንድነው?”, “ምጣድ ምንድነው?” ወይም “የጤፍ ዋጋ ስንት ነው?” ብለው ይጠይቁ። የአሁኑ የገበያ ዋጋ በድረ-ገጹ ላይ ባሉ አቅርቦቶች ብቻ ይወሰናል።`
    : `I can help with ${settings.brandName}, homes for sale, homes for rent, room bookings, and listing a property.`
}

function asksMarketplaceListingDetails(question) {
  const query = question.normalize('NFC').toLowerCase()
  return /price|prices|cost|how much|available|listing|offer|product|item|quantity|unit|stock|all .*products?|all .*offers?|all .*listings?|ዋጋ|ስንት|አቅርቦት|ምርት|መጠን|ክምችት/.test(query)
    || Object.values(assistantCategoryAliases).flat().some(alias => query.includes(alias))
}

export function AssistantPage() {
  const settings = useSiteSettings()
  const { user } = useAccount()
  const welcomeText = `ሰላም${user?.fullName ? `፣ ${user.fullName}` : ''}! 👋 (Selam!) እኔ የ${settings.brandName} ድረ-ገጽ ረዳት ነኝ። ስለ አሁኑ የገበያ አቅርቦቶችና ድረ-ገጹን አጠቃቀም በአማርኛ ወይም English ይጠይቁኝ።`
  const messagesEndRef = useRef(null)
  const [listings, setListings] = useState([])
  const [messages, setMessages] = useState([{
    role: 'assistant',
    text: welcomeText,
  }])
  const [question, setQuestion] = useState('')
  const [loading, setLoading] = useState(true)
  const [chatBusy, setChatBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    fetch('/api/marketplace')
      .then(async response => {
        const result = await readJson(response, 'Could not load current offers.')
        if (active) setListings(result.listings)
      })
      .catch(requestError => {
        if (active) setError(requestError.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [])

  useEffect(() => {
    setMessages(current => current.map((message, index) => index === 0 && message.role === 'assistant'
      ? { ...message, text: welcomeText }
      : message))
  }, [welcomeText])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages, loading])

  async function sendMessage(event) {
    event.preventDefault()
    const text = question.trim()
    if (!text || chatBusy) return
    const history = messages.slice(1).slice(-8).map(message => ({ role: message.role, text: message.text }))
    setError('')
    setChatBusy(true)
    setQuestion('')
    setMessages(current => [...current, { role: 'user', text }])
    try {
      if (!loading && asksMarketplaceListingDetails(text)) {
        setMessages(current => [...current, { role: 'assistant', text: answerAssistant(text, listings, settings) }])
        return
      }
      const response = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: text, history }),
      })
      const result = await readJson(response, 'Could not get an assistant answer.')
      setMessages(current => [...current, {
        role: 'assistant',
        text: result.answer,
        sources: Array.isArray(result.sources) ? result.sources : [],
      }])
    } catch (requestError) {
      setError(`${requestError.message} Using built-in guidance where available.`)
      setMessages(current => [...current, { role: 'assistant', text: answerAssistant(text, listings, settings) }])
    } finally {
      setChatBusy(false)
    }
  }

  return (
    <section className="customer-tool-page customer-assistant-page">
      <header className="customer-tool-heading">
        <span className="marketplace-eyebrow">HELP CENTER · የእገዛ ማዕከል</span>
        <h1>{settings.brandName} Assistant / ረዳት</h1>
        <p>በአማርኛ ወይም English ስለ የድረ-ገጹ መረጃ፣ አሁን ያሉ አቅርቦቶች፣ ዋጋዎች ወይም የገዢ/አቅራቢ አጠቃቀም ይጠይቁ። Ask in Amharic or English about website information, current offers, prices, or customer/provider features.</p>
      </header>
      {error && <p className="customer-tool-notice customer-tool-error" role="alert">{error} የአሁኑ የአቅርቦት መልሶች ያልተሟሉ ሊሆኑ ይችላሉ።</p>}
      <section className="assistant-chat" aria-label="Assistant conversation / የረዳት ውይይት">
        <div className="assistant-chat-messages" aria-live="polite">
          {messages.map((message, index) => (
            <article className={`assistant-message ${message.role}`} key={`${message.role}-${index}`}>
              <strong>{message.role === 'assistant' ? `${settings.brandName} Assistant / ረዳት` : (user?.fullName || 'You / እርስዎ')}</strong>
              <p lang={/[\u1200-\u137f]/.test(message.text) ? 'am' : 'en'}>{message.text}</p>
              {message.sources?.length > 0 && (
                <ul className="assistant-sources" aria-label="Answer sources">
                  {message.sources.map(source => (
                    <li key={source.url}>
                      <a href={source.url} target="_blank" rel="noreferrer">{source.title}</a>
                    </li>
                  ))}
                </ul>
              )}
            </article>
          ))}
          {loading && <p className="assistant-loading" role="status">የአሁኑን አቅርቦቶች በመፈተሽ ላይ… Checking current offers…</p>}
          {chatBusy && <p className="assistant-loading" role="status">መልስ በማዘጋጀት ላይ… Generating an answer…</p>}
          <div ref={messagesEndRef} aria-hidden="true" />
        </div>
        <form className="assistant-chat-form" onSubmit={sendMessage}>
          <label className="visually-hidden" htmlFor="assistant-question">Your question / ጥያቄዎ</label>
          <input
            id="assistant-question"
            value={question}
            lang={/[\u1200-\u137f]/.test(question) ? 'am' : 'en'}
            spellCheck
            onChange={event => setQuestion(event.target.value)}
            placeholder="በአማርኛ ወይም English ይጠይቁ…"
            maxLength="500"
          />
          <button type="submit" disabled={!question.trim() || chatBusy}>ላክ / Send</button>
        </form>
        <small className="assistant-data-note">የድረ-ገጽ እውቀት ሁነታ አሁን ያለውን የድረ-ገጹን መረጃ ይጠቀማል፤ ለውጫዊ AI ጥያቄ አይልክም። የአቅራቢ API ሁነታ ሲመረጥ ጥያቄዎ፣ የቅርብ ውይይትዎ እና የድረ-ገጹ ህዝባዊ ዝርዝሮች ለተመረጠው አቅራቢ ይላካሉ። ሚስጥራዊ የግል መረጃ አያስገቡ። የአቅራቢ API አጠቃቀም ክፍያ ሊያስከትል ይችላል። Website knowledge mode uses current site information without an external AI request. In provider API mode, your question, recent chat, and public website listings are sent to the selected provider. Do not enter sensitive personal information. Provider API usage may incur charges.</small>
      </section>
    </section>
  )
}

export function SellOnPage() {
  const { user, isLoading } = useAccount()
  const settings = useSiteSettings()
  const applicationPath = user?.role === 'customer'
    ? '/register?role=provider&upgrade=true'
    : user?.role === 'provider'
      ? '/provider/dashboard'
      : '/register?role=provider'

  return (
    <section className="customer-tool-page sell-on-page">
      <header className="customer-tool-heading">
        <span className="marketplace-eyebrow">PROVIDER AND AGENT APPLICATION</span>
        <h1>List a property with {settings.brandName}</h1>
        <p>Reach buyers, renters, and guests looking for verified property listings.</p>
      </header>
      <div className="sell-on-panel">
        <div className="sell-on-icon" aria-hidden="true">🏪</div>
        <div>
          <h2>Request an owner or agent account</h2>
          <p>
            Complete the property application with your name, listing categories, and available
            owner or agent details. Our administration team reviews your request before you can
            publish listings.
          </p>
          <ul>
            <li>Choose the property categories you can list.</li>
            <li>Submit license details and supporting documents.</li>
            <li>After approval, publish listings and respond to property inquiries.</li>
          </ul>
          <Link className="sell-on-apply-button" to={applicationPath}>
            {isLoading ? 'Loading account…' : user?.role === 'provider' ? 'Open provider portal' : 'Start provider application'}
            <span aria-hidden="true">→</span>
          </Link>
        </div>
      </div>
    </section>
  )
}
