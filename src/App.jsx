import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import RootPortal from './pages/root/RootPortal'
import { AccountProfilePage, LoginPage, OnboardingPage, ProviderDashboardPage, RegisterPage, StartPage } from './pages/AccountFlow'
import MarketplacePage, { FavoritesPage, ProviderProfilePage, PurchaseRequestsPage } from './pages/MarketplacePage'
import PaymentCreditsPage from './pages/PaymentCreditsPage'
import { AssistantPage, BidRequestsPage, CartPage, CheckoutPage, SellOnPage } from './pages/CustomerToolsPage'
import { AccountProvider, useAccount } from './contexts/AccountContext'
import { NavigationCountsContext } from './contexts/NavigationCountsContext'
import { SiteSettingsProvider, useSiteSettings } from './contexts/SiteSettingsContext'
import { LanguageProvider, useLanguage } from './contexts/LanguageContext'
import { languages } from './utils/translations'
import { ethiopianCities } from './utils/ethiopianCities'
import { AccountSupportChat } from './components/SupportChat'
import ListingPromotions from './components/ListingPromotions'
import { CelebrityPromotionOverlay } from './components/CelebrityPromotion'

const navItems = [
  { label: 'Explore properties', to: '/marketplace', icon: '🏘️', setting: 'showNavExplore' },
  { label: 'Buy a home', to: '/marketplace?category=Home%20Buy', category: 'Home Buy', icon: '🏡', setting: 'showNavBuy' },
  { label: 'Rent a home', to: '/marketplace?category=Home%20Rent', category: 'Home Rent', icon: '🔑', setting: 'showNavRent' },
  { label: 'Book a room', to: '/marketplace?category=Room%20Book', category: 'Room Book', icon: '🛏️', setting: 'showNavRoom' },
  { label: 'All Market', to: '/marketplace?market=all', icon: '▦', setting: 'showNavAllMarket' },
  { label: 'Payment', to: '/payments', icon: '💳', setting: 'showNavPayments', customerOnly: true },
  { label: 'Saved properties', to: '/favorites', icon: '♡', setting: 'showNavFavorites' },
  { label: 'My inquiries', to: '/truck', icon: '💬', setting: 'showNavInquiries' },
  { label: 'Support chat', to: '/support-chat', icon: '✉', setting: 'showNavInquiries', customerOnly: true },
  { label: 'Services', to: '/services', icon: '🧭', setting: 'showNavServices' },
  { label: 'How it works', to: '/how-to-join', icon: '📝', setting: 'showNavHowItWorks' },
  { label: 'List a property', to: '/sell', icon: '🏠', setting: 'showNavListProperty' },
]

const sliderItems = [
  {
    title: 'Find a place to call home',
    text: 'Browse homes for sale, rentals, and rooms to book. Compare listings and contact property owners directly.',
    accent: 'Your next move starts here',
  },
  {
    title: 'Buy, rent, or book a room',
    text: 'Search for a home that fits your plans, your preferred neighborhood, and your budget.',
    accent: 'Homes, rentals, and rooms made easier',
  },
]

const services = [
  {
    title: 'Home Buy',
    text: 'Explore curated homes for sale with neighborhood insights, pricing guidance, and trusted agents.',
    icon: '🏡',
  },
  {
    title: 'Home Rent',
    text: 'Browse modern apartments and villas for long-term or short-term rent that match your budget.',
    icon: '🔑',
  },
  {
    title: 'Room Book',
    text: 'Book comfortable rooms for students, travelers, and professionals with flexible terms and quick checking.',
    icon: '🛏️',
  },
]

const values = [
  { heading: 'Verified Listings', text: 'Every listing is reviewed to help you find trusted homes and reliable landlords.' },
  { heading: 'Transparent Pricing', text: 'Clear rates, neighborhood comparisons, and no hidden surprises in your search.' },
  { heading: 'Fast Booking', text: 'Schedule viewings, save favorites, and reserve the right place in a few clicks.' },
]

const testimonials = [
  {
    name: 'Nora A.',
    quote: 'The website helped me find my ideal apartment quickly. The listings were clear, verified, and the process felt easy from start to finish.',
  },
  {
    name: 'Samir M.',
    quote: 'I booked a room for a work trip and the experience was smooth. The property details were accurate and the communication was excellent.',
  },
  {
    name: 'Lina K.',
    quote: 'Their home-buying team made the search simple and stress-free. I found a property that fit my budget and my lifestyle.',
  },
]

const posts = [
  {
    date: 'March 12, 2026',
    title: 'How to choose the right neighborhood for your next home',
    text: 'A practical guide to comparing schools, transport, lifestyle, and prices before you commit to a property.',
  },
  {
    date: 'March 03, 2026',
    title: 'Top rental areas for professionals and students',
    text: 'Explore the areas that combine value, convenience, and commute-friendly access for busy city living.',
  },
  {
    date: 'February 25, 2026',
    title: 'What to look for when booking a room short term',
    text: 'From safety checks to flexible terms, here are the essentials for a smooth room-booking experience.',
  },
]

const quickLinks = [
  { label: 'About', to: '/about' },
  { label: 'Property services', to: '/services' },
  { label: 'How it works', to: '/how-to-join' },
  { label: 'Guides', to: '/blog' },
  { label: 'FAQ', to: '/faq' },
  { label: 'Privacy Policy', to: '/privacy-policy' },
  { label: 'Terms & Conditions', to: '/terms-and-conditions' },
]

const socialLinks = [
  { label: 'Instagram', href: 'https://instagram.com/redseaproperty' },
  { label: 'Facebook', href: 'https://facebook.com/redseaproperty' },
  { label: 'Linkedin', href: 'https://linkedin.com/company/redseaproperty' },
  { label: 'X', href: 'https://x.com/redseaproperty' },
  { label: 'YouTube', href: 'https://youtube.com/@redseaproperty' },
]

function parseFooterEntries(value, fallbackEntries, validateDestination) {
  if (typeof value !== 'string') {
    return fallbackEntries.map(entry => ({
      label: entry.label,
      destination: entry.to || entry.href,
    }))
  }
  return value.split(/\r?\n/).map(line => {
    const separator = line.indexOf('|')
    if (separator <= 0) return null
    return {
      label: line.slice(0, separator).trim(),
      destination: line.slice(separator + 1).trim(),
    }
  }).filter(entry => entry?.label && validateDestination(entry.destination))
}

function PageShell({ children, pageTitle, requireAccount = true }) {
  const [theme, setTheme] = useState('light')
  const [sidebarOpen, setSidebarOpen] = useState(() => window.innerWidth > 980)
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false)
  const [navigationCounts, setNavigationCounts] = useState({
    activeInquiries: 0,
    bidRequests: 0,
    bookings: 0,
    chat: 0,
    inquiries: 0,
    pastInquiries: 0,
  })
  const [headerLocation, setHeaderLocation] = useState({ city: '', country: 'Ethiopia' })
  const [marketplaceLocationOptions, setMarketplaceLocationOptions] = useState({
    cities: ethiopianCities,
    countries: ['Ethiopia'],
  })
  const settings = useSiteSettings()
  const { user, signOut } = useAccount()
  const { language, setLanguage, hasManualLanguage, t } = useLanguage()
  const navigate = useNavigate()
  const location = useLocation()
  const footerLinks = parseFooterEntries(settings.footerQuickLinks, quickLinks, destination => (
    destination.startsWith('/') && !destination.startsWith('//')
  ))
  const footerSocials = parseFooterEntries(settings.footerSocialLinks, socialLinks, destination => {
    try {
      return new URL(destination).protocol === 'https:'
    } catch {
      return false
    }
  })
  const [globalSearch, setGlobalSearch] = useState(() => (
    location.pathname === '/marketplace'
      ? new URLSearchParams(location.search).get('search') || ''
      : location.pathname === '/search'
        ? new URLSearchParams(location.search).get('q') || ''
      : ''
  ))
  const viewCredits = Number(user?.remainingViewCredits || 0)
  const viewCreditBadgeText = hasManualLanguage
    ? (viewCredits > 0
      ? <>{viewCredits} {t('Views Left')}</>
      : t('No Views Left'))
    : (viewCredits > 0
      ? `${viewCredits} Views Left · ${viewCredits} እይታ ቀርቷል`
      : 'No Views Left · እይታ አልቋል')

  async function logout() {
    try {
      await signOut()
      navigate('/login', { replace: true })
    } catch (error) {
      console.error('Could not sign out:', error)
    }
  }

  useEffect(() => {
    document.body.dataset.theme = theme
  }, [theme])

  useEffect(() => {
    setGlobalSearch(location.pathname === '/marketplace'
      ? new URLSearchParams(location.search).get('search') || ''
      : location.pathname === '/search'
        ? new URLSearchParams(location.search).get('q') || ''
      : '')
  }, [location.pathname, location.search])

  useEffect(() => {
    if (user?.role !== 'customer') {
      setNavigationCounts({
        activeInquiries: 0,
        bidRequests: 0,
        bookings: 0,
        chat: 0,
        inquiries: 0,
        pastInquiries: 0,
      })
      return undefined
    }
    let active = true
    let inFlight = false
    const refresh = async () => {
      if (inFlight) return
      inFlight = true
      try {
        const response = await fetch('/api/account/nav-counts')
        const result = await response.json()
        if (!response.ok) throw new Error(result.error || 'Could not load navigation counts.')
        if (active) {
          const counts = result.counts || {}
          setNavigationCounts({
            activeInquiries: Number(counts.activeInquiries || 0),
            bidRequests: Number(counts.bidRequests || 0),
            bookings: Number(counts.bookings || 0),
            chat: Number(counts.chat || 0),
            inquiries: Number(counts.inquiries || 0),
            pastInquiries: Number(counts.pastInquiries || 0),
          })
        }
      } catch (error) {
        if (active) console.error('Could not load account navigation counts:', error)
      } finally {
        inFlight = false
      }
    }
    refresh()
    const timer = window.setInterval(refresh, 10000)
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') refresh()
    }
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refreshWhenVisible)
    return () => {
      active = false
      window.clearInterval(timer)
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refreshWhenVisible)
    }
  }, [user?.id, user?.role])

  useEffect(() => {
    setMobileMoreOpen(false)
  }, [location.pathname])

  useEffect(() => {
    const cacheKey = `redsea-location-filter:${user?.id || 'guest'}`
    try {
      const cachedLocation = JSON.parse(localStorage.getItem(cacheKey) || 'null')
      setHeaderLocation({
        city: cachedLocation?.city || '',
        country: typeof cachedLocation?.country === 'string' ? cachedLocation.country : 'Ethiopia',
      })
      const cachedOptions = JSON.parse(localStorage.getItem('redsea-marketplace-location-options') || 'null')
      if (Array.isArray(cachedOptions?.cities) && Array.isArray(cachedOptions?.countries)) {
        setMarketplaceLocationOptions({
          cities: [...new Set([...ethiopianCities, ...cachedOptions.cities].filter(Boolean))].sort(),
          countries: [...new Set(['Ethiopia', ...cachedOptions.countries].filter(Boolean))].sort(),
        })
      }
    } catch (error) {
      console.error('Could not load saved marketplace location:', error)
      setHeaderLocation({ city: '', country: 'Ethiopia' })
    }
  }, [user?.id])

  useEffect(() => {
    const syncLocationOptions = event => {
      const { cities, countries } = event.detail || {}
      if (!Array.isArray(cities) || !Array.isArray(countries)) return
      setMarketplaceLocationOptions({
        cities: [...new Set([...ethiopianCities, ...cities].filter(Boolean))].sort(),
        countries: [...new Set(['Ethiopia', ...countries].filter(Boolean))].sort(),
      })
    }
    window.addEventListener('redsea-property:marketplace-location-options', syncLocationOptions)
    return () => window.removeEventListener('redsea-property:marketplace-location-options', syncLocationOptions)
  }, [])

  useEffect(() => {
    if (user && !['customer', 'provider'].includes(user.role)) return
    const endpoint = user ? '/api/account/visit' : '/api/site-visit'
    fetch(endpoint, { method: 'POST' }).then(async response => {
      if (!response.ok) {
        const result = await response.json().catch(() => ({}))
        throw new Error(result.error || 'Could not record this website visit.')
      }
    }).catch(error => console.error('Could not record website visit:', error))
  }, [location.pathname, user?.id, user?.role])

  if (requireAccount && !user) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  function submitGlobalSearch(event) {
    event.preventDefault()
    const query = globalSearch.trim()
    navigate(query ? `/search?q=${encodeURIComponent(query)}` : '/search')
  }

  function updateHeaderLocation(field, value) {
    const nextLocation = { ...headerLocation, [field]: value }
    setHeaderLocation(nextLocation)
    const cacheKey = `redsea-location-filter:${user?.id || 'guest'}`
    localStorage.setItem(cacheKey, JSON.stringify(nextLocation))
    window.dispatchEvent(new CustomEvent('redsea-property:location-filter', {
      detail: { ...nextLocation, userId: user?.id || null },
    }))
  }

  const visibleNavItems = navItems.filter(item => settings[item.setting] !== 'false'
    && (!item.customerOnly || user?.role === 'customer'))
  const mobilePrimaryItems = visibleNavItems.filter(item => (
    ['/marketplace', '/favorites', '/truck', '/payments'].includes(item.to)
  ))
  const mobileMoreItems = visibleNavItems.filter(item => !mobilePrimaryItems.includes(item))
  const countForNavItem = item => item.to === '/support-chat'
    ? navigationCounts.chat
    : item.to === '/truck'
      ? navigationCounts.inquiries + navigationCounts.bookings + navigationCounts.bidRequests
      : 0

  return (
    <div className={`public-layout${sidebarOpen ? ' sidebar-open' : ''}`}>
      {sidebarOpen && <button className="sidebar-backdrop" aria-label="Close navigation" onClick={() => setSidebarOpen(false)} />}
      <aside id="site-navigation" className="site-sidebar" aria-label="Site navigation">
        <Link to="/" className="brand" aria-label={`${settings.brandName} home`}>
          {settings.brandLogoData
            ? <img className="site-brand-logo" src={settings.brandLogoData} alt="" />
            : <span className="brand-mark">RP</span>}
          <span className="brand-copy">
            <strong>{settings.brandName}</strong>
            <small>{settings.tagline}</small>
          </span>
        </Link>

        <nav className="main-nav" aria-label="Main navigation">
          {visibleNavItems.map((item) => (
            <NavLink
              key={item.label}
              to={item.to}
              aria-label={item.label}
              className={({ isActive }) => {
                if (!isActive) return ''
                if (!item.category) {
                  return location.pathname === '/marketplace' && new URLSearchParams(location.search).has('category')
                    ? ''
                    : 'active'
                }
                return new URLSearchParams(location.search).get('category') === item.category ? 'active' : ''
              }}
              onClick={() => {
                if (window.innerWidth <= 980) setSidebarOpen(false)
              }}
            >
              <span className="nav-short" aria-hidden="true">{item.icon}</span>
              <span className="sidebar-link-label">{item.label}</span>
              {countForNavItem(item) > 0 && <span className="navigation-count-badge">{countForNavItem(item)}</span>}
            </NavLink>
          ))}
        </nav>
      </aside>

      <div className="public-content">
        <header className="site-header">
          <div className="container nav-wrapper">
            <button
              className="icon-button sidebar-toggle"
              aria-label={sidebarOpen ? 'Hide navigation' : 'Show navigation'}
              aria-expanded={sidebarOpen}
              aria-controls="site-navigation"
              onClick={() => setSidebarOpen((open) => !open)}
            >
              {sidebarOpen ? '×' : '☰'}
            </button>
            <form className="global-search" role="search" onSubmit={submitGlobalSearch}>
              <span aria-hidden="true">⌕</span>
              <input
                type="search"
                aria-label="Search properties"
                placeholder="Search homes, neighborhoods, or rooms..."
                value={globalSearch}
                onChange={event => setGlobalSearch(event.target.value)}
              />
              <button type="submit">Search</button>
            </form>
            <div className="nav-actions">
            {user?.role === 'customer' && (
              <Link
                className="view-credit-badge"
                to="/payments"
                aria-label={t(viewCredits > 0 ? 'Open payment page' : 'Add view credits')}
                title={t(viewCredits > 0 ? 'Open payment page' : 'Add view credits')}
              >
                <strong>{viewCreditBadgeText}</strong>
              </Link>
            )}
            {location.pathname === '/marketplace' && (
              <div className="header-location-filter" aria-label="Marketplace location filter">
                <label className="header-location-select-wrap">
                  <span aria-hidden="true">📍</span>
                  <select
                    aria-label="Filter listings by city"
                    value={headerLocation.city}
                    onChange={event => updateHeaderLocation('city', event.target.value)}
                  >
                    <option value="">All cities</option>
                    {marketplaceLocationOptions.cities.map(city => <option key={city} value={city}>{city}</option>)}
                  </select>
                </label>
                <label className="header-location-select-wrap header-country-select-wrap">
                  <select
                    aria-label="Filter listings by country"
                    value={headerLocation.country}
                    onChange={event => updateHeaderLocation('country', event.target.value)}
                  >
                    <option value="">All countries</option>
                    {marketplaceLocationOptions.countries.map(country => <option key={country} value={country}>{country}</option>)}
                  </select>
                </label>
              </div>
            )}
            <label className="language-select-wrap">
              <span aria-hidden="true">🌐</span>
              <select
                aria-label="Change language"
                value={language}
                onChange={event => setLanguage(event.target.value)}
              >
                {languages.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
            </label>
            <button
              aria-label="Toggle theme"
              className="icon-button"
              onClick={() => setTheme((current) => (current === 'light' ? 'dark' : 'light'))}
            >
              {theme === 'light' ? '🌙' : '☀️'}
            </button>
            <Link className="download-btn" to="/sell">List a property</Link>
            {user ? (
              <div className="account-nav-controls">
                <Link to="/profile">{user.fullName.split(' ')[0]}</Link>
                <button onClick={logout}>Sign out</button>
              </div>
            ) : (
              <Link className="account-nav-link" to="/login">Sign in</Link>
            )}
          </div>
          </div>
        </header>

        <ListingPromotions
          tickerEnabled={settings.listingTickerEnabled === true || settings.listingTickerEnabled === 'true'}
          bannerEnabled={settings.listingBannerEnabled === true || settings.listingBannerEnabled === 'true'}
          popupEnabled={settings.listingPopupEnabled === true || settings.listingPopupEnabled === 'true'}
          durationMinutes={Number(settings.listingPromotionDurationMinutes || 15)}
          promotionSource={settings.listingPromotionSource || 'random'}
        />

        <main>
          <NavigationCountsContext.Provider value={navigationCounts}>
            {children}
          </NavigationCountsContext.Provider>
        </main>

        <footer className="site-footer">
          <div className="container footer-grid">
            <div className="footer-branding">
              <div className="brand brand-footer">
                {settings.brandLogoData
                  ? <img className="site-brand-logo" src={settings.brandLogoData} alt="" />
                  : <span className="brand-mark">RP</span>}
                <span className="brand-copy">
                  <strong>{settings.brandName}</strong>
                </span>
              </div>
              <p>
                {settings.footerDescription}
              </p>
              <div className="social-row">
                {footerSocials.map((item) => (
                  <a key={item.label} href={item.destination} target="_blank" rel="noreferrer" aria-label={item.label}>
                    {item.label.slice(0, 2).toUpperCase()}
                  </a>
                ))}
              </div>
            </div>

            <div className="footer-column">
              <h4>{settings.footerQuickLinksTitle}</h4>
              <ul>
                {footerLinks.map((item) => (
                  <li key={item.label}>
                    <Link to={item.destination}>{item.label}</Link>
                  </li>
                ))}
              </ul>
            </div>

            <div className="footer-column">
              <h4>{settings.footerContactTitle}</h4>
              <ul>
                {settings.address && <li><a href={`https://maps.google.com/?q=${encodeURIComponent(settings.address)}`} target="_blank" rel="noreferrer">{settings.address}</a></li>}
                {settings.footerEmail && <li><a href={`mailto:${settings.footerEmail}`}>{settings.footerEmail}</a></li>}
                {settings.phone && <li><a href={`tel:${settings.phone.replace(/[^\d+]/g, '')}`}>{settings.phone}</a></li>}
              </ul>
              {settings.address && <a className="pickup-address" href={`https://maps.google.com/?q=${encodeURIComponent(settings.address)}`} target="_blank" rel="noreferrer">Find us on the map</a>}
            </div>
          </div>
          <div className="footer-bottom">
            <span>{(settings.footerCopyrightText || '').replaceAll('{year}', String(new Date().getFullYear())).replaceAll('{name}', settings.brandName)}</span>
            <span className="footer-version">
              {settings.showPoweredBy !== 'false' && settings.poweredByText && <span>{settings.poweredByText}</span>}
              {settings.showAppVersion !== 'false' && settings.appVersion && <span>v{settings.appVersion}</span>}
            </span>
          </div>
        </footer>
        {user?.role === 'customer' && (
          <nav className="customer-mobile-nav" aria-label="Customer navigation">
            {mobilePrimaryItems.map(item => (
              <NavLink
                key={item.to}
                to={item.to}
                aria-label={item.to === '/truck' ? 'Bookings and purchases'
                  : item.to === '/payments' ? 'Payments and funds' : item.label}
                className={({ isActive }) => `customer-mobile-nav-link${isActive ? ' active' : ''}`}
                onClick={() => setMobileMoreOpen(false)}
              >
                <span className="customer-mobile-nav-icon" aria-hidden="true">
                  {item.to === '/truck' ? '🧾' : item.to === '/payments' ? '💳' : item.icon}
                </span>
                <span>
                  {item.to === '/marketplace' ? 'Explore'
                    : item.to === '/favorites' ? 'Saved'
                      : item.to === '/truck' ? 'Bookings'
                        : item.to === '/payments' ? 'Pay / Funds' : item.label}
                </span>
                {countForNavItem(item) > 0 && <span className="navigation-count-badge">{countForNavItem(item)}</span>}
              </NavLink>
            ))}
            <button
              type="button"
              className={`customer-mobile-nav-link customer-mobile-more-button${mobileMoreOpen ? ' active' : ''}`}
              aria-expanded={mobileMoreOpen}
              onClick={() => setMobileMoreOpen(open => !open)}
            >
              <span className="customer-mobile-nav-icon" aria-hidden="true">•••</span>
              <span>More</span>
            </button>
            {mobileMoreOpen && (
              <div className="customer-mobile-more-menu">
                {mobileMoreItems.map(item => (
                  <NavLink key={item.to} to={item.to} onClick={() => setMobileMoreOpen(false)}>
                    <span aria-hidden="true">{item.icon}</span>
                    {item.label}
                  </NavLink>
                ))}
              </div>
            )}
          </nav>
        )}
      </div>
    </div>
  )
}

function ProviderPartnersSection() {
  const [providers, setProviders] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    fetch('/api/marketplace')
      .then(async response => {
        const result = await response.json()
        if (!response.ok) throw new Error(result.error || 'Could not load approved providers.')
        const uniqueProviders = new Map()
        result.listings.forEach(listing => {
          if (!uniqueProviders.has(listing.providerId)) uniqueProviders.set(listing.providerId, listing)
        })
        if (active) setProviders([...uniqueProviders.values()])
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
  }, [])

  return (
    <section className="section-block partners-block">
      <div className="container">
        <div className="section-header align-center">
          <h2>Our Approved Providers</h2>
          <p>Explore property listings from local owners and agents.</p>
        </div>
        {loading ? (
          <p className="partner-section-message" role="status">Loading approved providers…</p>
        ) : error ? (
          <p className="partner-section-message" role="alert">{error}</p>
        ) : providers.length === 0 ? (
          <p className="partner-section-message">Property owners and agent listings will appear here as they become available.</p>
        ) : (
          <div className="partners-grid">
            {providers.map(listing => (
              <Link
                key={listing.providerId}
                className="partner-pill"
                to={`/providers/${listing.providerId}?listing=${encodeURIComponent(listing.id)}`}
              >
                <strong>{listing.providerName}</strong>
                <span>{listing.title}</span>
                <small>Property owner · View listings ↗</small>
              </Link>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}

function HomePage() {
  const [activeSlide, setActiveSlide] = useState(0)
  const settings = useSiteSettings()
  const slides = [
    { ...sliderItems[0], title: settings.homeTitleOne, accent: settings.tagline },
    { ...sliderItems[1], title: settings.homeTitleTwo },
  ]

  useEffect(() => {
    const interval = window.setInterval(() => {
      setActiveSlide((current) => (current + 1) % slides.length)
    }, 5000)

    return () => window.clearInterval(interval)
  }, [])

  const slide = slides[activeSlide]

  return (
    <>
      <section className="hero-section">
        <div className="container hero-grid">
          <div className="hero-copy">
            <p className="eyebrow">YOUR NEXT MOVE STARTS HERE</p>
            <h1>{slide.title}</h1>
            <p className="lead">{slide.text}</p>
            <div className="hero-actions">
              <Link to="/marketplace" className="primary-btn">Explore properties</Link>
              <Link to="/sell" className="secondary-btn">List a property</Link>
            </div>
            <div className="property-search-shortcuts">
              <Link className="property-search-card" to="/marketplace?category=Home%20Buy">
                <span className="property-search-image property-search-buy">
                  <span className="property-search-icon" aria-hidden="true">🏡</span>
                  <small>{settings.brandName} · Buy a home</small>
                </span>
                <span className="property-search-copy">
                  <strong>Buy a home</strong>
                  <small>Find a home to buy in a neighborhood you love.</small>
                  <span>View listings <b aria-hidden="true">→</b></span>
                </span>
              </Link>
              <Link className="property-search-card" to="/marketplace?category=Home%20Rent">
                <span className="property-search-image property-search-rent">
                  <span className="property-search-icon" aria-hidden="true">🔑</span>
                  <small>{settings.brandName} · Rent a home</small>
                </span>
                <span className="property-search-copy">
                  <strong>Rent a home</strong>
                  <small>Explore apartments and homes available to rent.</small>
                  <span>View listings <b aria-hidden="true">→</b></span>
                </span>
              </Link>
              <Link className="property-search-card" to="/marketplace?category=Room%20Book">
                <span className="property-search-image property-search-room">
                  <span className="property-search-icon" aria-hidden="true">🛏️</span>
                  <small>{settings.brandName} · Book a room</small>
                </span>
                <span className="property-search-copy">
                  <strong>Book a room</strong>
                  <small>Find a comfortable room for a short or longer stay.</small>
                  <span>View listings <b aria-hidden="true">→</b></span>
                </span>
              </Link>
            </div>
            <div className="slider-dots" aria-label="Slider controls">
              {slides.map((item, index) => (
                <button
                  key={item.title}
                  className={index === activeSlide ? 'dot active' : 'dot'}
                  onClick={() => setActiveSlide(index)}
                  aria-label={`Go to slide ${index + 1}`}
                />
              ))}
            </div>
          </div>

          <div className="hero-card">
            <Link className="mini-stat" to="/marketplace?category=Home%20Buy"><span>Looking to buy?</span><strong>Find a home →</strong></Link>
            <Link className="mini-stat" to="/marketplace?category=Home%20Rent"><span>Need a place to rent?</span><strong>Compare rentals →</strong></Link>
            <Link className="mini-stat" to="/marketplace?category=Room%20Book"><span>Need a short stay?</span><strong>Book a room →</strong></Link>
          </div>
        </div>
      </section>

      <section className="info-panel">
        <div className="container split-layout">
          <div>
            <h2>Why {settings.brandName}?</h2>
            <p>
              {settings.brandName} brings together homes for sale, rentals, and room bookings in one trusted marketplace. Whether you are buying, renting, or booking a short stay, our listings are selected to match your budget, lifestyle, and location needs.
            </p>
          </div>
        </div>
      </section>

      <section className="section-block">
        <div className="container">
          <div className="section-header">
            <h2>Our Services</h2>
            <p>Find a home to buy or rent, or book a room for your stay.</p>
          </div>
          <div className="cards-grid services-grid">
            {services.map((service) => (
              <article key={service.title} className="service-card">
                <div className="card-icon">{service.icon}</div>
                <h3>{service.title}</h3>
                <p>{service.text}</p>
                <Link to="/services">Learn more</Link>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section-block accent-block">
        <div className="container about-showcase">
          <div className="about-image" aria-label={`${settings.brandName} home listings`} />
          <div className="about-copy">
            <h2>About {settings.brandName}</h2>
            <p>
              {settings.brandName} helps people find homes, compare property types, and book rooms with confidence. We focus on location, clarity, and a smooth search experience for buyers, renters, and travelers.
            </p>
            <Link to="/about">Learn our story</Link>
          </div>
        </div>
      </section>

      <section className="section-block">
        <div className="container">
          <div className="section-header">
            <h2>Find with confidence</h2>
            <p>Clear details to help make your next move easier</p>
          </div>
          <div className="cards-grid values-grid">
            {values.map((value) => (
              <article key={value.heading} className="feature-card">
                <div className="card-icon">✔</div>
                <h3>{value.heading}</h3>
                <p>{value.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section-block testimonials-block">
        <div className="container">
          <div className="section-header align-center">
            <h2>Finding a place should feel simple</h2>
          </div>
          <div className="testimonials-grid">
            {testimonials.map((item) => (
              <article key={item.name} className="testimonial-card">
                <div className="stars" aria-label="5 stars">★★★★★</div>
                <p>“{item.quote}”</p>
                <strong>{item.name}</strong>
              </article>
            ))}
          </div>
        </div>
      </section>

      <ProviderPartnersSection />

      <section className="section-block blog-section">
        <div className="container">
          <div className="section-header">
            <h2>Latest Blog Posts</h2>
            <p>Stay updated with our latest news</p>
          </div>
          <div className="cards-grid blog-grid">
            {posts.map((post) => (
              <article key={post.title} className="blog-card">
                <div className="blog-image" aria-hidden="true" />
                <div className="blog-content">
                  <span>{post.date}</span>
                  <h3>{post.title}</h3>
                  <p>{post.text}</p>
                  <Link to="/blog">Read more</Link>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
    </>
  )
}

function AboutPage() {
  const settings = useSiteSettings()

  return (
    <section className="content-page">
      <div className="container page-card">
        <div className="page-heading">
          <h1>About {settings.brandName}</h1>
          <p>Helping people find better homes and better living spaces</p>
        </div>

        <div className="story-blocks">
          <div className="story-copy">
            <h2>Our mission</h2>
            <p>
              {settings.brandName} was created to simplify how people discover homes, compare neighborhoods, and secure the right property for their next chapter. We connect buyers, renters, and travelers with listings that are transparent, verified, and easy to explore.
            </p>
            <p>
              From family homes and luxury apartments to private rooms and flexible stays, we make it easier to move, settle in, or book with confidence. Our platform brings together property options, local insights, and trusted contact information in one smooth experience.
            </p>
            <p>
              We believe that finding a property should feel clear and empowering, not stressful. That is why we focus on trust, convenience, and modern listings that match real life.
            </p>
          </div>

          <div className="value-grid">
            <div className="mini-card">
              <h3>Our Mission</h3>
              <p>To make home search simple, trustworthy, and stress-free for every person looking to rent, buy, or book a room.</p>
            </div>
            <div className="mini-card">
              <h3>Our Vision</h3>
              <p>To become the preferred digital destination for property discovery, helping people move confidently into the spaces that fit their lifestyle.</p>
            </div>
          </div>
        </div>

        <div className="core-values-panel">
          <h2>Core Values</h2>
          <div className="core-values-grid">
            {['Trust', 'Convenience', 'Clarity', 'Support'].map((value) => (
              <div key={value} className="core-value">
                <h3>{value}</h3>
                <p>{value === 'Trust' ? 'Verified listings and reliable information' : value === 'Convenience' ? 'Easy search across home buy, rent, and room booking' : value === 'Clarity' ? 'Clean details, transparent prices, and useful comparisons' : 'Helpful guidance from first search to final booking'}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

function ServicesPage() {
  const settings = useSiteSettings()
  const offerings = [
    {
      title: 'Home Buy',
      text: 'Discover homes for sale with clear pricing, verified details, and local market guidance for a stress-free purchase.',
      bullets: ['Neighborhood comparisons', 'Agent support', 'Property shortlisting'],
    },
    {
      title: 'Home Rent',
      text: 'Browse apartments and villas for rent that fit your budget, lifestyle, and preferred location.',
      bullets: ['Flexible lease options', 'Verified landlords', 'Fast inquiry support'],
    },
    {
      title: 'Room Book',
      text: 'Reserve a room for work, study, or short stays with flexible booking options and easy communication.',
      bullets: ['Short-term stays', 'Comfort-focused listings', 'Flexible booking terms'],
    },
    {
      title: 'Property Advice',
      text: 'Get tailored help with location guidance, affordability checks, and viewing schedules before you move forward.',
      bullets: ['Visit scheduling', 'Budget planning', 'Area recommendations'],
    },
  ]

  return (
    <section className="content-page">
      <div className="container page-card">
        <div className="page-heading">
          <h1>Our Services</h1>
          <p>Property solutions for {settings.brandName}</p>
        </div>

        <div className="services-list">
          {offerings.map((item) => (
            <article key={item.title} className="service-feature">
              <div className="feature-badge">{item.title.split(' ')[0]}</div>
              <div>
                <h2>{item.title}</h2>
                <p>{item.text}</p>
                <ul>
                  {item.bullets.map((bullet) => (
                    <li key={bullet}>{bullet}</li>
                  ))}
                </ul>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}

function HowToJoinPage() {
  const settings = useSiteSettings()
  const steps = [
    { title: 'Search the market', text: `Browse ${settings.brandName} for homes, rentals, and room listings that match your budget and location preferences.` },
    { title: 'Choose your option', text: 'Select between home buying, home renting, or room booking depending on your next move.' },
    { title: 'Shortlist top matches', text: 'Save your favorite properties, compare costs, and review the details that matter most.' },
    { title: 'Schedule a viewing', text: 'Contact the owner or agent, ask questions, and arrange a visit to the property.' },
    { title: 'Secure your property', text: 'Confirm your choice, complete the required steps, and move forward with confidence.' },
  ]

  return (
    <section className="content-page">
      <div className="container page-card">
        <div className="page-heading">
          <h1>How it works</h1>
          <p>Get started in 5 simple steps</p>
        </div>

        <div className="steps-grid">
          {steps.map((step, index) => (
            <div key={step.title} className="step-card">
              <span className="step-number">{index + 1}</span>
              <h3>{step.title}</h3>
              <p>{step.text}</p>
            </div>
          ))}
        </div>

        <div className="cta-box">
          <h2>Ready to find your next address?</h2>
          <p>Browse verified listings and discover property options built around your lifestyle and budget with {settings.brandName}.</p>
          <Link className="primary-btn" to="/marketplace">Browse listings</Link>
        </div>
        <div className="sell-digitalasbeza-callout">
          <div>
            <span className="marketplace-eyebrow">FOR PROPERTY OWNERS AND AGENTS</span>
            <h2>List with {settings.brandName}</h2>
            <p>Open a property account, add your property details, and publish verified listings for buyers, renters, and room seekers.</p>
          </div>
          <Link className="primary-btn" to="/sell">Start listing <span aria-hidden="true">→</span></Link>
        </div>
      </div>
    </section>
  )
}

function ContactPage() {
  const settings = useSiteSettings()
  const [formStatus, setFormStatus] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setFormStatus('')
    setIsSubmitting(true)

    const form = event.currentTarget
    const formData = new FormData(form)

    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: formData.get('name'),
          phone: formData.get('phone'),
          message: formData.get('message'),
          visitorConsent: formData.get('visitorConsent') === 'on',
        }),
      })
      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.error || 'Could not send your message.')
      }

      form.reset()
      setFormStatus('Thanks! Your message has been received.')
    } catch (error) {
      console.error('Contact form submission failed:', error)
      setFormStatus(error.message || 'Could not send your message. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <section className="content-page">
      <div className="container page-card contact-layout">
        <div className="page-heading left">
          <h1>Contact Us</h1>
          <p>We’d Love to Hear From You</p>
        </div>

        <div className="contact-grid">
          <form className="contact-form" onSubmit={handleSubmit}>
            <h2>Send Us a Message</h2>
            <label>
              <span>Name</span>
              <input type="text" name="name" placeholder="Name" required />
            </label>
            <label>
              <span>Phone Number</span>
              <input type="tel" name="phone" placeholder={settings.phone} required />
            </label>
            <label>
              <span>Message</span>
              <textarea rows="5" name="message" placeholder="Message" required />
            </label>
            <label className="contact-visitor-consent">
              <input type="checkbox" name="visitorConsent" />
              <span>I agree that {settings.brandName} may record my phone number and name in its visitor list to understand repeat visits. This is optional.</span>
            </label>
            <button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Sending...' : 'Send Message'}
            </button>
            {formStatus && <p className="form-status" role="status">{formStatus}</p>}
          </form>

          <div className="contact-info">
            <h2>Get in Touch</h2>
            <ul>
              <li><strong>Address:</strong> <a href={`https://maps.google.com/?q=${encodeURIComponent(settings.address)}`} target="_blank" rel="noreferrer">{settings.address}</a></li>
              <li><strong>Pickup Address:</strong> <a href="https://maps.app.goo.gl/fDBPHxEwt7aLD44s8" target="_blank" rel="noreferrer">Pickup Address</a></li>
              <li><strong>Email:</strong> <a href={`mailto:${settings.footerEmail}`}>{settings.footerEmail}</a></li>
              <li><strong>Phone:</strong> <a href={`tel:${settings.phone.replace(/[^\d+]/g, '')}`}>{settings.phone}</a></li>
            </ul>
            <div className="map-box" aria-label="Map location" />
          </div>
        </div>
      </div>
    </section>
  )
}

function AccountSectionPage({ title, icon, description }) {
  return (
    <section className="content-page">
      <div className="container page-card account-section-empty">
        <span className="account-section-icon" aria-hidden="true">{icon}</span>
        <h1>{title}</h1>
        <p>{description}</p>
        <Link className="primary-btn" to="/marketplace">Browse {settings.brandName} listings</Link>
      </div>
    </section>
  )
}

function TelegramAccessPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { setUser } = useAccount()
  const [message, setMessage] = useState('Signing you in…')
  const attempted = useRef(false)

  useEffect(() => {
    if (attempted.current) return
    attempted.current = true
    const token = searchParams.get('token') || ''
    fetch('/api/auth/telegram/exchange', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
    })
      .then(async response => {
        const result = await response.json().catch(() => ({}))
        if (!response.ok) throw new Error(result.error || 'This sign-in link could not be used.')
        setUser(result.user)
        navigate(result.portal === 'provider' && result.user.role !== 'provider'
          ? '/register?role=provider&upgrade=true'
          : result.user.role === 'provider' ? '/provider/dashboard' : '/marketplace', { replace: true })
      })
      .catch(error => setMessage(error.message))
  }, [navigate, searchParams, setUser])

  return (
    <main className="phone-auth-screen">
      <section className="phone-auth-card phone-auth-panel">
        <h1>Telegram sign-in</h1>
        <p role="status">{message}</p>
        <Link to="/login">Go to phone sign-in</Link>
      </section>
    </main>
  )
}

function TelegramSignupPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { setUser } = useAccount()
  const siteSettings = useSiteSettings()
  const telegramPasswordMode = (siteSettings.loginStyle || 'phone_otp') === 'telegram_password'
  const [form, setForm] = useState({
    fullName: '',
    address: '',
    city: '',
    language: 'English',
    username: '',
    password: '',
    confirmPassword: '',
  })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  function updateField(event) {
    setForm(current => ({ ...current, [event.target.name]: event.target.value }))
  }

  async function submit(event) {
    event.preventDefault()
    setError('')
    if (telegramPasswordMode && form.password !== form.confirmPassword) {
      setError('The passwords do not match.')
      return
    }
    setBusy(true)
    try {
      const response = await fetch('/api/auth/telegram/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, token: searchParams.get('token') || '' }),
      })
      const result = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(result.error || 'Could not create your account.')
      setUser(result.user)
      navigate(result.portal === 'provider'
        ? '/register?role=provider&upgrade=true'
        : '/marketplace', { replace: true })
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="phone-auth-screen">
      <form className="phone-auth-card phone-auth-form" onSubmit={submit}>
        <span className="phone-auth-kicker">TELEGRAM PHONE VERIFIED</span>
        <h1>Create your account</h1>
        <p>Complete your profile. Your Telegram-verified phone number will be added automatically.</p>
        <label>
          <span>Full name</span>
          <input name="fullName" value={form.fullName} onChange={updateField} autoComplete="name" maxLength="120" required />
        </label>
        <label>
          <span>Address</span>
          <input name="address" value={form.address} onChange={updateField} autoComplete="street-address" maxLength="240" required />
        </label>
        <label>
          <span>City</span>
          <select name="city" value={form.city} onChange={updateField} required>
            <option value="" disabled>Select city</option>
            {ethiopianCities.map(city => <option key={city} value={city}>{city}</option>)}
          </select>
        </label>
        <label>
          <span>Language</span>
          <select name="language" value={form.language} onChange={updateField} required>
            {['English', 'Amharic', 'Afaan Oromoo', 'Af Soomaali', 'Afar', 'Tigrigna']
              .map(language => <option key={language} value={language}>{language}</option>)}
          </select>
        </label>
        {telegramPasswordMode && (
          <>
            <label>
              <span>Username</span>
              <input
                name="username"
                value={form.username}
                onChange={updateField}
                autoComplete="username"
                minLength="3"
                maxLength="30"
                pattern="[A-Za-z0-9_.-]{3,30}"
                required
              />
            </label>
            <label>
              <span>Password (at least 12 characters)</span>
              <input
                name="password"
                type="password"
                value={form.password}
                onChange={updateField}
                autoComplete="new-password"
                minLength="12"
                maxLength="200"
                required
              />
            </label>
            <label>
              <span>Confirm password</span>
              <input
                name="confirmPassword"
                type="password"
                value={form.confirmPassword}
                onChange={updateField}
                autoComplete="new-password"
                minLength="12"
                maxLength="200"
                required
              />
            </label>
          </>
        )}
        {error && <p className="phone-auth-error" role="alert">{error}</p>}
        <button type="submit" disabled={busy}>{busy ? 'Creating account…' : 'Create account and continue'}</button>
      </form>
    </main>
  )
}

function TelegramPasswordResetPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { setUser } = useAccount()
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setError('')
    if (password !== confirmation) {
      setError('The passwords do not match.')
      return
    }
    setBusy(true)
    try {
      const response = await fetch('/api/auth/telegram/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: searchParams.get('token') || '', password }),
      })
      const result = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(result.error || 'Password could not be reset.')
      setUser(result.user)
      navigate('/marketplace', { replace: true })
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="phone-auth-screen">
      <form className="phone-auth-card phone-auth-form" onSubmit={submit}>
        <span className="phone-auth-kicker">ACCOUNT SECURITY</span>
        <h1>Reset your password</h1>
        <p>This one-time link works once and expires after 30 minutes.</p>
        <label>
          <span>New password (12+ characters)</span>
          <input type="password" autoComplete="new-password" minLength="12" value={password} onChange={event => setPassword(event.target.value)} required />
        </label>
        <label>
          <span>Confirm new password</span>
          <input type="password" autoComplete="new-password" minLength="12" value={confirmation} onChange={event => setConfirmation(event.target.value)} required />
        </label>
        {error && <p className="phone-auth-error" role="alert">{error}</p>}
        <button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Set new password'}</button>
      </form>
    </main>
  )
}

function AppRoutes() {
  const settings = useSiteSettings()
  const { isLoading } = useAccount()
  const location = useLocation()
  const [splashComplete, setSplashComplete] = useState(false)

  useEffect(() => {
    const timer = window.setTimeout(() => setSplashComplete(true), 3000)
    return () => window.clearTimeout(timer)
  }, [])

  if (!splashComplete || isLoading) {
    return (
      <main className="app-loading-screen" role="status" aria-label={`Loading ${settings.brandName}`}>
        <div className="loading-logo" aria-hidden="true">RP</div>
        <strong className="loading-brand">{settings.brandName}</strong>
        <span className="loading-caption">{settings.tagline || 'Quality is our difference'}</span>
        <span className="loading-spinner" aria-hidden="true" />
      </main>
    )
  }

  if (!location.pathname.startsWith('/root')
    && settings.settingsLoaded
    && (settings.maintenanceMode === true || settings.maintenanceMode === 'true')) {
    return (
      <main className="maintenance-screen">
        <div className="maintenance-card">
          {settings.brandLogoData
            ? <img src={settings.brandLogoData} alt="" />
            : <span className="maintenance-mark" aria-hidden="true">RP</span>}
          <span className="maintenance-eyebrow">TEMPORARILY UNAVAILABLE</span>
          <h1>{settings.brandName}</h1>
          <p>We’re making updates to our website. Please check back soon.</p>
        </div>
      </main>
    )
  }

  return (
    <>
    <Routes>
      <Route path="/root/*" element={<RootPortal />} />
      <Route path="/" element={<LoginPage />} />
      <Route path="/lobby" element={<PageShell pageTitle={settings.brandName} requireAccount={false}><HomePage /></PageShell>} />
      <Route path="/welcome" element={<OnboardingPage />} />
      <Route path="/start" element={<StartPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/telegram-access" element={<TelegramAccessPage />} />
      <Route path="/telegram-signup" element={<TelegramSignupPage />} />
      <Route path="/reset-password" element={<TelegramPasswordResetPage />} />
      <Route path="/profile" element={<AccountProfilePage />} />
      <Route path="/provider/dashboard" element={<ProviderDashboardPage />} />
      <Route path="/search" element={<PageShell pageTitle={`Search ${settings.brandName}`} requireAccount={false}><SearchResultsPage /></PageShell>} />
      <Route path="/providers/:providerId" element={<PageShell pageTitle="Provider profile"><ProviderProfilePage /></PageShell>} />
      <Route path="/marketplace" element={<PageShell pageTitle={settings.brandName}><MarketplacePage /></PageShell>} />
      <Route path="/favorites" element={<PageShell pageTitle="Favorite"><FavoritesPage /></PageShell>} />
      <Route path="/payments" element={<PageShell pageTitle="Payment"><PaymentCreditsPage /></PageShell>} />
      <Route path="/truck" element={<PageShell pageTitle="Saved homes"><PurchaseRequestsPage /></PageShell>} />
      <Route path="/purchase-booked" element={<PageShell pageTitle="Saved homes"><PurchaseRequestsPage /></PageShell>} />
      <Route path="/support-chat" element={<PageShell pageTitle="Support chat"><AccountSupportChat /></PageShell>} />
      <Route path="/cart" element={<PageShell pageTitle="Bookings"><CartPage /></PageShell>} />
      <Route path="/checkout" element={<PageShell pageTitle="Checkout"><CheckoutPage /></PageShell>} />
      <Route path="/bid-requests" element={<PageShell pageTitle="My inquiries"><BidRequestsPage /></PageShell>} />
      <Route path="/assistant" element={<PageShell pageTitle={`${settings.brandName} Assistant`}><AssistantPage /></PageShell>} />
      <Route path="/sell" element={<PageShell pageTitle={`List with ${settings.brandName}`}><SellOnPage /></PageShell>} />
      <Route path="/about" element={<PageShell pageTitle="About Us"><AboutPage /></PageShell>} />
      <Route path="/services" element={<PageShell pageTitle="Our Services"><ServicesPage /></PageShell>} />
      <Route path="/how-to-join" element={<PageShell pageTitle="How it works"><HowToJoinPage /></PageShell>} />
      <Route path="/contact" element={<PageShell pageTitle="Contact Us"><ContactPage /></PageShell>} />
      <Route path="*" element={<PageShell pageTitle={settings.brandName}><MarketplacePage /></PageShell>} />
    </Routes>
    {!location.pathname.startsWith('/root') && <CelebrityPromotionOverlay />}
    </>
  )
}

function SearchResultsPage() {
  const [searchParams] = useSearchParams()
  const query = (searchParams.get('q') || '').trim()
  const [groups, setGroups] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (query.length < 2) {
      setGroups([])
      setLoading(false)
      return undefined
    }
    const controller = new AbortController()
    setLoading(true)
    setError('')
    fetch(`/api/search?q=${encodeURIComponent(query)}`, { signal: controller.signal })
      .then(async response => {
        const result = await response.json()
        if (!response.ok) throw new Error(result.error || 'Could not search the portal.')
        setGroups(result.results || [])
      })
      .catch(requestError => {
        if (requestError.name !== 'AbortError') setError(requestError.message)
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [query])

  return (
    <section className="content-page">
      <div className="container page-card">
        <div className="page-heading left">
          <h1>Search</h1>
          <p>{query ? `Results for “${query}”` : 'Enter at least two characters in the search box to find content.'}</p>
        </div>
        {loading && <p role="status">Searching…</p>}
        {error && <p className="form-status" role="alert">{error}</p>}
        {!loading && !error && query.length >= 2 && groups.length === 0 && <p>No matching content found.</p>}
        <div className="portal-search-results">
          {groups.map(group => (
            <section key={group.title}>
              <h2>{group.title}</h2>
              {group.items.map((item, index) => (
                <Link to={item.href} key={`${item.href}-${index}`} className="portal-search-result">
                  <strong>{item.label}</strong>
                  <span>{item.detail}</span>
                </Link>
              ))}
            </section>
          ))}
        </div>
      </div>
    </section>
  )
}

function App() {
  return (
    <LanguageProvider>
      <AccountProvider>
        <SiteSettingsProvider>
          <AppRoutes />
        </SiteSettingsProvider>
      </AccountProvider>
    </LanguageProvider>
  )
}

export default App
