import { useCallback, useEffect, useRef, useState } from 'react'
import { NavLink, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useSiteSettings } from '../../contexts/SiteSettingsContext'
import {
  CHAPA_SUPPORTED_PAYMENT_METHODS,
  ETHIOPIAN_GATEWAY_PROVIDERS,
  ETHIOPIAN_PAYMENT_PROVIDERS,
} from '../../utils/ethiopianPaymentProviders'
import { marketplaceCategoryOptions } from '../../utils/marketplaceCategories'
import { getListingStockImage } from '../../utils/listingStockImages'
import { BANKS_CONFIG } from '../../../banksConfig.mjs'
import { RootSupportInbox } from '../../components/SupportChat'
import BidRequestThread from '../../components/BidRequestThread'
import PurchaseReceiptDialog from '../../components/PurchaseReceiptDialog'
import { CelebrityPromotionTab } from '../../components/CelebrityPromotion'
import './RootPortal.css'
import './DepositReviewTab.css'

const rootTabs = [
  { id: 'dashboard', label: 'Dashboard', path: '/root/dashboard', icon: '▦' },
  { id: 'control', label: 'Control panel', path: '/root/control', icon: '◉', rootOnly: true },
  { id: 'settings', label: 'Site settings', path: '/root/settings', icon: '⚙' },
  { id: 'imageStyle', label: 'Listing image style', path: '/root/image-style', icon: '▧', rootOnly: true },
  { id: 'marketing', label: 'Marketing', path: '/root/marketing', icon: '↗', rootOnly: true },
  { id: 'messages', label: 'Contact inbox', path: '/root/messages', icon: '✉' },
  { id: 'supportChat', label: 'Support chats', path: '/root/support-chat', icon: '💬' },
  { id: 'bidRequests', label: 'Bid requests', path: '/root/bid-requests', icon: '↔' },
  { id: 'visitors', label: 'Website visitors', path: '/root/visitors', icon: '◉', rootOnly: true },
  { id: 'search', label: 'Search portal', path: '/root/search', icon: '⌕' },
  { id: 'deposits', label: 'Deposit reviews', path: '/root/deposits', icon: 'ETB' },
  { id: 'providers', label: 'Provider reviews', path: '/root/providers', icon: '✓' },
  { id: 'purchases', label: 'Booking inquiries', path: '/root/purchases', icon: '🛒' },
  { id: 'appointments', label: 'Appointments', path: '/root/appointments', icon: '📅', rootOnly: true },
  { id: 'bookings', label: 'BOOKED/BUYED/APPOINTED', path: '/root/bookings', icon: '✓', rootOnly: true },
  { id: 'listedByAgent', label: 'Listed by agent', path: '/root/listed-by-agent', icon: '▤', rootOnly: true },
  { id: 'payments', label: 'Payment gateway', path: '/root/payments', icon: 'ETB', rootOnly: true },
  { id: 'rootWallet', label: 'Wallet', path: '/root/wallet', icon: '◫', rootOnly: true },
  { id: 'wallets', label: 'Agent wallets & profit', path: '/root/wallets', icon: '◈', rootOnly: true },
  { id: 'withdrawals', label: 'Withdrawal review', path: '/root/withdrawals', icon: '⇧' },
  { id: 'bookingPayments', label: 'Booking & buying payments', path: '/root/booking-payments', icon: '¤', rootOnly: true },
  { id: 'privileges', label: 'Staff privileges', path: '/root/privileges', icon: '♜', rootOnly: true },
  { id: 'accounts', label: 'Account config', path: '/root/accounts', icon: '♧', rootOnly: true },
  { id: 'sms', label: 'SMS & OTP', path: '/root/sms', icon: '✉', rootOnly: true },
  { id: 'otpTest', label: 'OTP test', path: '/root/otp-test', icon: '✓', rootOnly: true },
  { id: 'users', label: 'Users & admins', path: '/root/users', icon: '♙', rootOnly: true },
]

const listingAccessCategories = [
  { label: 'Home Buy', lockKey: 'listingLockHomeBuy', feeKey: 'listingViewFeeHomeBuy' },
  { label: 'Home Rent', lockKey: 'listingLockHomeRent', feeKey: 'listingViewFeeHomeRent' },
  { label: 'Room Book', lockKey: 'listingLockRoomBook', feeKey: 'listingViewFeeRoomBook' },
]

const publicSiteTabs = [
  ['showNavExplore', 'Explore properties'],
  ['showNavBuy', 'Buy a home'],
  ['showNavRent', 'Rent a home'],
  ['showNavRoom', 'Book a room'],
  ['showNavAllMarket', 'All Market'],
  ['showNavFavorites', 'Saved properties'],
  ['showNavInquiries', 'My inquiries'],
  ['showNavServices', 'Services'],
  ['showNavHowItWorks', 'How it works'],
  ['showNavListProperty', 'List a property'],
]

const rootPageSize = 10
const analysisPageSize = 10
const rootPendingCountTabs = new Set([
  'providers',
  'purchases',
  'bidRequests',
  'deposits',
  'payments',
  'withdrawals',
])

function localDateInputValue(date = new Date()) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

function rootTabPermission(tab) {
  if (tab.id === 'supportChat') return 'messages'
  if (tab.id === 'withdrawals') return 'deposits'
  return tab.id
}

function RootCount({ count, pending = false }) {
  if (!Number(count)) return null
  return (
    <span className={`root-nav-count${pending ? ' root-nav-count-pending' : ''}`}>
      {Number(count) > 99 ? '99+' : count}
    </span>
  )
}

function readImageAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('Could not read the selected image.'))
    reader.readAsDataURL(file)
  })
}

function RootPagination({ page, pageCount, onPageChange, label }) {
  if (pageCount <= 1) return null
  return (
    <nav className="root-pagination" aria-label={label}>
      <button type="button" disabled={page === 1} onClick={() => onPageChange(page - 1)}>← Previous</button>
      <span>Page {page} of {pageCount}</span>
      <button type="button" disabled={page === pageCount} onClick={() => onPageChange(page + 1)}>Next →</button>
    </nav>
  )
}

async function rootRequest(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  })
  const result = await response.json().catch(() => ({}))
  if (!response.ok) {
    const error = new Error(result.error || `Request failed (${response.status}).`)
    error.status = response.status
    throw error
  }

  return result
}

function rootIdentifier(user) {
  return user.email || user.username || user.phone || 'Administrator'
}

function RootAuth({ onAuthenticated }) {
  const siteSettings = useSiteSettings()
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setFormError('')
    setBusy(true)
    const values = Object.fromEntries(new FormData(event.currentTarget))

    try {
      const result = await rootRequest('/api/root/login', {
        method: 'POST',
        body: JSON.stringify(values),
      })
      onAuthenticated(result.user)
    } catch (error) {
      setFormError(error.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="root-auth-screen">
      <form className="root-auth-card" onSubmit={handleSubmit}>
        <div className="root-mark">RP</div>
        <p className="root-eyebrow">{siteSettings.brandName || 'REDSEA PROPERTY'} · SECURE AREA</p>
        <h1>Root Portal sign in</h1>
        <p className="root-muted">Sign in with the administrator login configured on the server.</p>
        <label className="root-field">
          <span>Administrator login</span>
          <input
            name="identifier"
            autoComplete="username"
            placeholder="Configured administrator login"
            required
          />
        </label>
        <label className="root-field">
          <span>Password</span>
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            required
          />
        </label>
        {formError && <p className="root-alert root-alert-error" role="alert">{formError}</p>}
        <button className="root-primary-button" type="submit" disabled={busy}>
          {busy ? 'Please wait…' : 'Sign in'}
        </button>
        <a className="root-back-link" href="/">← Back to {siteSettings.brandName || 'REDSEA PROPERTY'}</a>
      </form>
    </main>
  )
}

function RootLayout({ user, activeTab, onLogout, children }) {
  const siteSettings = useSiteSettings()
  const visibleTabs = rootTabs.filter(tab => user.role === 'root'
    || (!tab.rootOnly && Array.isArray(user.permissions) && user.permissions.includes(rootTabPermission(tab))))
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [globalSearch, setGlobalSearch] = useState(() => searchParams.get('q') || '')
  const [counts, setCounts] = useState({})
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false)

  useEffect(() => {
    setGlobalSearch(searchParams.get('q') || '')
  }, [searchParams])

  useEffect(() => {
    let active = true
    let inFlight = false
    const refresh = async () => {
      if (inFlight) return
      inFlight = true
      try {
        const result = await rootRequest('/api/root/nav-counts')
        if (active) setCounts(result.counts || {})
      } catch (error) {
        if (active) console.error('Could not load root navigation counts:', error)
      } finally {
        inFlight = false
      }
    }
    refresh()
    const timer = window.setInterval(refresh, 10000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [user.id, user.role])

  useEffect(() => {
    setMobileMoreOpen(false)
    if (!['dashboard', 'providers', 'purchases', 'bidRequests', 'deposits', 'payments', 'bookings', 'withdrawals', 'listedByAgent'].includes(activeTab)) return undefined
    let active = true
    rootRequest('/api/root/nav-read', {
      method: 'POST',
      body: JSON.stringify({ tab: activeTab }),
    }).catch(error => {
      if (active) console.error(`Could not mark ${activeTab} as read:`, error)
    })
    return () => { active = false }
  }, [activeTab])

  const primaryTabs = visibleTabs.filter(tab => ['dashboard', 'supportChat', 'purchases', 'bidRequests', 'deposits'].includes(tab.id))
  const moreTabs = visibleTabs.filter(tab => !primaryTabs.includes(tab))

  return (
    <div className="root-shell">
      <aside className="root-sidebar">
        <a href="/root/dashboard" className="root-brand">
          {siteSettings.brandLogoData
            ? <img className="root-mark" src={siteSettings.brandLogoData} alt="" />
            : <span className="root-mark">RP</span>}
          <span>
            <strong>Root Portal</strong>
            <small>{siteSettings.brandName || 'REDSEA PROPERTY'}</small>
          </span>
        </a>
        <nav className="root-navigation" aria-label="Root portal">
          {visibleTabs.map(tab => (
            <NavLink
              key={tab.id}
              to={tab.path}
              className={({ isActive }) => `root-nav-link${isActive || activeTab === tab.id ? ' active' : ''}`}
            >
              <span aria-hidden="true">{tab.icon}</span>
              {tab.label}
              <RootCount count={counts[tab.id]} pending={rootPendingCountTabs.has(tab.id) && Number(counts[tab.id]) > 0} />
            </NavLink>
          ))}
        </nav>
        <div className="root-sidebar-footer">
          <span className="root-user-email">{rootIdentifier(user)}</span>
          <button className="root-logout-button" onClick={onLogout}>Sign out</button>
          <a href="/">View website ↗</a>
        </div>
      </aside>
      <main className="root-main">
        <header className="root-topbar">
          <div>
            <p className="root-eyebrow">ADMINISTRATION</p>
            <h1>{rootTabs.find(tab => tab.id === activeTab)?.label || 'Dashboard'}</h1>
          </div>
          <form className="root-global-search" onSubmit={event => {
            event.preventDefault()
            const query = globalSearch.trim()
            navigate(query ? `/root/search?q=${encodeURIComponent(query)}` : '/root/search')
          }}>
            <input value={globalSearch} onChange={event => setGlobalSearch(event.target.value)} placeholder="Search accessible portal content..." aria-label="Global root search" />
            <button type="submit">Search</button>
          </form>
          <span className="root-role">{user.role === 'root' ? 'Root administrator' : 'Administrator'}</span>
        </header>
        <div className="root-content">{children}</div>
      </main>
      <nav className="root-mobile-nav" aria-label="Root portal navigation">
        {primaryTabs.map(tab => (
          <NavLink
            key={tab.id}
            to={tab.path}
            aria-label={tab.label}
            className={({ isActive }) => `root-mobile-nav-link${isActive || activeTab === tab.id ? ' active' : ''}`}
          >
            <span aria-hidden="true">{tab.icon}</span>
            <small>{tab.id === 'supportChat' ? 'Chat' : tab.id === 'purchases' ? 'Bookings' : tab.id === 'bidRequests' ? 'Bids' : tab.id === 'deposits' ? 'Deposits' : tab.label}</small>
            <RootCount count={counts[tab.id]} pending={rootPendingCountTabs.has(tab.id) && Number(counts[tab.id]) > 0} />
          </NavLink>
        ))}
        <button
          type="button"
          className={`root-mobile-nav-link${mobileMoreOpen ? ' active' : ''}`}
          aria-expanded={mobileMoreOpen}
          onClick={() => setMobileMoreOpen(open => !open)}
        >
          <span aria-hidden="true">•••</span><small>More</small>
        </button>
        {mobileMoreOpen && (
          <div className="root-mobile-more-menu">
            {moreTabs.map(tab => (
              <NavLink key={tab.id} to={tab.path} onClick={() => setMobileMoreOpen(false)}>
                <span aria-hidden="true">{tab.icon}</span>
                {tab.label}
                <RootCount count={counts[tab.id]} />
              </NavLink>
            ))}
          </div>
        )}
      </nav>
    </div>
  )
}

function DashboardTab({ isRoot }) {
  const [stats, setStats] = useState(null)
  const [error, setError] = useState('')
  const [analysis, setAnalysis] = useState(null)
  const [analysisFrom, setAnalysisFrom] = useState('')
  const [analysisTo, setAnalysisTo] = useState('')
  const [analysisRefresh, setAnalysisRefresh] = useState(0)
  const [analysisLoading, setAnalysisLoading] = useState(false)
  const [analysisError, setAnalysisError] = useState('')
  const [analysisPages, setAnalysisPages] = useState({})

  useEffect(() => {
    let active = true
    let inFlight = false
    const refresh = async () => {
      if (inFlight) return
      inFlight = true
      try {
        const result = await rootRequest('/api/root/dashboard')
        if (active) {
          setStats(result.stats)
          setError('')
        }
      } catch (requestError) {
        if (active) setError(requestError.message)
      } finally {
        inFlight = false
      }
    }
    refresh()
    const timer = window.setInterval(refresh, 30000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [])

  useEffect(() => {
    if (!isRoot) return undefined
    let active = true
    const loadAnalysis = async () => {
      setAnalysisLoading(true)
      setAnalysisError('')
      try {
        const params = new URLSearchParams()
        if (analysisFrom) params.set('from', analysisFrom)
        if (analysisTo) params.set('to', analysisTo)
        const result = await rootRequest(`/api/root/analytics?${params.toString()}`)
        if (active) setAnalysis(result)
      } catch (requestError) {
        if (active) setAnalysisError(requestError.message)
      } finally {
        if (active) setAnalysisLoading(false)
      }
    }
    loadAnalysis()
    return () => { active = false }
  }, [analysisFrom, analysisRefresh, analysisTo, isRoot])

  useEffect(() => {
    setAnalysisPages({})
  }, [analysisFrom, analysisRefresh, analysisTo])

  if (error) return <p className="root-alert root-alert-error">{error}</p>
  if (!stats) return <p className="root-muted">Loading dashboard…</p>

  const cards = [
    { label: 'Bookings & purchases', value: stats.marketplaceOrders, detail: `${Number(stats.marketplaceOrderValue).toLocaleString()} ETB confirmed value` },
    { label: 'Paid booking & buying', value: stats.bookingBuyingPaidCount, detail: `${Number(stats.bookingBuyingPaidAmount).toLocaleString()} ETB accepted` },
    { label: 'Contact messages', value: stats.contacts, detail: `${stats.unreadContacts} unread` },
    { label: 'Provider reviews', value: stats.pendingProviders, detail: `${stats.providers} applications` },
    { label: 'Marketplace requests', value: stats.purchaseRequests, detail: `${stats.pendingPurchaseRequests} pending` },
    { label: 'Online customers', value: stats.onlineCustomers, detail: 'Active in the last 30 seconds' },
    { label: 'Online agents / providers', value: stats.onlineAgents, detail: 'Active in the last 30 seconds' },
    { label: 'Online staff', value: stats.onlineStaff, detail: 'Active in the last 30 seconds' },
  ]

  function getAnalysisPage(key, rows) {
    const pageCount = Math.ceil(rows.length / analysisPageSize)
    const requestedPage = analysisPages[key] || 1
    const page = Math.min(requestedPage, Math.max(1, pageCount))
    return {
      page,
      pageCount,
      rows: rows.slice((page - 1) * analysisPageSize, page * analysisPageSize),
    }
  }

  function setAnalysisPage(key, page) {
    setAnalysisPages(current => ({ ...current, [key]: page }))
  }

  const agentAnalysis = getAnalysisPage('agents', analysis?.agents || [])
  const appointmentAnalysis = getAnalysisPage('appointments', analysis?.appointmentRequests || [])
  const visitorRoleAnalysis = getAnalysisPage('visitorRoles', analysis?.visitorRoles || [])
  const orderCategoryAnalysis = getAnalysisPage('orderCategories', analysis?.orderCategories || [])
  const requestDetailAnalysis = getAnalysisPage('requestDetails', analysis?.requestDetails || [])
  const listingCountAnalysis = getAnalysisPage('listingCounts', analysis?.listingCounts || [])
  const listingProductAnalysis = getAnalysisPage('listingProducts', analysis?.listingProducts || [])

  return (
    <section className="root-section">
      <div className="root-section-heading">
        <div>
          <h2>Overview</h2>
          <p>Current activity across your website.</p>
        </div>
      </div>
      <div className="root-stat-grid">
        {cards.map(card => (
          <article className="root-stat-card" key={card.label}>
            <span>{card.label}</span>
            <strong>{card.value}</strong>
            <small>{card.detail}</small>
          </article>
        ))}
      </div>
      {isRoot && (
        <section className="root-panel root-dashboard-analysis">
          <div className="root-section-heading">
            <div>
              <h2>Orders and marketplace analysis</h2>
              <p>Filter confirmed bookings, purchases, and published product activity by date.</p>
            </div>
            <button className="root-secondary-button" type="button" onClick={() => setAnalysisRefresh(value => value + 1)}>
              Refresh analysis
            </button>
          </div>
          <div className="root-grid root-grid-2">
            <label className="root-field">
              <span>From</span>
              <input type="date" value={analysisFrom} onChange={event => setAnalysisFrom(event.target.value)} />
            </label>
            <label className="root-field">
              <span>To</span>
              <input type="date" value={analysisTo} onChange={event => setAnalysisTo(event.target.value)} />
            </label>
          </div>
          <button className="root-secondary-button" type="button" onClick={() => {
            setAnalysisFrom('')
            setAnalysisTo('')
          }}>All time</button>
          {analysisError && <p className="root-alert root-alert-error" role="alert">{analysisError}</p>}
          {analysisLoading && !analysis ? (
            <p className="root-muted" role="status">Loading marketplace analysis…</p>
          ) : analysis && (
            <>
              <div className="root-stat-grid root-analytics-stats">
                <article className="root-stat-card"><span>Requests in period</span><strong>{Number(analysis.orderSummary.requests).toLocaleString()}</strong></article>
                <article className="root-stat-card"><span>Booked / purchased</span><strong>{Number(analysis.orderSummary.orders).toLocaleString()}</strong></article>
                <article className="root-stat-card"><span>Pending requests</span><strong>{Number(analysis.orderSummary.pending).toLocaleString()}</strong></article>
                <article className="root-stat-card"><span>Confirmed order value</span><strong>{Number(analysis.orderSummary.orderValue).toLocaleString()} ETB</strong></article>
              </div>
              <h3>Webapp profit analysis</h3>
              <div className="root-stat-grid root-analytics-stats">
                <article className="root-stat-card"><span>Website profit</span><strong>{Number(analysis.summary?.websiteProfit || 0).toLocaleString()} ETB</strong></article>
                <article className="root-stat-card"><span>View paid amount</span><strong>{Number(analysis.summary?.viewRevenue || 0).toLocaleString()} ETB</strong></article>
                <article className="root-stat-card"><span>Booking / buying paid amount</span><strong>{Number(analysis.summary?.bookingBuyingRevenue || 0).toLocaleString()} ETB</strong></article>
                <article className="root-stat-card"><span>View agent sharing</span><strong>{Number(analysis.summary?.viewProviderShare || 0).toLocaleString()} ETB</strong></article>
                <article className="root-stat-card"><span>Booking / buying agent sharing</span><strong>{Number(analysis.summary?.transactionProviderShare || 0).toLocaleString()} ETB</strong></article>
                <article className="root-stat-card"><span>Website view profit</span><strong>{Number(analysis.summary?.websiteViewProfit || 0).toLocaleString()} ETB</strong></article>
                <article className="root-stat-card"><span>Website booking / buying profit</span><strong>{Number(analysis.summary?.websiteBookingBuyingProfit || 0).toLocaleString()} ETB</strong></article>
              </div>
              <h3>Agent profit by view and booking / buying</h3>
              <div className="root-table-wrap">
                <table className="root-table">
                  <thead><tr><th>Agent / provider</th><th>Phone</th><th>View profit</th><th>Booking / buying profit</th><th>Total profit</th></tr></thead>
                  <tbody>{agentAnalysis.rows.map(agent => (
                    <tr key={agent.id}>
                      <td>{agent.fullName}</td>
                      <td>{agent.phone}</td>
                      <td>{Number(agent.viewProfit).toLocaleString()} ETB</td>
                      <td>{Number(agent.transactionProfit).toLocaleString()} ETB</td>
                      <td>{Number(agent.totalProfit).toLocaleString()} ETB</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
              <RootPagination page={agentAnalysis.page} pageCount={agentAnalysis.pageCount} onPageChange={page => setAnalysisPage('agents', page)} label="Agent profit analysis pagination" />
              <h3>Appointment / visit requests</h3>
              <div className="root-stat-grid root-analytics-stats">
                <article className="root-stat-card"><span>Appointment requests</span><strong>{Number(analysis.appointmentSummary?.requests || 0).toLocaleString()}</strong></article>
                <article className="root-stat-card"><span>Pending appointments</span><strong>{Number(analysis.appointmentSummary?.pending || 0).toLocaleString()}</strong></article>
                <article className="root-stat-card"><span>Confirmed appointments</span><strong>{Number(analysis.appointmentSummary?.confirmed || 0).toLocaleString()}</strong></article>
                <article className="root-stat-card"><span>Completed visits</span><strong>{Number(analysis.appointmentSummary?.completed || 0).toLocaleString()}</strong></article>
              </div>
              <div className="root-table-wrap">
                <table className="root-table">
                  <thead><tr><th>Agent / provider</th><th>Customer</th><th>Product / listing</th><th>Category</th><th>Date</th><th>Time</th><th>Status</th></tr></thead>
                  <tbody>{appointmentAnalysis.rows.map(item => (
                    <tr key={item.id}>
                      <td>{item.agentName}</td>
                      <td>{item.customerName}</td>
                      <td>{item.listingTitle}</td>
                      <td>{item.category}</td>
                      <td>{item.appointmentDate}</td>
                      <td>{item.appointmentTime || 'Not provided'}</td>
                      <td>{item.status}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
              <RootPagination page={appointmentAnalysis.page} pageCount={appointmentAnalysis.pageCount} onPageChange={page => setAnalysisPage('appointments', page)} label="Appointment requests analysis pagination" />
              <h3>Visited users and webapp activity</h3>
              <div className="root-stat-grid root-analytics-stats">
                <article className="root-stat-card"><span>Visitors in period</span><strong>{Number(analysis.visitorSummary?.visitors || 0).toLocaleString()}</strong></article>
                <article className="root-stat-card"><span>Total visits</span><strong>{Number(analysis.visitorSummary?.visits || 0).toLocaleString()}</strong></article>
                <article className="root-stat-card"><span>Customers</span><strong>{Number(analysis.visitorSummary?.customers || 0).toLocaleString()}</strong></article>
                <article className="root-stat-card"><span>Agents / providers</span><strong>{Number(analysis.visitorSummary?.agents || 0).toLocaleString()}</strong></article>
                <article className="root-stat-card"><span>Guest visitors</span><strong>{Number(analysis.visitorSummary?.guests || 0).toLocaleString()}</strong></article>
              </div>
              <div className="root-table-wrap">
                <table className="root-table">
                  <thead><tr><th>Visitor type</th><th>Unique visitors</th><th>Visits</th></tr></thead>
                  <tbody>{visitorRoleAnalysis.rows.map(item => (
                    <tr key={item.role}><td>{item.role}</td><td>{Number(item.visitors).toLocaleString()}</td><td>{Number(item.visits).toLocaleString()}</td></tr>
                  ))}</tbody>
                </table>
              </div>
              <RootPagination page={visitorRoleAnalysis.page} pageCount={visitorRoleAnalysis.pageCount} onPageChange={page => setAnalysisPage('visitorRoles', page)} label="Visited user roles pagination" />
              <h3>Bookings and purchases by category</h3>
              <div className="root-table-wrap">
                <table className="root-table">
                  <thead><tr><th>Category</th><th>Requests</th><th>Pending</th><th>Booked / purchased</th><th>Confirmed value</th></tr></thead>
                  <tbody>{orderCategoryAnalysis.rows.map(item => (
                    <tr key={item.category}>
                      <td>{item.category}</td>
                      <td>{Number(item.requests).toLocaleString()}</td>
                      <td>{Number(item.pending).toLocaleString()}</td>
                      <td>{Number(item.orders).toLocaleString()}</td>
                      <td>{Number(item.orderValue).toLocaleString()} ETB</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
              <RootPagination page={orderCategoryAnalysis.page} pageCount={orderCategoryAnalysis.pageCount} onPageChange={page => setAnalysisPage('orderCategories', page)} label="Bookings and purchases by category pagination" />
              <h3>All customer requests and agent listings</h3>
              <div className="root-table-wrap">
                <table className="root-table">
                  <thead><tr><th>Agent / provider</th><th>Agent phone</th><th>Customer</th><th>Customer phone</th><th>Product / listing</th><th>Category</th><th>Address / location</th><th>Quantity</th><th>Total</th><th>Status</th><th>Action</th></tr></thead>
                  <tbody>{requestDetailAnalysis.rows.map(item => (
                    <tr key={item.id}>
                      <td>{item.agentName || 'Agent not provided'}</td>
                      <td>{item.agentPhone || 'Phone not provided'}</td>
                      <td>{item.customerName}</td>
                      <td><a href={`tel:${item.customerPhone}`}>{item.customerPhone}</a></td>
                      <td>{item.listingTitle}<br /><small>{item.propertyType || 'Type not provided'}</small></td>
                      <td>{item.category}</td>
                      <td>{item.deliveryAddress || 'Address not provided'}<br /><small>{item.deliveryPhone || 'Phone not provided'}</small></td>
                      <td>{Number(item.quantity).toLocaleString()} {item.unit}</td>
                      <td>{Number(item.totalPrice).toLocaleString()} ETB</td>
                      <td>{item.status}</td>
                      <td><a className="root-secondary-button" href="/root/purchases">Open / action</a></td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
              <RootPagination page={requestDetailAnalysis.page} pageCount={requestDetailAnalysis.pageCount} onPageChange={page => setAnalysisPage('requestDetails', page)} label="Customer requests analysis pagination" />
              <h3>Published market products by category</h3>
              <div className="root-table-wrap">
                <table className="root-table">
                  <thead><tr><th>Category</th><th>New listings</th><th>Currently published</th></tr></thead>
                  <tbody>{listingCountAnalysis.rows.map(item => (
                    <tr key={item.category}>
                      <td>{item.category}</td>
                      <td>{Number(item.total).toLocaleString()}</td>
                      <td>{Number(item.published).toLocaleString()}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
              <RootPagination page={listingCountAnalysis.page} pageCount={listingCountAnalysis.pageCount} onPageChange={page => setAnalysisPage('listingCounts', page)} label="Published market products pagination" />
              <h3>Agent listed products and activity in period</h3>
              <div className="root-table-wrap">
                <table className="root-table">
                  <thead><tr><th>Product / listing</th><th>Category</th><th>Agent / provider</th><th>Agent phone</th><th>Views</th><th>Requests</th><th>Orders</th><th>Order value</th></tr></thead>
                  <tbody>{listingProductAnalysis.rows.map(item => (
                    <tr key={item.id}>
                      <td>{item.title}</td>
                      <td>{item.category}</td>
                      <td>{item.providerName}</td>
                      <td>{item.providerPhone || 'Phone not provided'}</td>
                      <td>{Number(item.views).toLocaleString()}</td>
                      <td>{Number(item.requests).toLocaleString()}</td>
                      <td>{Number(item.orders).toLocaleString()}</td>
                      <td>{Number(item.orderValue).toLocaleString()} ETB</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
              <RootPagination page={listingProductAnalysis.page} pageCount={listingProductAnalysis.pageCount} onPageChange={page => setAnalysisPage('listingProducts', page)} label="Agent listed products pagination" />
              {analysisLoading && <p className="root-muted" role="status">Updating analysis…</p>}
            </>
          )}
        </section>
      )}
      <div className="root-hint">
        <strong>Quick start</strong>
        <span>Use the sidebar tabs to update the website, review messages, and manage property inquiries.</span>
      </div>
    </section>
  )
}

const defaultAssistantSettings = {
  mode: 'website',
  provider: 'openai',
  model: '',
  savedApiKeyConfigured: false,
  environmentKeyConfigured: false,
  apiKeyConfigured: false,
  encryptionReady: false,
}

function AssistantSettingsPanel({ isRoot }) {
  const [settings, setSettings] = useState(defaultAssistantSettings)
  const [apiKey, setApiKey] = useState('')
  const [clearApiKey, setClearApiKey] = useState(false)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    if (!isRoot) {
      setLoading(false)
      return
    }
    let active = true
    rootRequest('/api/root/assistant-settings')
      .then(result => {
        if (active) setSettings(result.settings)
      })
      .catch(requestError => {
        if (active) setError(requestError.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [isRoot])

  function updateField(event) {
    setSettings(current => ({ ...current, [event.target.name]: event.target.value }))
  }

  async function saveSettings() {
    const result = await rootRequest('/api/root/assistant-settings', {
      method: 'PUT',
      body: JSON.stringify({
        mode: settings.mode,
        provider: settings.provider,
        model: settings.model,
        apiKey,
        clearApiKey,
      }),
    })
    setSettings(result.settings)
    setApiKey('')
    setClearApiKey(false)
    return result.settings
  }

  async function handleSave(event) {
    event.preventDefault()
    setError('')
    setNotice('')
    setBusy(true)
    try {
      await saveSettings()
      setNotice('AI assistant settings saved.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  async function handleTest() {
    setError('')
    setNotice('')
    setBusy(true)
    try {
      await saveSettings()
      await rootRequest('/api/root/assistant-settings/test', { method: 'POST' })
      setNotice('AI provider connection successful.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  if (!isRoot) {
    return (
      <section className="root-panel root-assistant-settings">
        <h2>AI Assistant settings</h2>
        <p>Only the root administrator can configure AI providers or credentials.</p>
      </section>
    )
  }

  return (
    <section className="root-panel root-assistant-settings">
      <div className="root-section-heading">
        <div>
          <h2>AI Assistant settings</h2>
          <p>Choose website-only answers or connect an AI provider with current website data.</p>
        </div>
      </div>
      {loading ? (
        <p className="root-muted" role="status">Loading assistant settings…</p>
      ) : (
        <form className="root-assistant-settings-form" onSubmit={handleSave}>
          <div className="root-settings-grid">
            <label className="root-field">
              <span>Assistant mode</span>
              <select name="mode" value={settings.mode} onChange={updateField}>
                <option value="website">Website knowledge only</option>
                <option value="api">AI provider API</option>
              </select>
              <small>Website mode uses live listings and site settings without an external AI request.</small>
            </label>
            <label className="root-field">
              <span>AI provider</span>
              <select
                name="provider"
                value={settings.provider}
                onChange={event => {
                  setSettings(current => ({
                    ...current,
                    provider: event.target.value,
                    model: '',
                    ...(current.providerKeys?.[event.target.value] || {
                      savedApiKeyConfigured: false,
                      environmentKeyConfigured: false,
                      apiKeyConfigured: false,
                    }),
                  }))
                }}
              >
                <option value="openai">OpenAI</option>
                <option value="gemini">Google Gemini</option>
                <option value="anthropic">Anthropic</option>
              </select>
            </label>
            <label className="root-field">
              <span>Provider model</span>
              <input
                name="model"
                value={settings.model}
                onChange={updateField}
                maxLength={120}
                placeholder="Use provider default"
              />
              <small>Leave blank to use the provider’s configured default model.</small>
            </label>
            <label className="root-field">
              <span>API key</span>
              <input
                type="password"
                autoComplete="new-password"
                value={apiKey}
                onChange={event => {
                  setApiKey(event.target.value)
                  if (event.target.value) setClearApiKey(false)
                }}
                maxLength={500}
                placeholder={settings.savedApiKeyConfigured ? 'Saved securely; enter a new key to replace' : 'Enter the selected provider key'}
              />
              <small>Keys are encrypted on the server and never sent back to this page.</small>
            </label>
          </div>
          {settings.savedApiKeyConfigured && (
            <label className="root-assistant-clear-key">
              <input type="checkbox" checked={clearApiKey} onChange={event => setClearApiKey(event.target.checked)} />
              Remove saved provider API key
            </label>
          )}
          {!settings.encryptionReady && (
            <p className="root-alert root-alert-error">
              Configure AI_SETTINGS_ENCRYPTION_KEY on the server (at least 32 characters) before saving a provider API key.
            </p>
          )}
          <p className="root-assistant-key-status" role="status">
            {settings.apiKeyConfigured
              ? `A ${settings.provider} API key is configured${settings.environmentKeyConfigured ? ' on the server or in secure settings' : ''}.`
              : 'No API key is configured. Website knowledge mode remains available.'}
          </p>
          {error && <p className="root-alert root-alert-error" role="alert">{error}</p>}
          {notice && <p className="root-inline-notice" role="status">{notice}</p>}
          <div className="root-form-actions root-assistant-actions">
            {settings.mode === 'api' && (
              <button className="root-secondary-button" type="button" onClick={handleTest} disabled={busy}>
                {busy ? 'Testing…' : 'Save & test connection'}
              </button>
            )}
            <button className="root-primary-button" type="submit" disabled={busy}>
              {busy ? 'Saving…' : 'Save AI settings'}
            </button>
          </div>
        </form>
      )}
    </section>
  )
}

function ListingImageStyleTab() {
  const [imageStyle, setImageStyle] = useState('original')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let active = true
    rootRequest('/api/root/settings')
      .then(result => {
        if (active) setImageStyle(result.settings.listingCardImageStyle === 'modern' ? 'modern' : 'original')
      })
      .catch(requestError => {
        if (active) setError(requestError.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [])

  async function saveStyle(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await rootRequest('/api/root/settings', {
        method: 'PUT',
        body: JSON.stringify({ listingCardImageStyle: imageStyle }),
      })
      const savedStyle = result.settings.listingCardImageStyle === 'modern' ? 'modern' : 'original'
      setImageStyle(savedStyle)
      window.dispatchEvent(new CustomEvent('redsea-property:settings-updated', { detail: result.settings }))
      setNotice('Listing image style saved.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const previewCategories = [
    { category: 'Home Buy', label: 'House / condominium' },
    { category: 'Room Book', label: 'Room / suite' },
    { category: 'T-shirts', label: 'Fashion / T-shirt' },
    { category: 'Electronics', label: 'Electronics' },
  ]

  return (
    <section className="root-section">
      <div className="root-section-heading">
        <div>
          <h2>Listing image style</h2>
          <p>Choose the preview image used on locked listing cards.</p>
        </div>
      </div>
      <form className="root-panel root-image-style-panel" onSubmit={saveStyle}>
        <p className="root-muted">
          Modern uses category-matched Unsplash stock photos on locked cards. Once a customer unlocks a listing,
          the detail view uses the agent’s uploaded photos. Original keeps the current image behavior.
          Stock photos load from the internet and are not saved to listing records.
        </p>
        {loading ? <p className="root-muted" role="status">Loading image settings…</p> : (
          <>
            <div className="root-image-style-options">
              <label className={`root-image-style-option${imageStyle === 'original' ? ' selected' : ''}`}>
                <input
                  type="radio"
                  name="listingCardImageStyle"
                  value="original"
                  checked={imageStyle === 'original'}
                  onChange={() => setImageStyle('original')}
                />
                <span>
                  <strong>Original images</strong>
                  <small>Keep the current agent-image behavior on cards and details.</small>
                </span>
              </label>
              <label className={`root-image-style-option${imageStyle === 'modern' ? ' selected' : ''}`}>
                <input
                  type="radio"
                  name="listingCardImageStyle"
                  value="modern"
                  checked={imageStyle === 'modern'}
                  onChange={() => setImageStyle('modern')}
                />
                <span>
                  <strong>Modern stock previews</strong>
                  <small>Show a category-specific stock image until the listing is unlocked.</small>
                </span>
              </label>
            </div>
            {imageStyle === 'modern' && (
              <div className="root-image-style-previews" aria-label="Modern image examples">
                {previewCategories.map(item => {
                  const image = getListingStockImage(item.category)
                  return (
                    <article key={item.category}>
                      <img src={image.src} alt={image.alt} loading="lazy" />
                      <span>{item.label}</span>
                    </article>
                  )
                })}
              </div>
            )}
          </>
        )}
        {error && <p className="root-alert root-alert-error" role="alert">{error}</p>}
        {notice && <p className="root-inline-notice" role="status">{notice}</p>}
        <button className="root-primary-button" type="submit" disabled={loading || busy}>
          {busy ? 'Saving…' : 'Save image style'}
        </button>
      </form>
    </section>
  )
}

function ListingPromotionsTab() {
  const [settings, setSettings] = useState({
    listingTickerEnabled: false,
    listingBannerEnabled: false,
    listingPopupEnabled: false,
    listingPromotionDurationMinutes: 15,
    listingPromotionSource: 'random',
  })
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let active = true
    rootRequest('/api/root/settings')
      .then(result => {
        if (!active) return
        setSettings({
          listingTickerEnabled: result.settings.listingTickerEnabled === true || result.settings.listingTickerEnabled === 'true',
          listingBannerEnabled: result.settings.listingBannerEnabled === true || result.settings.listingBannerEnabled === 'true',
          listingPopupEnabled: result.settings.listingPopupEnabled === true || result.settings.listingPopupEnabled === 'true',
          listingPromotionDurationMinutes: Number(result.settings.listingPromotionDurationMinutes || 15),
          listingPromotionSource: ['random', 'new', 'popular'].includes(result.settings.listingPromotionSource)
            ? result.settings.listingPromotionSource
            : 'random',
        })
      })
      .catch(requestError => {
        if (active) setError(requestError.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [])

  function updateSetting(event) {
    const { name, checked, value, type } = event.target
    setSettings(current => ({
      ...current,
      [name]: type === 'checkbox' ? checked : name === 'listingPromotionDurationMinutes' ? Number(value) : value,
    }))
  }

  async function saveSettings(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await rootRequest('/api/root/settings', {
        method: 'PUT',
        body: JSON.stringify(settings),
      })
      setSettings({
        listingTickerEnabled: result.settings.listingTickerEnabled === true || result.settings.listingTickerEnabled === 'true',
        listingBannerEnabled: result.settings.listingBannerEnabled === true || result.settings.listingBannerEnabled === 'true',
        listingPopupEnabled: result.settings.listingPopupEnabled === true || result.settings.listingPopupEnabled === 'true',
        listingPromotionDurationMinutes: Number(result.settings.listingPromotionDurationMinutes || 15),
        listingPromotionSource: ['random', 'new', 'popular'].includes(result.settings.listingPromotionSource)
          ? result.settings.listingPromotionSource
          : 'random',
      })
      window.dispatchEvent(new CustomEvent('redsea-property:settings-updated', { detail: result.settings }))
      try {
        window.localStorage.setItem('redsea-property:site-settings-updated', String(Date.now()))
      } catch (storageError) {
        console.warn('Could not notify other tabs about updated site settings:', storageError)
      }
      setNotice('Listing promotion settings saved.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="root-section">
      <div className="root-section-heading">
        <div>
          <h2>Listing promotions</h2>
          <p>Show recent active listings in the public website header.</p>
        </div>
      </div>
      <form className="root-panel root-promotion-settings" onSubmit={saveSettings}>
        <p className="root-muted">
          Both promotions are off by default. The ticker scrolls listing names, categories, locations, and prices.
          The banner rotates listing photos and the same details. Turning either switch off leaves the current site layout unchanged for that feature.
        </p>
        {loading ? <p className="root-muted" role="status">Loading promotion settings…</p> : (
          <>
          <div className="root-site-tab-switches">
            <label>
              <span><strong>Scrolling listing ticker</strong><small>Continuously scroll recent active listings.</small></span>
              <input
                type="checkbox"
                name="listingTickerEnabled"
                checked={settings.listingTickerEnabled}
                onChange={updateSetting}
              />
            </label>
            <label>
              <span><strong>Sliding listing banner</strong><small>Rotate listing images, names, categories, locations, and prices.</small></span>
              <input
                type="checkbox"
                name="listingBannerEnabled"
                checked={settings.listingBannerEnabled}
                onChange={updateSetting}
              />
            </label>
            <label>
              <span><strong>Independent header promotion popup</strong><small>Show a small clickable product screen in the customer header corner.</small></span>
              <input
                type="checkbox"
                name="listingPopupEnabled"
                checked={settings.listingPopupEnabled}
                onChange={updateSetting}
              />
            </label>
          </div>
          <div className="root-settings-grid">
            <label className="root-field">
              <span>Promotion duration (minutes)</span>
              <input
                name="listingPromotionDurationMinutes"
                type="number"
                min="1"
                max="1440"
                value={settings.listingPromotionDurationMinutes}
                onChange={updateSetting}
              />
            </label>
            <label className="root-field">
              <span>Promotion listing style</span>
              <select
                name="listingPromotionSource"
                value={settings.listingPromotionSource}
                onChange={updateSetting}
              >
                <option value="random">Random listings</option>
                <option value="new">Newest listed products</option>
                <option value="popular">Popular booked / bought listings</option>
              </select>
            </label>
          </div>
          </>
        )}
        {error && <p className="root-alert root-alert-error" role="alert">{error}</p>}
        {notice && <p className="root-inline-notice" role="status">{notice}</p>}
        <button className="root-primary-button" type="submit" disabled={loading || busy}>
          {busy ? 'Saving…' : 'Save promotion settings'}
        </button>
      </form>
    </section>
  )
}

function MarketingTab() {
  const [searchParams, setSearchParams] = useSearchParams()
  const activeSection = searchParams.get('section') === 'celebrity' ? 'celebrity' : 'listings'

  return (
    <section className="root-section">
      <nav className="root-subtabs" aria-label="Marketing sections">
        <button
          type="button"
          className={activeSection === 'listings' ? 'active' : ''}
          aria-current={activeSection === 'listings' ? 'page' : undefined}
          onClick={() => setSearchParams({ section: 'listings' })}
        >
          Listing promotions
        </button>
        <button
          type="button"
          className={activeSection === 'celebrity' ? 'active' : ''}
          aria-current={activeSection === 'celebrity' ? 'page' : undefined}
          onClick={() => setSearchParams({ section: 'celebrity' })}
        >
          Celebrity promotion
        </button>
      </nav>
      {activeSection === 'celebrity' ? <CelebrityPromotionTab /> : <ListingPromotionsTab />}
    </section>
  )
}

function SettingsTab({ isRoot, controlPanel = false }) {
  const settings = useSiteSettings()
  const [form, setForm] = useState(settings)
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const formDirtyRef = useRef(false)

  useEffect(() => {
    if (!formDirtyRef.current) setForm(settings)
  }, [settings])

  function updateField(event) {
    const { name, value, checked, type } = event.target
    formDirtyRef.current = true
    setForm(current => ({ ...current, [name]: type === 'checkbox' ? checked : value }))
  }

  async function updateImage(event, settingName) {
    const input = event.currentTarget
    const file = input.files?.[0]
    input.value = ''
    if (!file) return
    const acceptedTypes = ['image/png', 'image/jpeg', 'image/webp']
    if (!acceptedTypes.includes(file.type) || file.size > 400 * 1024) {
      setNotice('Choose a supported PNG, JPEG, or WebP image smaller than 400 KB.')
      return
    }
    try {
      const dataUrl = await readImageAsDataUrl(file)
      formDirtyRef.current = true
      setForm(current => ({ ...current, [settingName]: dataUrl }))
      setNotice('')
    } catch (error) {
      setNotice(error.message)
    }
  }

  function ControlPanelTab() {
    const defaultVisibility = {
      showImage: true,
      showAmount: true,
      showOwnerName: true,
      showDescription: true,
      showLocation: true,
      showPropertyType: true,
    }
    const siteSettings = useSiteSettings()
    const [settings, setSettings] = useState(siteSettings)
    const [listings, setListings] = useState([])
    const [globalVisibility, setGlobalVisibility] = useState(defaultVisibility)
    const [page, setPage] = useState(1)
    const [period, setPeriod] = useState('all')
    const [error, setError] = useState('')
    const [notice, setNotice] = useState('')
    const [busy, setBusy] = useState(false)

    const pageCount = Math.ceil(listings.length / rootPageSize)
    const visibleListings = listings.slice((page - 1) * rootPageSize, page * rootPageSize)

    async function loadControlPanel() {
      try {
        const [settingsResult, listingsResult] = await Promise.all([
          rootRequest('/api/root/settings'),
          rootRequest(`/api/root/listings?period=${period}`),
        ])
        const visibilityResult = await rootRequest('/api/root/listing-visibility')
        setSettings(settingsResult.settings)
        setListings(listingsResult.listings)
        setGlobalVisibility(visibilityResult.visibility)
        setError('')
      } catch (requestError) {
        setError(requestError.message)
      }
    }

    useEffect(() => { loadControlPanel() }, [period])

    useEffect(() => {
      setPage(current => Math.min(current, Math.max(1, Math.ceil(listings.length / rootPageSize))))
    }, [listings.length])

    function updateSetting(event) {
      const { name, value, checked, type } = event.target
      setSettings(current => ({
        ...current,
        [name]: type === 'checkbox' ? checked : value,
      }))
    }

    function updateGlobalVisibility(event) {
      const { name, checked } = event.target
      setGlobalVisibility(current => ({ ...current, [name]: checked }))
    }

    async function applyGlobalVisibility(event) {
      event.preventDefault()
      setBusy(true)
      setError('')
      setNotice('')
      try {
        const result = await rootRequest('/api/root/listing-visibility', {
          method: 'PUT',
          body: JSON.stringify(globalVisibility),
        })
        setGlobalVisibility(result.visibility)
        setListings(current => current.map(listing => ({ ...listing, ...result.visibility })))
        setNotice(`Global visibility saved and applied to ${result.updatedListings} existing listings. New listings will use these settings.`)
      } catch (requestError) {
        setError(requestError.message)
      } finally {
        setBusy(false)
      }
    }

    async function saveSettings(event) {
      event.preventDefault()
      setBusy(true)
      setError('')
      setNotice('')
      try {
        const result = await rootRequest('/api/root/settings', {
          method: 'PUT',
          body: JSON.stringify({
            listingLockEnabled: settings.listingLockEnabled === true || settings.listingLockEnabled === 'true',
            listingViewFee: settings.listingViewFee,
            ...Object.fromEntries(listingAccessCategories.map(({ lockKey, feeKey }) => [
              lockKey,
              settings[lockKey] === undefined
                ? settings.listingLockEnabled === true || settings.listingLockEnabled === 'true'
                : settings[lockKey] === true || settings[lockKey] === 'true',
            ])),
            ...Object.fromEntries(listingAccessCategories.map(({ feeKey }) => [
              feeKey,
              settings[feeKey] === undefined ? settings.listingViewFee || '0' : settings[feeKey],
            ])),
            roomBookingDepositAmount: settings.roomBookingDepositAmount || '0',
            listingUnlockDuration: settings.listingUnlockDuration || '24h',
            listingUnlockHours: settings.listingUnlockHours,
            listingUnlockSessionValue: settings.listingUnlockSessionValue || '1',
            listingUnlockSessionUnit: settings.listingUnlockSessionUnit || 'hours',
            listingUnlockWeeks: settings.listingUnlockWeeks || '1',
            listingFreeViewThreshold: settings.listingFreeViewThreshold,
            listingFreeViewCount: settings.listingFreeViewCount,
          }),
        })
        setSettings(result.settings)
        window.dispatchEvent(new CustomEvent('redsea-property:settings-updated', { detail: result.settings }))
        setNotice('Listing lock settings saved.')
      } catch (requestError) {
        setError(requestError.message)
      } finally {
        setBusy(false)
      }
    }

    async function updateVisibility(listingId, field, value) {
      setError('')
      try {
        await rootRequest(`/api/root/listings/${listingId}`, {
          method: 'PATCH',
          body: JSON.stringify({ [field]: value }),
        })
        await loadControlPanel()
      } catch (requestError) {
        setError(requestError.message)
      }
    }

    async function updateListingStatus(listingId, available) {
      setError('')
      try {
        await rootRequest(`/api/root/listings/${listingId}/available`, {
          method: 'PATCH',
          body: JSON.stringify({ available }),
        })
        setListings(current => current.map(listing => listing.id === listingId
          ? { ...listing, available }
          : listing))
      } catch (requestError) {
        setError(requestError.message)
      }
    }

    async function deleteListing(listingId) {
      if (!window.confirm('Delete this property listing permanently?')) return
      setError('')
      try {
        await rootRequest(`/api/root/listings/${listingId}/delete`, { method: 'DELETE' })
        setListings(current => current.filter(listing => listing.id !== listingId))
      } catch (requestError) {
        setError(requestError.message)
      }
    }

    async function editListing(listing) {
      const title = window.prompt('Property title', listing.title)
      if (title === null) return
      const description = window.prompt('Description', listing.description || '')
      if (description === null) return
      const price = window.prompt('Price (ETB)', String(listing.price))
      if (price === null) return
      const city = window.prompt('City / area', listing.city || '')
      if (city === null) return
      setError('')
      try {
        await rootRequest(`/api/root/listings/${listing.id}/edit`, {
          method: 'PATCH',
          body: JSON.stringify({
            category: listing.category,
            title,
            description,
            price,
            unit: listing.unit,
            city,
            country: listing.country,
            imageData: listing.imageData,
            quantity: listing.quantity,
            ownerPhone: listing.ownerPhone,
            ownerName: listing.ownerName,
            propertyType: listing.propertyType,
            customerAction: listing.customerAction || (listing.category === 'Home Rent' ? 'rent' : listing.category === 'Room Book' ? 'book' : 'buy'),
          }),
        })
        await loadControlPanel()
      } catch (requestError) {
        setError(requestError.message)
      }
    }

    const visibilityFields = [
      ['showImage', 'Image'],
      ['showAmount', 'Amount'],
      ['showOwnerName', 'Owner name'],
      ['showDescription', 'Description'],
      ['showLocation', 'Location'],
      ['showPropertyType', 'Property type'],
    ]

    return (
      <section className="root-section">
        <div className="root-section-heading">
          <div>
            <h2>Listing control panel</h2>
            <p>Control listing-card visibility and the paid detail-view system.</p>
          </div>
          <button className="root-secondary-button" onClick={loadControlPanel}>Refresh</button>
        </div>
        <label className="root-field root-period-filter">
          <span>View count period</span>
          <select value={period} onChange={event => setPeriod(event.target.value)}>
            <option value="all">All time</option>
            <option value="day">Today</option>
            <option value="week">Last 7 days</option>
            <option value="month">Last 30 days</option>
          </select>
        </label>
        {error && <p className="root-alert root-alert-error">{error}</p>}
        {notice && <p className="root-alert root-alert-success">{notice}</p>}
        <form className="root-panel root-global-visibility" onSubmit={applyGlobalVisibility}>
          <div>
            <h3>Global listing visibility</h3>
            <p>These settings apply to every current listing and are saved as the default for new listings. Individual listing switches can still be adjusted afterward. On locked customer cards, enabled fields show clearly and disabled fields appear blurred.</p>
          </div>
          <div className="root-control-switches root-global-visibility-switches">
            {visibilityFields.map(([field, label]) => (
              <label key={field}>
                <input
                  type="checkbox"
                  name={field}
                  checked={globalVisibility[field] === true}
                  onChange={updateGlobalVisibility}
                />
                <span>{label}</span>
              </label>
            ))}
          </div>
          <button className="root-primary-button" type="submit" disabled={busy}>
            {busy ? 'Applying…' : 'Apply to all listings'}
          </button>
        </form>
        <form className="root-panel root-control-settings" onSubmit={saveSettings}>
          <label className="root-control-lock">
            <input
              type="checkbox"
              name="listingLockEnabled"
              checked={settings.listingLockEnabled === true || settings.listingLockEnabled === 'true'}
              onChange={updateSetting}
            />
            <span>
              <strong>Default detail lock for other market categories</strong>
              <small>Home Buy, Home Rent, and Room Book use their separate settings below. This default applies to other categories.</small>
            </span>
          </label>
          <label className="root-field">
            <span>Default view fee for other market categories (ETB)</span>
            <input name="listingViewFee" type="number" min="0" max="1000000" step="0.01" value={settings.listingViewFee || '0'} onChange={updateSetting} required />
            <small>Used for market categories without a category-specific fee. Customers can buy reusable view credits.</small>
          </label>
          <div className="root-category-access-settings">
            <div>
              <h3>Home and room view access</h3>
              <p className="root-muted">Set locking and the separate view fee for each category. These rules also apply when customers browse All Market.</p>
            </div>
            {listingAccessCategories.map(({ label, lockKey, feeKey }) => (
              <div className="root-category-access-row" key={label}>
                <label className="root-control-lock">
                  <input
                    type="checkbox"
                    name={lockKey}
                    checked={settings[lockKey] === undefined
                      ? settings.listingLockEnabled === true || settings.listingLockEnabled === 'true'
                      : settings[lockKey] === true || settings[lockKey] === 'true'}
                    onChange={updateSetting}
                  />
                  <span><strong>{label}</strong><small>Require view access payment for this category.</small></span>
                </label>
                <label className="root-field">
                  <span>{label} view fee (ETB)</span>
                  <input
                    name={feeKey}
                    type="number"
                    min="0"
                    max="1000000"
                    step="0.01"
                    value={settings[feeKey] === undefined ? settings.listingViewFee || '0' : settings[feeKey]}
                    onChange={updateSetting}
                    required
                  />
                </label>
              </div>
            ))}
          </div>
          <label className="root-field">
            <span>Room booking deposit (ETB)</span>
            <input name="roomBookingDepositAmount" type="number" min="0" max="1000000" step="0.01" value={settings.roomBookingDepositAmount || '0'} onChange={updateSetting} required />
            <small>Fixed deposit quote per room booking. Online payment is not configured.</small>
          </label>
          <label className="root-field">
            <span>Unlock duration</span>
            <select name="listingUnlockDuration" value={settings.listingUnlockDuration || '24h'} onChange={updateSetting}>
              <option value="24h">24 hours</option>
              <option value="session">Timed session</option>
              <option value="weekly">Weekly</option>
              <option value="never">One-time view (locks when leaving)</option>
            </select>
            <small>
              {settings.listingUnlockDuration === 'never'
                ? 'One view credit is deducted when the customer opens the listing details. Access ends when they leave.'
                : settings.listingUnlockDuration === 'session'
                    ? 'One view credit is deducted when the customer opens the listing details. Access ends on exit or after the configured minutes or hours.'
                  : settings.listingUnlockDuration === 'weekly'
                      ? 'One view credit is deducted when the customer opens the listing details. Access lasts for the configured number of weeks.'
                      : 'One view credit is deducted when the customer opens the listing details. Access lasts for the configured number of hours.'}
            </small>
          </label>
          <label className="root-field">
            <span>Timed session duration</span>
            <input
              name="listingUnlockSessionValue"
              type="number"
              min="1"
              max={settings.listingUnlockSessionUnit === 'minutes' ? '10080' : '168'}
              value={settings.listingUnlockSessionValue || '1'}
              onChange={updateSetting}
              disabled={settings.listingUnlockDuration !== 'session'}
              required
            />
          </label>
          <label className="root-field">
            <span>Session duration unit</span>
            <select
              name="listingUnlockSessionUnit"
              value={settings.listingUnlockSessionUnit || 'hours'}
              onChange={updateSetting}
              disabled={settings.listingUnlockDuration !== 'session'}
            >
              <option value="minutes">Minutes</option>
              <option value="hours">Hours</option>
            </select>
          </label>
          <label className="root-field">
            <span>Unlock duration (hours)</span>
            <input
              name="listingUnlockHours"
              type="number"
              min="1"
              max="168"
              value={settings.listingUnlockHours || '24'}
              onChange={updateSetting}
              disabled={settings.listingUnlockDuration !== '24h'}
              required
            />
          </label>
          <label className="root-field">
            <span>Weekly duration (weeks)</span>
            <input
              name="listingUnlockWeeks"
              type="number"
              min="1"
              max="52"
              value={settings.listingUnlockWeeks || '1'}
              onChange={updateSetting}
              disabled={settings.listingUnlockDuration !== 'weekly'}
              required
            />
          </label>
          <label className="root-field">
            <span>Paid views before bonus</span>
            <input name="listingFreeViewThreshold" type="number" min="1" max="1000" value={settings.listingFreeViewThreshold || '10'} onChange={updateSetting} required />
          </label>
          <label className="root-field">
            <span>Free detail views per day</span>
            <input name="listingFreeViewCount" type="number" min="1" max="100" value={settings.listingFreeViewCount || '2'} onChange={updateSetting} required />
          </label>
          <button className="root-primary-button" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save control settings'}</button>
        </form>
        <div className="root-section-heading root-control-list-heading">
          <div>
            <h2>Listed property cards</h2>
            <p>Choose which information appears on each customer listing card.</p>
          </div>
        </div>
        <div className="root-control-list">
          {visibleListings.map(listing => (
            <article className="root-control-card" key={listing.id}>
              {listing.imageData?.[0] && <img src={listing.imageData[0]} alt={listing.title} />}
              <div className="root-control-card-copy">
                <strong>{listing.title}</strong>
                <span>{listing.providerName} · {listing.providerPhone}</span>
                <span>{listing.category} · {listing.city}, {listing.country}</span>
                <span>{Number(listing.price).toLocaleString()} ETB / {listing.unit}</span>
                {listing.category === 'Room Book' && (
                  <span>{listing.availableQuantity} of {listing.quantity} rooms available today</span>
                )}
                <span>Unique customers viewed {listing.viewCount || 0} · Favorites {listing.favoriteCount || 0} · Bookings {listing.bookingCount || 0}</span>
                <span className={`root-control-status ${listing.available ? 'on-air' : 'off-air'}`}>
                  {listing.available ? 'On air' : 'Off air'}
                </span>
              </div>
              <div className="root-control-switches">
                {visibilityFields.map(([field, label]) => (
                  <label key={field}>
                    <input
                      type="checkbox"
                      checked={listing[field] === true}
                      onChange={event => updateVisibility(listing.id, field, event.target.checked)}
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
              <div className="root-control-actions">
                <button type="button" className="root-secondary-button" onClick={() => editListing(listing)}>Edit</button>
                <button type="button" className="root-secondary-button" onClick={() => updateListingStatus(listing.id, !listing.available)}>
                  {listing.available ? 'Off air' : 'On air'}
                </button>
                <button type="button" className="danger-text" onClick={() => deleteListing(listing.id)}>Delete</button>
              </div>
            </article>
          ))}
          {listings.length === 0 && !error && <div className="root-empty">No property listings yet.</div>}
        </div>
        <RootPagination page={page} pageCount={pageCount} onPageChange={setPage} label="Control panel listings pagination" />
      </section>
    )
  }

  if (controlPanel) return <ControlPanelTab />

  async function handleSubmit(event) {
    event.preventDefault()
    setNotice('')
    setBusy(true)
    try {
      const payload = { ...form }
      const booleanSettingNames = [
        'maintenanceMode',
        'showPoweredBy',
        'showAppVersion',
        'listingLockEnabled',
        'showNavExplore',
        'showNavBuy',
        'showNavRent',
        'showNavRoom',
        'showNavAllMarket',
        'showNavFavorites',
        'showNavInquiries',
        'showNavServices',
        'showNavHowItWorks',
        'showNavListProperty',
      ]
      for (const name of booleanSettingNames) {
        if (payload[name] !== undefined) {
          payload[name] = payload[name] === true || payload[name] === 'true'
        }
      }
      if (!isRoot) {
        delete payload.loginStyle
        delete payload.listingCardImageStyle
      }
      delete payload.listingTickerEnabled
      delete payload.listingBannerEnabled
      delete payload.listingPopupEnabled
      delete payload.listingPromotionDurationMinutes
      delete payload.listingPromotionSource
      for (const { lockKey, feeKey } of listingAccessCategories) {
        delete payload[lockKey]
        delete payload[feeKey]
      }
      const result = await rootRequest('/api/root/settings', {
        method: 'PUT',
        body: JSON.stringify(payload),
      })
      formDirtyRef.current = false
      setForm(result.settings)
      window.dispatchEvent(new CustomEvent('redsea-property:settings-updated', { detail: result.settings }))
      try {
        window.localStorage.setItem('redsea-property:site-settings-updated', String(Date.now()))
      } catch (storageError) {
        console.warn('Could not notify other tabs about updated site settings:', storageError)
      }
      setNotice('Website settings saved.')
    } catch (error) {
      setNotice(error.message)
    } finally {
      setBusy(false)
    }
  }

  const fields = [
    ['brandName', 'Website name (optional)', 50, 'text'],
    ['footerEmail', 'Contact email (optional)', 120, 'email'],
    ['phone', 'Phone number (optional)', 40, 'text'],
    ['address', 'Address (optional)', 160, 'text'],
    ['homeTitleOne', 'Home headline 1 (optional)', 120, 'text'],
    ['homeTitleTwo', 'Home headline 2 (optional)', 120, 'text'],
    ['tagline', 'Tagline (optional)', 120, 'text'],
    ['footerDescription', 'Footer description (optional)', 1000, 'textarea'],
    ['footerQuickLinksTitle', 'Footer links heading (optional)', 80, 'text'],
    ['footerContactTitle', 'Footer contact heading (optional)', 80, 'text'],
    ['footerCopyrightText', 'Copyright line (optional)', 240, 'text'],
    ['footerQuickLinks', 'Footer links (one Label|/path per line, optional)', 3000, 'textarea'],
    ['footerSocialLinks', 'Footer social links (one Label|https://address per line, optional)', 2000, 'textarea'],
    ['poweredByText', 'Powered-by text (optional)', 120, 'text'],
    ['appVersion', 'Webapp version (optional)', 30, 'text'],
  ]

  return (
    <section className="root-section">
      <div className="root-section-heading">
        <div>
          <h2>Website settings</h2>
          <p>Changes apply to the public website after saving.</p>
        </div>
        <button
          className="root-primary-button"
          type="submit"
          form="root-site-settings-form"
          disabled={busy}
        >
          {busy ? 'Saving…' : 'Save settings'}
        </button>
      </div>
      <form id="root-site-settings-form" className="root-panel root-settings-form" onSubmit={handleSubmit}>
        <div className="root-settings-grid">
          {fields.map(([name, label, maxLength, type]) => (
            <label className="root-field" key={name}>
              <span>{label}</span>
              {type === 'textarea'
                ? (
                  <textarea
                    name={name}
                    value={form[name] || ''}
                    onChange={updateField}
                    maxLength={maxLength}
                    rows={name === 'footerDescription' ? 3 : 6}
                  />
                )
                : (
                  <input
                    name={name}
                    value={form[name] || ''}
                    onChange={updateField}
                    maxLength={maxLength}
                    type={type}
                  />
                )}
              {name === 'listingViewFee' && <small>Demo only: this fee is shown during unlock; no money is charged.</small>}
            </label>
          ))}
        </div>
        {isRoot && (
          <div className="root-settings-subsection">
            <h3>Website login and signup style</h3>
            <p>Choose the sign-in and account-creation method shown on the public login page. Phone OTP is the default.</p>
            <label className="root-field">
              <span>Login style</span>
              <select name="loginStyle" value={form.loginStyle || 'phone_otp'} onChange={updateField}>
                <option value="phone_otp">Phone number + SMS OTP (current)</option>
                <option value="phone_password">Phone / username + password</option>
                <option value="telegram_password">Telegram contact signup + phone / username password login</option>
                <option value="otp_test">Test mode — generate OTP and show it in Root OTP test</option>
              </select>
              <small>Test mode requires OTP_TEST_PHONE_ALLOWLIST in Render and shows codes only for dedicated test numbers. Phone OTP needs an enabled SMS provider. Telegram signup needs the Telegram bot and webhook configured.</small>
            </label>
          </div>
        )}
        <div className="root-settings-subsection">
          <h3>Website availability</h3>
          <p>Maintenance mode replaces the public website with a notice. Root Portal remains available so you can disable maintenance.</p>
          <div className="root-site-tab-switches">
            <label>
              <span>Enable website maintenance mode</span>
              <input
                type="checkbox"
                name="maintenanceMode"
                checked={form.maintenanceMode === true || form.maintenanceMode === 'true'}
                onChange={updateField}
              />
            </label>
          </div>
        </div>
        <div className="root-settings-subsection">
          <h3>Website logo and browser icon (optional)</h3>
          <p>Upload PNG, JPEG, or WebP images up to 400 KB. Both are optional and can be removed.</p>
          <div className="root-settings-grid">
            {[
              ['brandLogoData', 'Website logo', 'image/png,image/jpeg,image/webp'],
              ['faviconData', 'Browser favicon', 'image/png,image/jpeg,image/webp'],
            ].map(([name, label, accept]) => (
              <div className="root-image-setting" key={name}>
                <strong>{label}</strong>
                {form[name] && <img src={form[name]} alt={`${label} preview`} />}
                <label className="root-secondary-button root-image-upload">
                  Upload image
                  <input
                    type="file"
                    accept={accept}
                    onChange={event => updateImage(event, name)}
                  />
                </label>
                {form[name] && (
                  <button
                    className="root-secondary-button"
                    type="button"
                    onClick={() => {
                      formDirtyRef.current = true
                      setForm(current => ({ ...current, [name]: '' }))
                    }}
                  >
                    Remove image
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
        <div className="root-settings-subsection">
          <h3>Public website navigation</h3>
          <p>Turn each public navigation tab on or off. Hidden tabs are removed from the website menu.</p>
          <div className="root-site-tab-switches">
            {publicSiteTabs.map(([name, label]) => (
              <label key={name}>
                <span>{label}</span>
                <input
                  type="checkbox"
                  name={name}
                  checked={form[name] !== 'false' && form[name] !== false}
                  onChange={updateField}
                />
              </label>
            ))}
          </div>
        </div>
        <div className="root-site-tab-switches root-footer-switches">
          <label>
            <span>Show powered-by text in footer</span>
            <input
              type="checkbox"
              name="showPoweredBy"
              checked={form.showPoweredBy !== 'false' && form.showPoweredBy !== false}
              onChange={updateField}
            />
          </label>
          <label>
            <span>Show webapp version in footer</span>
            <input
              type="checkbox"
              name="showAppVersion"
              checked={form.showAppVersion !== 'false' && form.showAppVersion !== false}
              onChange={updateField}
            />
          </label>
        </div>
        {notice && <p className="root-inline-notice" role="status">{notice}</p>}
        <div className="root-form-actions">
          <button className="root-primary-button" type="submit" disabled={busy}>
            {busy ? 'Saving…' : 'Save settings'}
          </button>
        </div>
      </form>
      <AssistantSettingsPanel isRoot={isRoot} />
    </section>
  )
}

const defaultPaymentSettings = {
  fastPayEnabled: false,
  fastPayTransactionIdVisible: true,
  fastPayTransactionIdRequired: false,
  fastPayReceiptVisible: true,
  fastPayReceiptRequired: true,
  fastPayAccounts: [],
  paymentProviders: ETHIOPIAN_PAYMENT_PROVIDERS,
  chapaEnabled: false,
  chapaKeyConfigured: false,
  chapaSupportedMethods: CHAPA_SUPPORTED_PAYMENT_METHODS,
  encryptionReady: false,
  roomBookingDepositAmount: 0,
  activePaymentProvider: 'fastpay',
  gatewayProviders: [],
  verifyEtAutoEnabled: false,
  verifyEtConfigured: false,
  verifyEtWebhookUrl: '',
}

function AccountConfigurationTab() {
  const [settings, setSettings] = useState({
    telegramBotConfigured: false,
    telegramWebhookConfigured: false,
    telegramBotUsername: '',
    encryptionReady: false,
    publicAppUrlConfigured: false,
    testOtpModeAvailable: false,
    testOtpPhoneCount: 0,
    testOtpAllowlistError: '',
  })
  const [loginStyle, setLoginStyle] = useState('phone_otp')
  const [botToken, setBotToken] = useState('')
  const [botUsername, setBotUsername] = useState('')
  const [clearBotToken, setClearBotToken] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function load() {
    try {
      const [result, siteResult] = await Promise.all([
        rootRequest('/api/root/account-settings'),
        rootRequest('/api/root/settings'),
      ])
      setSettings(result.settings)
      setLoginStyle(siteResult.settings.loginStyle || 'phone_otp')
      setError('')
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  async function saveLoginStyle(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await rootRequest('/api/root/settings', {
        method: 'PUT',
        body: JSON.stringify({ loginStyle }),
      })
      setLoginStyle(result.settings.loginStyle || loginStyle)
      window.dispatchEvent(new CustomEvent('redsea-property:settings-updated', { detail: result.settings }))
      setNotice('Website login and signup style saved.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => { load() }, [])

  useEffect(() => {
    setBotUsername(settings.telegramBotUsername || '')
  }, [settings.telegramBotUsername])

  async function saveBotToken(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await rootRequest('/api/root/account-settings', {
        method: 'PUT',
        body: JSON.stringify({ botToken, botUsername, clearBotToken }),
      })
      setSettings(result.settings)
      setBotToken('')
      setBotUsername(result.settings.telegramBotUsername || '')
      setClearBotToken(false)
      setNotice('Telegram bot settings saved.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  async function connectWebhook() {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await rootRequest('/api/root/account-settings/telegram-webhook', { method: 'POST' })
      setNotice(`Telegram webhook connected: ${result.webhookUrl}`)
      await load()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="root-section root-account-config">
      <div className="root-section-heading">
        <div>
          <h2>Account access configuration</h2>
          <p>Configure secure Telegram account linking and one-time password reset. Never paste bot credentials into chat. Manage SMS in the SMS & OTP tab.</p>
        </div>
        <div className="root-form-actions">
          <button
            className="root-primary-button"
            type="submit"
            form="root-payment-settings-form"
            disabled={busy}
          >
            {busy ? 'Saving…' : 'Save payment settings'}
          </button>
          <button className="root-secondary-button" type="button" onClick={load}>Refresh</button>
        </div>
      </div>
      {error && <p className="root-alert root-alert-error" role="alert">{error}</p>}
      {notice && <p className="root-alert root-alert-success" role="status">{notice}</p>}
      <form className="root-panel root-account-config-form" onSubmit={saveLoginStyle}>
        <h3>Website login and signup style</h3>
        <p>Default is the current phone + SMS OTP experience. The webapp option uses phone/username and password. Telegram adds a one-time Telegram verification code to password sign-in.</p>
        <label className="root-field">
          <span>Authentication style</span>
          <select value={loginStyle} onChange={event => setLoginStyle(event.target.value)}>
            <option value="phone_otp">Current style — phone number + SMS OTP</option>
            <option value="phone_password">Webapp style — phone/username + password</option>
            <option value="telegram_password">Telegram style — phone/username + password + Telegram OTP</option>
            <option value="otp_test">Test mode — generate OTP and show it in Root OTP test</option>
          </select>
        </label>
        <small>For a dedicated allowlisted test number, website login/signup generates an OTP shown in Root → OTP test. Test mode does not send SMS or Telegram. Never expose real customers’ OTPs in this tab.</small>
        {loginStyle === 'otp_test' && (
          <p className={settings.testOtpModeAvailable ? 'root-alert root-alert-info' : 'root-alert root-alert-error'}>
            {settings.testOtpModeAvailable
              ? `Test mode is ready for ${settings.testOtpPhoneCount} allowlisted phone number(s).`
              : settings.testOtpAllowlistError || 'Set OTP_TEST_PHONE_ALLOWLIST in Render with dedicated test numbers before saving Test mode.'}
            {' '}Accepted formats: +2519XXXXXXXX, 2519XXXXXXXX, or 09XXXXXXXX.
          </p>
        )}
        <div className="root-form-actions">
          <button type="submit" className="root-primary-button" disabled={busy}>{busy ? 'Saving…' : 'Save login style'}</button>
        </div>
      </form>
      <form className="root-panel root-account-config-form" onSubmit={saveBotToken}>
        <h3>Telegram bot</h3>
        <p>
          Bot status: {settings.telegramBotConfigured ? 'token saved' : 'not configured'} ·
          {' '}webhook: {settings.telegramWebhookConfigured ? 'connected' : 'not connected'}
        </p>
        {settings.telegramBotUsername && settings.telegramWebhookConfigured
          && <p>Customer sign-in link: https://t.me/{settings.telegramBotUsername}?start=customer</p>}
        <label className="root-field">
          <span>Telegram bot token {settings.telegramBotConfigured && '(leave blank to keep saved token)'}</span>
          <input
            type="password"
            autoComplete="new-password"
            value={botToken}
            onChange={event => setBotToken(event.target.value)}
            placeholder={settings.telegramBotConfigured ? 'Saved securely' : 'Enter token from BotFather'}
          />
          <small>
            Stored encrypted. Encryption key: {settings.encryptionReady ? 'ready' : 'not configured'}.
            Public HTTPS URL: {settings.publicAppUrlConfigured ? 'configured' : 'not configured'}.
          </small>
        </label>
        <label className="root-field">
          <span>Telegram bot username (without @)</span>
          <input
            value={botUsername}
            onChange={event => setBotUsername(event.target.value.replace(/^@/, ''))}
            placeholder="REDSEAPropertyBot"
            autoComplete="off"
          />
          <small>This must match the bot that owns the token. It is used to build customer and agent sign-in buttons.</small>
        </label>
        {settings.telegramBotConfigured && (
          <label className="root-assistant-clear-key">
            <input type="checkbox" checked={clearBotToken} onChange={event => setClearBotToken(event.target.checked)} />
            Remove the saved bot token
          </label>
        )}
        <div className="root-form-actions root-account-config-actions">
          <button type="submit" className="root-primary-button" disabled={busy}>
            {busy ? 'Saving…' : 'Save bot settings'}
          </button>
          <button type="button" className="root-secondary-button" disabled={busy || !settings.telegramBotConfigured} onClick={connectWebhook}>
            Connect webhook
          </button>
        </div>
        <small>
          The bot supports /start to share and verify the user’s own Telegram contact, one-time website sign-in, and /reset for a single-use website password-reset link.
        </small>
      </form>
    </section>
  )
}

const defaultSmsSettings = {
  provider: 'africas-talking',
  enabled: false,
  otpEnabled: false,
  notificationsEnabled: false,
  senderId: '',
  username: '',
  accountSid: '',
  providerName: '',
  customEndpoint: '',
  customFormat: 'json',
  customAuthHeader: '',
  customBodyTemplate: '{"to":"{{phone}}","message":"{{message}}","from":"{{senderId}}"}',
  credentialsConfigured: false,
  encryptionReady: false,
}

function OtpTestTab() {
  const [status, setStatus] = useState({
    provider: '',
    smsEnabled: false,
    otpEnabled: false,
    credentialsConfigured: false,
    testModeEnabled: false,
    testModeAvailable: false,
    testPhoneCount: 0,
    testModeConfigError: '',
    smsConfigError: '',
  })
  const [pendingCodes, setPendingCodes] = useState([])
  const [phone, setPhone] = useState('+251')
  const [sentPhone, setSentPhone] = useState('')
  const [code, setCode] = useState('')
  const [verified, setVerified] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function loadStatus() {
    try {
      const result = await rootRequest('/api/root/otp-test')
      setStatus(result)
      setPendingCodes(result.pendingCodes || [])
      setError('')
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  useEffect(() => {
    loadStatus()
    const timer = window.setInterval(loadStatus, 5000)
    return () => window.clearInterval(timer)
  }, [])

  async function sendCode(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    setVerified(false)
    try {
      const result = await rootRequest('/api/root/otp-test', {
        method: 'POST',
        body: JSON.stringify({ phone }),
      })
      setSentPhone(result.phone)
      setCode('')
      setNotice(`Test code sent to ${result.phone}. Enter the received code below to verify delivery.`)
    } catch (requestError) {
      setSentPhone('')
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  async function verifyCode(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await rootRequest('/api/root/otp-test/verify', {
        method: 'POST',
        body: JSON.stringify({ phone: sentPhone, code }),
      })
      setVerified(true)
      setNotice(`OTP delivery verified for ${result.phone}.`)
      setCode('')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const ready = status.smsEnabled && status.otpEnabled && status.credentialsConfigured
  return (
    <section className="root-section">
      <div className="root-section-heading">
        <div>
          <h2>OTP test and code inbox</h2>
          <p>Test mode codes are available here only for dedicated allowlisted test numbers. Normal users’ codes are never relayed to this tab.</p>
        </div>
        <button className="root-secondary-button" type="button" onClick={loadStatus}>Refresh status</button>
      </div>
      <div className="root-panel">
        <h3>Website Test mode OTP inbox</h3>
        <p>
          Test mode: <strong>{status.testModeEnabled ? 'Active' : 'Inactive'}</strong> ·
          {' '}allowlisted numbers: {status.testPhoneCount}
        </p>
        {!status.testModeAvailable && (
          <p className="root-alert root-alert-error">
            {status.testModeConfigError || 'Set OTP_TEST_PHONE_ALLOWLIST in Render to dedicated Ethiopian test numbers before enabling Test mode.'}
          </p>
        )}
        {pendingCodes.length === 0
          ? <p className="root-muted">No pending login or signup test codes.</p>
          : pendingCodes.map(item => (
            <article className="root-user-card" key={`${item.phone}-${item.portal}`}>
              <strong>{item.phone}</strong>
              <span>{item.portal} · expires {new Date(item.expiresAt).toLocaleTimeString()}</span>
              <p>OTP: <code>{item.code}</code></p>
            </article>
          ))}
      </div>
      <div className="root-panel">
        <h3>Current SMS configuration</h3>
        <p>
          Provider: <strong>{status.provider || 'Not configured'}</strong> ·
          {' '}SMS: {status.smsEnabled ? 'Enabled' : 'Disabled'} ·
          {' '}OTP: {status.otpEnabled ? 'Enabled' : 'Disabled'} ·
          {' '}Credentials: {status.credentialsConfigured ? 'Configured' : 'Not configured'}
        </p>
        {status.smsConfigError && <p className="root-alert root-alert-error">{status.smsConfigError}</p>}
        {!ready && <p className="root-muted">SMS delivery tests need a provider. Website OTP Test mode works separately for allowlisted numbers without SMS or Telegram.</p>}
      </div>
      {error && <p className="root-alert root-alert-error" role="alert">{error}</p>}
      {notice && <p className={`root-alert ${verified ? 'root-alert-success' : 'root-alert-info'}`} role="status">{notice}</p>}
      <form className="root-panel root-account-config-form" onSubmit={sendCode}>
        <h3>SMS provider delivery test</h3>
        <label className="root-field">
          <span>Phone number (international format)</span>
          <input
            type="tel"
            autoComplete="tel"
            value={phone}
            onChange={event => setPhone(event.target.value)}
            placeholder="+251..."
            required
          />
        </label>
        <button className="root-primary-button" type="submit" disabled={busy || !ready}>
          {busy ? 'Sending…' : 'Send OTP test code'}
        </button>
      </form>
      {sentPhone && (
        <form className="root-panel root-account-config-form" onSubmit={verifyCode}>
          <h3>Verify received code</h3>
          <p>Code sent to <strong>{sentPhone}</strong>. Test codes expire after five minutes.</p>
          <label className="root-field">
            <span>Six-digit OTP</span>
            <input
              type="text"
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              value={code}
              onChange={event => setCode(event.target.value)}
              required
            />
          </label>
          <button className="root-primary-button" type="submit" disabled={busy || verified}>
            {busy ? 'Verifying…' : verified ? 'Verified' : 'Verify code'}
          </button>
        </form>
      )}
    </section>
  )
}

function SmsConfigurationTab() {
  const [settings, setSettings] = useState(defaultSmsSettings)
  const [form, setForm] = useState({
    ...defaultSmsSettings,
    apiKey: '',
    authToken: '',
    customAuthValue: '',
  })
  const [testPhone, setTestPhone] = useState('+251')
  const [recentJobs, setRecentJobs] = useState([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function load() {
    try {
      const result = await rootRequest('/api/root/sms-settings')
      setSettings(result.settings)
      setForm(current => ({
        ...current,
        ...result.settings,
        apiKey: '',
        authToken: '',
        customAuthValue: '',
      }))
      setRecentJobs(result.recentJobs || [])
      setError('')
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  useEffect(() => { load() }, [])

  function updateForm(event) {
    const { name, value, checked, type } = event.target
    setForm(current => ({ ...current, [name]: type === 'checkbox' ? checked : value }))
  }

  async function save(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await rootRequest('/api/root/sms-settings', {
        method: 'PUT',
        body: JSON.stringify(form),
      })
      setSettings(result.settings)
      setForm(current => ({
        ...current,
        ...result.settings,
        apiKey: '',
        authToken: '',
        customAuthValue: '',
      }))
      setNotice('SMS provider settings saved securely.')
      await load()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  async function sendTest(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await rootRequest('/api/root/sms-settings/test', {
        method: 'POST',
        body: JSON.stringify({ phone: testPhone }),
      })
      setNotice(`Test SMS accepted by ${settings.provider}.`)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  async function clearSettings() {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await rootRequest('/api/root/sms-settings', {
        method: 'PUT',
        body: JSON.stringify({ ...form, clearCredentials: true }),
      })
      setSettings(result.settings)
      setForm({ ...defaultSmsSettings, apiKey: '', authToken: '', customAuthValue: '' })
      setNotice('Saved SMS credentials and settings were removed.')
      await load()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  async function retryJob(id) {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await rootRequest(`/api/root/sms-settings/retry/${id}`, { method: 'POST' })
      setNotice('Queued SMS notification was sent.')
      await load()
    } catch (requestError) {
      setError(requestError.message)
      await load()
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="root-section root-sms-settings">
      <div className="root-section-heading">
        <div>
          <h2>SMS provider, OTP and notifications</h2>
          <p>Configure and change SMS delivery at any time. Credentials are encrypted on the server and never returned to the browser.</p>
        </div>
        <button className="root-secondary-button" type="button" onClick={load}>Refresh</button>
      </div>
      {error && <p className="root-alert root-alert-error" role="alert">{error}</p>}
      {notice && <p className="root-alert root-alert-success" role="status">{notice}</p>}
      <form className="root-panel root-account-config-form" onSubmit={save}>
        <h3>Provider settings</h3>
        <p>
          SMS: <strong>{settings.enabled ? 'Enabled' : 'Disabled'}</strong> ·
          {' '}credentials: {settings.credentialsConfigured ? 'saved' : 'not saved'} ·
          {' '}encryption key: {settings.encryptionReady ? 'ready' : 'not configured on server'}
        </p>
        <label className="root-field">
          <span>SMS API provider</span>
          <select name="provider" value={form.provider} onChange={updateForm}>
            <option value="africas-talking">Africa’s Talking</option>
            <option value="twilio">Twilio</option>
            <option value="custom">Other Ethiopian provider / custom HTTPS API</option>
          </select>
        </label>
        <div className="root-control-switches">
          <label><input type="checkbox" name="enabled" checked={form.enabled} onChange={updateForm} /><span>Enable SMS sending</span></label>
          <label><input type="checkbox" name="otpEnabled" checked={form.otpEnabled} onChange={updateForm} /><span>Send sign-in and password-recovery OTP codes by SMS</span></label>
          <label><input type="checkbox" name="notificationsEnabled" checked={form.notificationsEnabled} onChange={updateForm} /><span>Send inquiry, booking and purchase updates</span></label>
        </div>
        {(form.provider === 'africas-talking' || form.provider === 'twilio') && (
          <label className="root-field">
            <span>{form.provider === 'africas-talking' ? 'Africa’s Talking username' : 'Twilio Account SID'}</span>
            <input
              name={form.provider === 'africas-talking' ? 'username' : 'accountSid'}
              value={form.provider === 'africas-talking' ? form.username : form.accountSid}
              onChange={updateForm}
              autoComplete="off"
            />
          </label>
        )}
        {form.provider === 'africas-talking' && (
          <label className="root-field">
            <span>Africa’s Talking API key {settings.credentialsConfigured && '(leave blank to keep saved)'}</span>
            <input name="apiKey" type="password" autoComplete="new-password" value={form.apiKey} onChange={updateForm} />
          </label>
        )}
        {form.provider === 'twilio' && (
          <label className="root-field">
            <span>Twilio Auth Token {settings.credentialsConfigured && '(leave blank to keep saved)'}</span>
            <input name="authToken" type="password" autoComplete="new-password" value={form.authToken} onChange={updateForm} />
          </label>
        )}
        {(form.provider === 'africas-talking' || form.provider === 'twilio') && (
          <label className="root-field">
            <span>{form.provider === 'twilio' ? 'Twilio sender number' : 'Optional sender ID'}</span>
            <input name="senderId" value={form.senderId} onChange={updateForm} placeholder={form.provider === 'twilio' ? '+15017122661' : 'REDSEA'} />
          </label>
        )}
        {form.provider === 'custom' && (
          <>
            <label className="root-field">
              <span>Provider name</span>
              <input name="providerName" required value={form.providerName} onChange={updateForm} placeholder="Your Ethiopian SMS provider" />
            </label>
            <label className="root-field">
              <span>Provider HTTPS API endpoint</span>
              <input name="customEndpoint" type="url" required value={form.customEndpoint} onChange={updateForm} placeholder="https://api.provider.example/sms" />
            </label>
            <label className="root-field">
              <span>Request format</span>
              <select name="customFormat" value={form.customFormat} onChange={updateForm}>
                <option value="json">JSON</option>
                <option value="form">Form URL encoded</option>
              </select>
            </label>
            <label className="root-field">
              <span>Authentication header name (optional)</span>
              <input name="customAuthHeader" value={form.customAuthHeader} onChange={updateForm} placeholder="Authorization" />
            </label>
            <label className="root-field">
              <span>Authentication header value {settings.credentialsConfigured && '(leave blank to keep saved)'}</span>
              <input name="customAuthValue" type="password" autoComplete="new-password" value={form.customAuthValue} onChange={updateForm} placeholder="Bearer your-api-key" />
            </label>
            <label className="root-field">
              <span>Request body template (JSON)</span>
              <textarea name="customBodyTemplate" rows="5" required value={form.customBodyTemplate} onChange={updateForm} />
              <small>Include {'{{phone}}'} and {'{{message}}'} in JSON values. {'{{senderId}}'} is optional. Only public HTTPS API hosts are allowed.</small>
            </label>
          </>
        )}
        {form.provider === 'africas-talking' && (
          <small>
            API guide: <a href="https://developers.africastalking.com/docs/sms/sending/bulk" target="_blank" rel="noreferrer">Africa’s Talking SMS documentation</a>.
          </small>
        )}
        {form.provider === 'twilio' && (
          <small>
            API guide: <a href="https://www.twilio.com/docs/messaging/api/message-resource#create-a-message-resource" target="_blank" rel="noreferrer">Twilio Message API documentation</a>.
          </small>
        )}
        {form.provider === 'custom' && (
          <small>Use any Ethiopian SMS provider’s official API documentation to configure its HTTPS endpoint, authentication header and JSON/form fields. You can rename or replace this provider configuration whenever needed; credentials remain encrypted.</small>
        )}
        <div className="root-form-actions">
          <button type="submit" className="root-primary-button" disabled={busy}>{busy ? 'Saving…' : 'Save SMS settings'}</button>
          {settings.credentialsConfigured && (
            <button type="button" className="root-secondary-button" disabled={busy} onClick={clearSettings}>Remove saved configuration</button>
          )}
        </div>
      </form>
      <form className="root-panel root-account-config-form" onSubmit={sendTest}>
        <h3>Send a test SMS</h3>
        <p>Use this only after saving credentials. It sends a real SMS to the number you enter.</p>
        <label className="root-field">
          <span>Test recipient phone</span>
          <input type="tel" value={testPhone} onChange={event => setTestPhone(event.target.value)} required />
        </label>
        <button type="submit" className="root-secondary-button" disabled={busy || !settings.credentialsConfigured}>Send test SMS</button>
      </form>
      <article className="root-panel root-provider-api-config">
        <h3>Pending or failed notifications</h3>
        {recentJobs.length === 0 ? <p>No SMS notifications need attention.</p> : (
          <div className="root-provider-api-list">
            {recentJobs.map(job => (
              <div className="root-provider-api-row" key={job.id}>
                <div>
                  <strong>{job.recipient}</strong>
                  <small>{job.status} · attempts: {job.attempts} · {job.lastError || 'Waiting to send'}</small>
                </div>
                <button className="root-secondary-button" type="button" disabled={busy} onClick={() => retryJob(job.id)}>Retry</button>
              </div>
            ))}
          </div>
        )}
      </article>
    </section>
  )
}

function providerConfigId(name) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

function PaymentVerificationConfiguration() {
  const [settings, setSettings] = useState({
    enabled: false,
    verifyEtAutoEnabled: false,
    listenerApiKeyConfigured: false,
    hmacSecretConfigured: false,
    verifyEtApiKeyConfigured: false,
    verifyEtWebhookSecretConfigured: false,
    verifyEtWebhookUrl: '',
    verifyEtConfigured: false,
    encryptionReady: false,
    listenerEndpoint: '/api/payments/verify',
    verifyEtEndpoint: '/api/payments/verify-et/webhook',
  })
  const [credentials, setCredentials] = useState({
    listenerApiKey: '',
    hmacSecret: '',
    verifyEtApiKey: '',
    verifyEtWebhookSecret: '',
  })
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function load() {
    try {
      const result = await rootRequest('/api/root/payment-verification-settings')
      setSettings(result.settings)
      setError('')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  function updateCredential(event) {
    const { name, value } = event.target
    setCredentials(current => ({ ...current, [name]: value }))
  }

  function updateEnabled(event) {
    setSettings(current => ({ ...current, enabled: event.target.checked }))
  }

  async function saveSettings(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await rootRequest('/api/root/payment-verification-settings', {
        method: 'PUT',
        body: JSON.stringify({ ...credentials, enabled: settings.enabled }),
      })
      setSettings(result.settings)
      setCredentials({
        listenerApiKey: '',
        hmacSecret: '',
        verifyEtApiKey: '',
        verifyEtWebhookSecret: '',
      })
      setNotice('Payment verification settings saved securely.')
      window.dispatchEvent(new Event('redsea-property:payment-provider-config-updated'))
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const configuredStatus = settings.enabled ? 'Enabled' : 'Disabled'
  const endpointBase = settings.verifyEtWebhookUrl
    ? settings.verifyEtWebhookUrl.replace(/\/api\/payments\/verify-et\/webhook$/, '')
    : ''

  return (
    <article className="root-panel root-verification-config">
      <div className="root-verification-heading">
        <h3>🛡 Automated Payment Verification</h3>
        <p>
          {configuredStatus} · Listener API key: {settings.listenerApiKeyConfigured ? 'saved' : 'not configured'}
          {' '}· Verify.et automation: {settings.verifyEtAutoEnabled ? 'enabled' : 'disabled'}
          {' '}· HMAC secret: {settings.hmacSecretConfigured ? 'saved' : 'not configured'}
          {' '}· Verify.et key: {settings.verifyEtApiKeyConfigured ? 'saved' : 'not configured'}
          {' '}· Verify.et webhook: {settings.verifyEtWebhookSecretConfigured ? 'saved' : 'not configured'}
        </p>
      </div>
      <p>
        When enabled, Android SMS/notification listener evidence must match a pending manual or COREPAY deposit by
        transaction reference and exact ETB amount. Mismatches and duplicate references remain pending for manual
        review and are never credited twice.
      </p>
      {error && <p className="root-alert root-alert-error" role="alert">{error}</p>}
      {notice && <p className="root-alert root-alert-success" role="status">{notice}</p>}
      {!settings.encryptionReady && (
        <p className="root-alert root-alert-error" role="alert">
          Configure AI_SETTINGS_ENCRYPTION_KEY on the server before saving verification credentials.
        </p>
      )}
      {loading ? <p>Loading verification settings…</p> : (
        <form className="root-verification-form" onSubmit={saveSettings}>
          <label className="root-verification-toggle">
            <span>Enable payment verification</span>
            <input type="checkbox" checked={settings.enabled} onChange={updateEnabled} />
          </label>
          <div className="root-verification-grid">
            <label className="root-field">
              <span>Listener API key {settings.listenerApiKeyConfigured && '(saved; leave blank to keep)'}</span>
              <input
                name="listenerApiKey"
                type="password"
                autoComplete="new-password"
                value={credentials.listenerApiKey}
                onChange={updateCredential}
                placeholder={settings.listenerApiKeyConfigured ? 'Saved securely' : 'Enter listener API key'}
              />
            </label>
            <label className="root-field">
              <span>HMAC signing secret {settings.hmacSecretConfigured && '(saved; leave blank to keep)'}</span>
              <input
                name="hmacSecret"
                type="password"
                autoComplete="new-password"
                value={credentials.hmacSecret}
                onChange={updateCredential}
                placeholder={settings.hmacSecretConfigured ? 'Saved securely' : 'Enter HMAC signing secret'}
              />
            </label>
            <label className="root-field">
              <span>Verify.ET API key {settings.verifyEtApiKeyConfigured && '(saved; leave blank to keep)'}</span>
              <input
                name="verifyEtApiKey"
                type="password"
                autoComplete="new-password"
                value={credentials.verifyEtApiKey}
                onChange={updateCredential}
                placeholder={settings.verifyEtApiKeyConfigured ? 'Saved securely' : 'VERIFY_BANK_ET_…'}
              />
            </label>
            <label className="root-field">
              <span>Verify.ET webhook secret {settings.verifyEtWebhookSecretConfigured && '(saved; leave blank to keep)'}</span>
              <input
                name="verifyEtWebhookSecret"
                type="password"
                autoComplete="new-password"
                value={credentials.verifyEtWebhookSecret}
                onChange={updateCredential}
                placeholder={settings.verifyEtWebhookSecretConfigured ? 'Saved securely' : 'whsec_…'}
              />
            </label>
            <label className="root-field">
              <span>Verify.ET endpoint</span>
              <input readOnly value={settings.verifyEtEndpoint} />
            </label>
            <label className="root-field">
              <span>Secure listener endpoint</span>
              <input readOnly value={settings.listenerEndpoint} />
            </label>
          </div>
          <p>
            Send <code>x-api-key</code>, <code>x-payment-timestamp</code> (10-digit Unix seconds or 13-digit
            milliseconds), and <code>x-payment-signature</code> (HMAC-SHA256 over timestamp + "." + exact raw JSON body).
            Keep secrets on the Android listener and server only.
          </p>
          <p>
            Supported payload fields: <code>transaction_id</code>, <code>amount_cents</code>, <code>currency</code>,
            <code> provider</code>, <code>payer_phone</code>, <code>raw_message</code>, and optional <code>request_id</code>.
            {endpointBase && <> Register the Verify.et webhook URL <code>{settings.verifyEtWebhookUrl}</code>.</>}
            {!endpointBase && <> Configure an HTTPS <code>PUBLIC_APP_URL</code> to register the Verify.et webhook.</>}
          </p>
          {!settings.verifyEtConfigured && (
            <small>Save all four credentials and configure an HTTPS PUBLIC_APP_URL before enabling verification.</small>
          )}
          <div className="root-verification-actions">
            <button
              className="root-primary-button"
              type="submit"
              disabled={busy || (settings.enabled && !settings.encryptionReady)}
            >
              {busy ? 'Saving…' : '💾 Save verification settings'}
            </button>
          </div>
        </form>
      )}
    </article>
  )
}

const emptyProviderApiForm = {
  environment: 'test',
  apiBaseUrl: '',
  merchantId: '',
  clientId: '',
  apiKey: '',
  secretKey: '',
  publicKey: '',
  webhookSecret: '',
  logoUrl: '',
}

function ProviderApiConfiguration() {
  const [configs, setConfigs] = useState([])
  const [selectedProviderId, setSelectedProviderId] = useState('')
  const [customProviderName, setCustomProviderName] = useState('')
  const [form, setForm] = useState(emptyProviderApiForm)
  const [encryptionReady, setEncryptionReady] = useState(false)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function load() {
    try {
      const result = await rootRequest('/api/root/payment-provider-configs')
      setConfigs(result.configs || [])
      setEncryptionReady(result.encryptionReady === true)
      setError('')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const providersById = new Map([
    ...ETHIOPIAN_GATEWAY_PROVIDERS,
    ...configs.map(config => ({ id: config.providerId, name: config.providerName })),
  ].map(provider => [provider.id, provider]))
  const providers = [...providersById.values()].sort((first, second) => first.name.localeCompare(second.name))
  const selectedConfig = configs.find(config => config.providerId === selectedProviderId)
  const isCustomProvider = selectedProviderId === '__custom__'
  const resolvedProviderName = isCustomProvider
    ? customProviderName.trim()
    : providersById.get(selectedProviderId)?.name || ''
  const resolvedProviderId = isCustomProvider ? providerConfigId(resolvedProviderName) : selectedProviderId

  function selectProvider(providerId) {
    setSelectedProviderId(providerId)
    setCustomProviderName('')
    const saved = configs.find(config => config.providerId === providerId)
    setForm({
      ...emptyProviderApiForm,
      environment: saved?.environment || 'test',
      apiBaseUrl: saved?.apiBaseUrl || '',
      merchantId: saved?.merchantId || '',
      clientId: saved?.clientId || '',
      logoUrl: saved?.logoUrl || '',
    })
    setError('')
    setNotice('')
  }

  function updateForm(event) {
    const { name, value } = event.target
    setForm(current => ({ ...current, [name]: value }))
  }

  async function saveConfig(event) {
    event.preventDefault()
    if (!resolvedProviderId || !resolvedProviderName) {
      setError('Choose a provider and enter its name before saving.')
      return
    }
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await rootRequest('/api/root/payment-provider-configs', {
        method: 'PUT',
        body: JSON.stringify({
          providerId: resolvedProviderId,
          ...form,
          providerName: resolvedProviderName,
        }),
      })
      setConfigs(current => [
        ...current.filter(config => config.providerId !== result.config.providerId),
        result.config,
      ].sort((first, second) => first.providerName.localeCompare(second.providerName)))
      setSelectedProviderId(result.config.providerId)
      setCustomProviderName('')
      setForm(current => ({ ...current, apiKey: '', secretKey: '', publicKey: '', webhookSecret: '' }))
      setNotice(`${result.config.providerName} API configuration saved encrypted. This does not activate a payment connector.`)
      window.dispatchEvent(new Event('redsea-property:payment-provider-config-updated'))
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  async function removeConfig(providerId) {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await rootRequest(`/api/root/payment-provider-configs/${encodeURIComponent(providerId)}`, { method: 'DELETE' })
      setConfigs(current => current.filter(config => config.providerId !== providerId))
      if (providerId === selectedProviderId) selectProvider('')
      setNotice('Saved provider API credentials removed.')
      window.dispatchEvent(new Event('redsea-property:payment-provider-config-updated'))
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <article className="root-panel root-provider-api-config">
      <div>
        <h3>Payment provider API configuration</h3>
        <p>
          Select an Ethiopian provider and securely save its API details. Provider APIs have different requirements;
          saved credentials do not activate a connector unless that provider’s integration is implemented and verified.
        </p>
      </div>
      {error && <p className="root-alert root-alert-error" role="alert">{error}</p>}
      {notice && <p className="root-alert root-alert-success" role="status">{notice}</p>}
      {!encryptionReady && (
        <p className="root-alert root-alert-error" role="alert">
          Set AI_SETTINGS_ENCRYPTION_KEY on the server before saving payment API credentials.
        </p>
      )}
      {loading ? <p className="root-muted">Loading provider configurations…</p> : (
        <>
          <form className="root-provider-api-form" onSubmit={saveConfig}>
            <label className="root-field">
              <span>Payment provider</span>
              <select value={selectedProviderId} onChange={event => selectProvider(event.target.value)}>
                <option value="">Choose a provider</option>
                {providers.map(provider => (
                  <option key={provider.id} value={provider.id}>{provider.name}</option>
                ))}
                <option value="__custom__">Other Ethiopian provider</option>
              </select>
            </label>
            {isCustomProvider && (
              <label className="root-field">
                <span>Provider name</span>
                <input value={customProviderName} onChange={event => setCustomProviderName(event.target.value)} maxLength={120} />
              </label>
            )}
            {selectedProviderId && (
              <>
                <div className="root-settings-grid">
                  <label className="root-field">
                    <span>Environment</span>
                    <select name="environment" value={form.environment} onChange={updateForm}>
                      <option value="test">Test / sandbox</option>
                      <option value="live">Live / production</option>
                    </select>
                  </label>
                  <label className="root-field">
                    <span>Documented API base URL</span>
                    <input name="apiBaseUrl" type="url" value={form.apiBaseUrl} onChange={updateForm} placeholder="https://api.provider.et" />
                  </label>
                  <label className="root-field">
                    <span>Official provider logo URL (optional)</span>
                    <input name="logoUrl" type="url" value={form.logoUrl} onChange={updateForm} placeholder="https://provider.example/logo.svg" />
                    <small>Use the provider’s official HTTPS logo URL. If blank, a provider initial badge is shown.</small>
                  </label>
                  <label className="root-field">
                    <span>Merchant / account ID</span>
                    <input name="merchantId" value={form.merchantId} onChange={updateForm} autoComplete="off" />
                  </label>
                  <label className="root-field">
                    <span>Client / application ID</span>
                    <input name="clientId" value={form.clientId} onChange={updateForm} autoComplete="off" />
                  </label>
                  <label className="root-field">
                    <span>API key {selectedConfig?.configuredFields?.includes('apiKey') && '(saved; leave blank to keep)'}</span>
                    <input name="apiKey" type="password" value={form.apiKey} onChange={updateForm} autoComplete="new-password" />
                  </label>
                  <label className="root-field">
                    <span>API secret / access token {selectedConfig?.configuredFields?.includes('secretKey') && '(saved; leave blank to keep)'}</span>
                    <input name="secretKey" type="password" value={form.secretKey} onChange={updateForm} autoComplete="new-password" />
                  </label>
                  <label className="root-field">
                    <span>Public / encryption key {selectedConfig?.configuredFields?.includes('publicKey') && '(saved; leave blank to keep)'}</span>
                    <input name="publicKey" type="password" value={form.publicKey} onChange={updateForm} autoComplete="new-password" />
                  </label>
                  <label className="root-field">
                    <span>Webhook signing secret {selectedConfig?.configuredFields?.includes('webhookSecret') && '(saved; leave blank to keep)'}</span>
                    <input name="webhookSecret" type="password" value={form.webhookSecret} onChange={updateForm} autoComplete="new-password" />
                  </label>
                </div>
                <small>
                  Secrets are encrypted at rest. Callback URLs and exact credentials depend on each provider’s official API.
                </small>
                <div className="root-form-actions">
                  <button className="root-primary-button" type="submit" disabled={busy || !encryptionReady}>
                    {busy ? 'Saving…' : 'Save provider configuration'}
                  </button>
                </div>
              </>
            )}
          </form>
          {configs.length > 0 && (
            <div className="root-provider-api-list">
              <h4>Saved provider configurations</h4>
              {configs.map(config => (
                <div className="root-provider-api-row" key={config.providerId}>
                  <div>
                    <strong>{config.providerName}</strong>
                    <small>
                      {config.environment} · {config.configuredFields.length} fields saved · connector status: not verified
                    </small>
                  </div>
                  <button type="button" className="root-secondary-button" disabled={busy} onClick={() => removeConfig(config.providerId)}>
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </article>
  )
}

function PaymentGatewayTab() {
  const [settings, setSettings] = useState(defaultPaymentSettings)
  const [transactions, setTransactions] = useState([])
  const [paymentAmounts, setPaymentAmounts] = useState({})
  const [chapaSecretKey, setChapaSecretKey] = useState('')
  const [clearChapaSecretKey, setClearChapaSecretKey] = useState(false)
  const [paymentPage, setPaymentPage] = useState(1)
  const [paymentFrom, setPaymentFrom] = useState(() => localDateInputValue())
  const [paymentTo, setPaymentTo] = useState(() => localDateInputValue())
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const loadInFlight = useRef(false)

  const load = useCallback(async (includeSettings = true) => {
    if (loadInFlight.current) return
    loadInFlight.current = true
    try {
      const params = new URLSearchParams()
      if (paymentFrom) params.set('from', paymentFrom)
      if (paymentTo) params.set('to', paymentTo)
      const paymentResult = await rootRequest(`/api/root/payments?${params.toString()}`)
      setTransactions(paymentResult.transactions)
      if (includeSettings) {
        const settingsResult = await rootRequest('/api/root/payment-settings')
        setSettings(settingsResult.settings)
      }
      setError('')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
      loadInFlight.current = false
    }
  }, [paymentFrom, paymentTo])

  useEffect(() => {
    load()
    const timer = window.setInterval(() => load(false), 1000)
    return () => window.clearInterval(timer)
  }, [load])

  useEffect(() => {
    let active = true
    const refreshSettings = () => {
      rootRequest('/api/root/payment-settings')
        .then(result => { if (active) setSettings(result.settings) })
        .catch(requestError => { if (active) setError(requestError.message) })
    }
    window.addEventListener('redsea-property:payment-provider-config-updated', refreshSettings)
    return () => {
      active = false
      window.removeEventListener('redsea-property:payment-provider-config-updated', refreshSettings)
    }
  }, [])

  async function saveSettings(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const payload = {
        ...settings,
        roomBookingDepositAmount: Number(settings.roomBookingDepositAmount),
        clearChapaSecretKey,
      }
      if (chapaSecretKey.trim()) payload.chapaSecretKey = chapaSecretKey.trim()
      const result = await rootRequest('/api/root/payment-settings', {
        method: 'PUT',
        body: JSON.stringify(payload),
      })
      setSettings(result.settings)
      setChapaSecretKey('')
      setClearChapaSecretKey(false)
      setNotice('Payment settings saved.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  async function reviewPayment(id, status, paidAmount) {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await rootRequest(`/api/root/payments/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status,
          ...(paidAmount !== undefined ? { paidAmount: Number(paidAmount) } : {}),
          reviewNote: status === 'rejected' ? 'Transfer receipt was not approved.' : '',
        }),
      })
      setNotice(status === 'verify'
        ? 'Chapa verified and payment access granted.'
        : status === 'paid'
          ? 'Transfer approved and payment access granted.'
          : 'Transfer receipt rejected.')
      await load()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  function updateField(event) {
    const { name, value, checked, type } = event.target
    setSettings(current => ({ ...current, [name]: type === 'checkbox' ? checked : value }))
  }

  function updateFastPayAccount(index, field, value) {
    setSettings(current => ({
      ...current,
      fastPayAccounts: current.fastPayAccounts.map((account, accountIndex) =>
        accountIndex === index ? { ...account, [field]: value } : account),
    }))
  }

  async function handleFastPayLogoChange(index, file) {
    if (!file) return
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 75 * 1024) {
      setError('Choose a PNG, JPG, or WebP logo smaller than 75 KB.')
      return
    }
    try {
      const logoData = await readImageAsDataUrl(file)
      updateFastPayAccount(index, 'logoData', logoData)
      setError('')
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  function addFastPayAccount() {
    setSettings(current => ({
      ...current,
      fastPayAccounts: [...current.fastPayAccounts, {
        providerName: '',
        accountNumber: '',
        accountHolder: '',
        logoData: '',
        enabled: true,
      }],
    }))
  }

  function removeFastPayAccount(index) {
    setSettings(current => ({
      ...current,
      fastPayAccounts: current.fastPayAccounts.filter((_, accountIndex) => accountIndex !== index),
    }))
  }

  const paymentPageCount = Math.max(1, Math.ceil(transactions.length / rootPageSize))
  const visibleTransactions = transactions.slice((paymentPage - 1) * rootPageSize, paymentPage * rootPageSize)

  useEffect(() => {
    setPaymentPage(current => Math.min(current, paymentPageCount))
  }, [paymentPageCount])

  return (
    <section className="root-section root-payments">
      <div className="root-section-heading">
        <div>
          <h2>Payment configuration and review</h2>
          <p>Enable payment methods. Supported FastPay transfers can be checked automatically by Verify.et; Chapa settles only after server verification.</p>
        </div>
        <button className="root-secondary-button" type="button" onClick={load}>Refresh</button>
      </div>
      {error && <p className="root-alert root-alert-error" role="alert">{error}</p>}
      {notice && <p className="root-alert root-alert-success" role="status">{notice}</p>}
      {loading ? <p className="root-muted">Loading payment settings…</p> : (
        <form id="root-payment-settings-form" className="root-panel root-payment-settings" onSubmit={saveSettings}>
          <h3>Active payment provider switcher</h3>
          <label className="root-field">
            <span>Website payment provider</span>
            <select name="activePaymentProvider" value={settings.activePaymentProvider || 'fastpay'} onChange={updateField}>
              <option value="fastpay">FastPay manual transfer</option>
              {settings.chapaEnabled && <option value="chapa">Chapa</option>}
              {(settings.gatewayProviders || []).map(provider => (
                <option key={provider.id} value={provider.id}>{provider.name} configured gateway</option>
              ))}
            </select>
          </label>
          <p className="root-muted">Only providers enabled and fully configured here are available to customers.</p>
          <h3>FastPay bank and wallet transfers</h3>
          <label className="root-assistant-clear-key">
            <input name="fastPayEnabled" type="checkbox" checked={settings.fastPayEnabled} onChange={updateField} />
            Enable manual transfer (Root reviews proof)
          </label>
          <div className="root-fastpay-proof-settings">
            <h4>FastPay customer proof fields</h4>
            <div className="root-fastpay-proof-field">
              <label className="root-assistant-clear-key">
                <input
                  name="fastPayTransactionIdVisible"
                  type="checkbox"
                  checked={settings.fastPayTransactionIdVisible}
                  onChange={updateField}
                />
                Show transaction ID input
              </label>
              <label className="root-assistant-clear-key">
                <input
                  name="fastPayTransactionIdRequired"
                  type="checkbox"
                  checked={settings.fastPayTransactionIdRequired}
                  onChange={updateField}
                  disabled={!settings.fastPayTransactionIdVisible}
                />
                Transaction ID is required
              </label>
            </div>
            <div className="root-fastpay-proof-field">
              <label className="root-assistant-clear-key">
                <input
                  name="fastPayReceiptVisible"
                  type="checkbox"
                  checked={settings.fastPayReceiptVisible}
                  onChange={updateField}
                />
                Show receipt upload
              </label>
              <label className="root-assistant-clear-key">
                <input
                  name="fastPayReceiptRequired"
                  type="checkbox"
                  checked={settings.fastPayReceiptRequired}
                  onChange={updateField}
                  disabled={!settings.fastPayReceiptVisible}
                />
                Receipt is required
              </label>
            </div>
          </div>
          <div className="root-fastpay-account-list">
            {settings.fastPayAccounts.map((account, index) => {
              const isListedProvider = settings.paymentProviders.some(provider => provider.name === account.providerName)
              return (
                <div className="root-fastpay-account" key={account.id || `new-${index}`}>
                  <div className="root-settings-grid">
                    <label className="root-field">
                      <span>Bank or wallet</span>
                      <select
                        value={isListedProvider ? account.providerName : '__custom__'}
                        onChange={event => updateFastPayAccount(index, 'providerName', event.target.value === '__custom__' ? '' : event.target.value)}
                      >
                        <option value="">Choose a provider</option>
                        {settings.paymentProviders.map(provider => (
                          <option key={provider.name} value={provider.name}>{provider.name} · {provider.type}</option>
                        ))}
                        <option value="__custom__">Other provider (manual transfer)</option>
                      </select>
                    </label>
                    {!isListedProvider && (
                      <label className="root-field">
                        <span>Custom provider name</span>
                        <input
                          value={account.providerName}
                          onChange={event => updateFastPayAccount(index, 'providerName', event.target.value)}
                          placeholder="Enter a bank or wallet name"
                        />
                      </label>
                    )}
                    <label className="root-field">
                      <span>Account number</span>
                      <input value={account.accountNumber} onChange={event => updateFastPayAccount(index, 'accountNumber', event.target.value)} />
                    </label>
                    <label className="root-field">
                      <span>Account holder</span>
                      <input value={account.accountHolder} onChange={event => updateFastPayAccount(index, 'accountHolder', event.target.value)} />
                    </label>
                    <label className="root-field root-fastpay-logo-field">
                      <span>Bank / wallet logo</span>
                      <span className="root-fastpay-logo-control">
                        {account.logoData
                          ? <img src={account.logoData} alt={`${account.providerName || 'Bank or wallet'} logo preview`} />
                          : <span className="root-fastpay-logo-placeholder">Logo</span>}
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          onChange={event => {
                            handleFastPayLogoChange(index, event.target.files?.[0])
                            event.target.value = ''
                          }}
                        />
                      </span>
                      <small>PNG, JPG, or WebP · max 75 KB</small>
                    </label>
                  </div>
                  <div className="root-fastpay-account-actions">
                    <label className="root-assistant-clear-key">
                      <input
                        type="checkbox"
                        checked={account.enabled}
                        onChange={event => updateFastPayAccount(index, 'enabled', event.target.checked)}
                      />
                      Available to customers
                    </label>
                    <button className="root-secondary-button" type="button" onClick={() => removeFastPayAccount(index)}>
                      Remove account
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
          <button className="root-secondary-button root-fastpay-add" type="button" onClick={addFastPayAccount}>
            Add bank or wallet account
          </button>
          <p className="root-payment-unsupported">
            These are manual transfers with receipt review, not automatic payment integrations. LakiPay can be added here only as a manual account.
          </p>
          <div className="root-settings-grid">
            <label className="root-field">
              <span>Room booking deposit (ETB)</span>
              <input
                name="roomBookingDepositAmount"
                type="number"
                min="0"
                step="0.01"
                value={settings.roomBookingDepositAmount}
                onChange={updateField}
              />
            </label>
          </div>

          <h3>Chapa hosted checkout</h3>
          <p className="root-payment-unsupported">
            Chapa checkout displays the payment methods enabled for your merchant account. Its published Ethiopian options include:
            {' '}{(settings.chapaSupportedMethods || CHAPA_SUPPORTED_PAYMENT_METHODS).join(', ')}.
            Availability depends on your Chapa account. LakiPay is not listed as a supported Chapa method.
          </p>
          <label className="root-assistant-clear-key">
            <input name="chapaEnabled" type="checkbox" checked={settings.chapaEnabled} onChange={updateField} />
            Enable Chapa
          </label>
          <label className="root-field">
            <span>Chapa secret key {settings.chapaKeyConfigured && '(configured; leave blank to keep)'}</span>
            <input
              type="password"
              autoComplete="new-password"
              value={chapaSecretKey}
              onChange={event => setChapaSecretKey(event.target.value)}
              placeholder={settings.chapaKeyConfigured ? 'Saved securely' : 'Enter Chapa secret key'}
            />
            <small>
              Stored encrypted on the server. Encryption key status: {settings.encryptionReady ? 'ready' : 'not configured'}.
              Configure PUBLIC_APP_URL with your HTTPS site URL before using live checkout.
            </small>
          </label>
          {settings.chapaKeyConfigured && (
            <label className="root-assistant-clear-key">
              <input
                type="checkbox"
                checked={clearChapaSecretKey}
                onChange={event => setClearChapaSecretKey(event.target.checked)}
              />
              Remove the saved Chapa key
            </label>
          )}
          <p className="root-payment-unsupported">
            Other direct payment gateways are not connected. Do not advertise them as integrated until a provider-specific adapter is installed and verified.
          </p>
          <button className="root-primary-button" type="submit" disabled={busy}>
            {busy ? 'Saving…' : 'Save payment settings'}
          </button>
        </form>
      )}

      <PaymentVerificationConfiguration />
      <ProviderApiConfiguration />

      <div className="root-section-heading root-payment-review-heading">
        <div>
          <h2>Transactions and transfer receipts</h2>
          <p>Approving a receipt records the payment and unlocks the associated property details or room deposit.</p>
        </div>
      </div>
      <div className="root-payment-period-filter">
        <label className="root-field">
          <span>From date</span>
          <input
            type="date"
            value={paymentFrom}
            onChange={event => {
              setPaymentFrom(event.target.value)
              setPaymentPage(1)
            }}
          />
        </label>
        <label className="root-field">
          <span>To date</span>
          <input
            type="date"
            value={paymentTo}
            onChange={event => {
              setPaymentTo(event.target.value)
              setPaymentPage(1)
            }}
          />
        </label>
        <button className="root-secondary-button" type="button" onClick={() => {
          const today = localDateInputValue()
          setPaymentFrom(today)
          setPaymentTo(today)
          setPaymentPage(1)
        }}>Today</button>
        <button className="root-secondary-button" type="button" onClick={() => {
          setPaymentFrom('')
          setPaymentTo('')
          setPaymentPage(1)
        }}>All time</button>
        <span className="root-muted">
          {paymentFrom || paymentTo
            ? `${paymentFrom || 'Beginning'} – ${paymentTo || 'Today'}`
            : 'All payment dates'}
        </span>
      </div>
      <div className="root-payment-list">
        {visibleTransactions.map(transaction => (
          <article className="root-panel root-payment-card" key={transaction.id}>
            <div>
              <span className={`root-payment-status status-${transaction.status}`}>{transaction.status.replace('_', ' ')}</span>
              <h3>{transaction.purpose === 'listing_unlock'
                ? (transaction.listingId ? transaction.listingTitle || 'Property details' : 'Optional property view-credit top-up')
                : transaction.purpose === 'marketplace_purchase'
                  ? `${transaction.requestTitle || 'Marketplace purchase'} · Full payment`
                  : transaction.requestTitle || 'Room booking deposit'}</h3>
              <p>{transaction.customerName} · {transaction.customerPhone}</p>
              <p>{transaction.paymentProvider || transaction.method.toUpperCase()} · {transaction.txRef}</p>
              {transaction.verifyStatus && (
                <p>
                  {transaction.verifyStatus.startsWith('listener') ? 'Payment listener' : 'Verify.et'}
                  {' · '}{transaction.verifyStatus.replace('_', ' ')}
                  {transaction.verifyReference ? ` · ${transaction.verifyBank}: ${transaction.verifyReference}` : ''}
                </p>
              )}
              {transaction.transactionReference && <p>Transfer transaction ID · {transaction.transactionReference}</p>}
              {transaction.listenerEvidence?.rawMessage && (
                <small>
                  Listener evidence{transaction.listenerEvidence.provider ? ` · ${transaction.listenerEvidence.provider}` : ''}
                  {transaction.listenerEvidence.payerPhone ? ` · ${transaction.listenerEvidence.payerPhone}` : ''}
                  {' · '}{transaction.listenerEvidence.rawMessage}
                </small>
              )}
              {transaction.purpose === 'listing_unlock' && (
                <p>
                  {transaction.viewCreditsRequested || 1} view credits requested · {Number(transaction.unitPrice || 0).toLocaleString()} ETB each
                  {transaction.status === 'paid' && ` · ${transaction.creditsGranted || 0} granted · ${Number(transaction.paidAmount ?? transaction.amount).toLocaleString()} ETB received`}
                  {Number(transaction.remainderAmount) > 0 && ` · ${Number(transaction.remainderAmount).toLocaleString()} ETB remainder`}
                </p>
              )}
              <small>{new Date(transaction.createdAt).toLocaleString()}</small>
            </div>
            <div className="root-payment-card-actions">
              <strong>{Number(transaction.amount).toLocaleString()} {transaction.currency}</strong>
              {transaction.hasProof && (
                <a href={`/api/root/payments/${transaction.id}/proof`} target="_blank" rel="noreferrer">View receipt ↗</a>
              )}
              {transaction.status === 'proof_submitted' && (
                <div>
                  {transaction.purpose === 'listing_unlock' && (
                    <label className="root-payment-actual-amount">
                      Amount received (ETB)
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={paymentAmounts[transaction.id] ?? transaction.amount}
                        onChange={event => setPaymentAmounts(current => ({
                          ...current,
                          [transaction.id]: event.target.value,
                        }))}
                      />
                    </label>
                  )}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => reviewPayment(
                      transaction.id,
                      'paid',
                      transaction.purpose === 'listing_unlock'
                        ? paymentAmounts[transaction.id] ?? transaction.amount
                        : undefined,
                    )}
                  >
                    Approve
                  </button>
                  <button type="button" disabled={busy} onClick={() => reviewPayment(transaction.id, 'rejected')}>Reject</button>
                </div>
              )}
              {transaction.method === 'chapa' && transaction.status === 'pending' && (
                <button type="button" disabled={busy} onClick={() => reviewPayment(transaction.id, 'verify')}>Verify with Chapa</button>
              )}
              {transaction.reviewNote && <small>{transaction.reviewNote}</small>}
            </div>
          </article>
        ))}
        {!loading && transactions.length === 0 && <div className="root-empty">No payment transactions yet.</div>}
      </div>
      <RootPagination
        page={paymentPage}
        pageCount={paymentPageCount}
        onPageChange={setPaymentPage}
        label="Payment transactions"
      />
    </section>
  )
}

function BookingBuyingPaymentTab() {
  const [enabled, setEnabled] = useState(false)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function loadSettings() {
    setLoading(true)
    try {
      const result = await rootRequest('/api/root/booking-payment-settings')
      setEnabled(result.settings.marketplacePaymentsEnabled)
      setError('')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadSettings() }, [])

  async function saveSettings(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await rootRequest('/api/root/booking-payment-settings', {
        method: 'PUT',
        body: JSON.stringify({ marketplacePaymentsEnabled: enabled }),
      })
      setEnabled(result.settings.marketplacePaymentsEnabled)
      window.dispatchEvent(new CustomEvent('redsea-property:settings-updated', {
        detail: { marketplacePaymentsEnabled: String(result.settings.marketplacePaymentsEnabled) },
      }))
      setNotice('Booking and buying payment settings saved.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="root-section">
      <div className="root-section-heading">
        <div>
          <h2>Booking &amp; buying payments</h2>
          <p>Configure full online payments for confirmed marketplace purchases and bookings.</p>
        </div>
        <button className="root-secondary-button" type="button" onClick={loadSettings}>Refresh</button>
      </div>
      {error && <p className="root-alert root-alert-error" role="alert">{error}</p>}
      {notice && <p className="root-alert root-alert-success" role="status">{notice}</p>}
      {loading ? <p className="root-muted">Loading booking and buying settings…</p> : (
        <form className="root-panel root-payment-settings" onSubmit={saveSettings}>
          <h3>Full marketplace payment</h3>
          <label className="root-assistant-clear-key">
            <input
              type="checkbox"
              checked={enabled}
              onChange={event => setEnabled(event.target.checked)}
            />
            Enable full payment for confirmed purchases and bookings
          </label>
          <p className="root-payment-unsupported">
            When enabled, customers can pay after the owner or agent confirms the request. The payable amount is calculated from the posted price, quantity, and booking nights; customers cannot change it. Payments use the bank/wallet and Chapa methods configured in the Payment gateway tab.
          </p>
          <button className="root-primary-button" type="submit" disabled={busy}>
            {busy ? 'Saving…' : 'Save booking and buying settings'}
          </button>
        </form>
      )}
    </section>
  )
}

function WithdrawalsReviewTab() {
  const [withdrawals, setWithdrawals] = useState([])
  const [notes, setNotes] = useState({})
  const [references, setReferences] = useState({})
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function load() {
    setError('')
    try {
      const result = await rootRequest('/api/admin/withdrawals')
      setWithdrawals(result.withdrawals || [])
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  async function updateWithdrawal(item, action) {
    setBusyId(item.id)
    setError('')
    setNotice('')
    try {
      const result = await rootRequest(`/api/admin/withdrawals/${item.id}/${action}`, {
        method: 'POST',
        body: JSON.stringify({
          reviewNote: notes[item.id] || '',
          payoutReference: references[item.id] || '',
        }),
      })
      setNotice(`Withdrawal #${item.id}: ${result.withdrawal?.status || 'updated'}.`)
      await load()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusyId(null)
    }
  }

  return (
    <section className="root-section">
      {error && <p className="root-alert root-alert-error" role="alert">{error}</p>}
      {notice && <p className="root-alert" role="status">{notice}</p>}
      <div className="root-card">
        <div className="root-section-heading">
          <div><h2>Withdrawal review queue</h2><p>Reserved balances stay locked on payout errors until a retry or documented rejection.</p></div>
          <button type="button" className="root-secondary-button" onClick={load} disabled={loading || busyId !== null}>Refresh</button>
        </div>
        {loading ? <p className="root-empty">Loading withdrawal requests…</p> : withdrawals.length === 0 ? (
          <p className="root-empty">No withdrawal requests have been submitted.</p>
        ) : withdrawals.map(item => (
          <article className="root-withdrawal-review" key={item.id}>
            <div className="root-section-heading">
              <div>
                <h3>#{item.id} · {item.fullName} · {Number(item.amount).toLocaleString()} ETB</h3>
                <p>{item.email} · {item.phone}</p>
              </div>
              <strong className={`root-withdrawal-status status-${item.status.toLowerCase()}`}>{item.status.replaceAll('_', ' ')}</strong>
            </div>
            <div className="root-withdrawal-details">
              <span><b>Method:</b> {item.method}</span>
              <span><b>Wallet:</b> {item.walletType}</span>
              <span><b>Destination:</b> {item.destinationAccount}</span>
              <span><b>Account holder:</b> {item.accountHolderName}</span>
              <span><b>Fee / net:</b> {Number(item.fee).toLocaleString()} / {Number(item.netAmount).toLocaleString()} ETB</span>
              <span><b>Requested:</b> {new Date(item.createdAt).toLocaleString()}</span>
              {item.payoutReference && <span><b>Payout ref:</b> {item.payoutReference}</span>}
              {item.failureReason && <span className="root-withdrawal-failure"><b>Failure:</b> {item.failureReason}</span>}
              {item.reviewNote && <span><b>Review note:</b> {item.reviewNote}</span>}
            </div>
            {['PENDING_REVIEW', 'ERROR'].includes(item.status) && (
              <>
                <div className="root-withdrawal-inputs">
                  <label className="root-field">
                    <span>{item.status === 'PENDING_REVIEW' ? 'Review note' : 'Review / retry note'}</span>
                    <input maxLength="500" value={notes[item.id] || ''}
                      onChange={event => setNotes(current => ({ ...current, [item.id]: event.target.value }))} />
                  </label>
                  <label className="root-field">
                    <span>Completed payout reference (manual payout)</span>
                    <input maxLength="200" value={references[item.id] || ''}
                      onChange={event => setReferences(current => ({ ...current, [item.id]: event.target.value }))} />
                  </label>
                </div>
                <div className="root-form-actions">
                  <button type="button" className="root-primary-button" disabled={busyId !== null}
                    onClick={() => updateWithdrawal(item, 'approve')}>Accept / pay</button>
                  {item.status === 'ERROR' && (
                    <button type="button" className="root-secondary-button" disabled={busyId !== null}
                      onClick={() => updateWithdrawal(item, 'retry')}>Retry payout</button>
                  )}
                  <button type="button" className="root-secondary-button" disabled={busyId !== null || !(notes[item.id] || '').trim()}
                    onClick={() => updateWithdrawal(item, 'reject')}>Reject and refund</button>
                </div>
              </>
            )}
            {item.providerResponse && (
              <details className="root-withdrawal-response">
                <summary>Provider response</summary>
                <pre>{JSON.stringify(item.providerResponse, null, 2)}</pre>
              </details>
            )}
            {item.auditTrail?.length > 0 && (
              <details className="root-withdrawal-audit">
                <summary>Audit trail ({item.auditTrail.length})</summary>
                {item.auditTrail.map(entry => (
                  <p key={entry.id}>
                    <strong>{entry.action}</strong> · {entry.actorType}{entry.actorId ? ` #${entry.actorId}` : ''}
                    {' · '}{new Date(entry.createdAt).toLocaleString()}
                    {entry.note && <> · {entry.note}</>}
                  </p>
                ))}
              </details>
            )}
          </article>
        ))}
      </div>
    </section>
  )
}

function RootWalletTab() {
  const [summary, setSummary] = useState(null)
  const [history, setHistory] = useState([])
  const [page, setPage] = useState(1)
  const [pageCount, setPageCount] = useState(1)
  const [total, setTotal] = useState(0)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  async function load(currentPage = page) {
    setLoading(true)
    try {
      const result = await rootRequest(`/api/root/wallet-overview?page=${currentPage}`)
      setSummary(result.summary)
      setHistory(result.history)
      setPage(result.page)
      setPageCount(result.pageCount)
      setTotal(result.total)
      setError('')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load(page) }, [page])

  return (
    <section className="root-section">
      <div className="root-section-heading">
        <div>
          <h2>Wallet</h2>
          <p>Current booking and buying paid amounts, wallet balances, and payment history.</p>
        </div>
        <button type="button" className="root-secondary-button" onClick={() => load(page)} disabled={loading}>
          Refresh
        </button>
      </div>
      {error && <p className="root-alert root-alert-error">{error}</p>}
      {loading && !summary ? <p className="root-muted">Loading wallet overview…</p> : summary && (
        <>
          <div className="root-stat-grid root-analytics-stats">
            <article className="root-stat-card"><span>Current booking paid amount</span><strong>{Number(summary.bookingPaid).toLocaleString()} ETB</strong></article>
            <article className="root-stat-card"><span>Current buying paid amount</span><strong>{Number(summary.buyingPaid).toLocaleString()} ETB</strong></article>
            <article className="root-stat-card"><span>Pending booking / buying amount</span><strong>{Number(summary.pendingBookingBuying).toLocaleString()} ETB</strong></article>
            <article className="root-stat-card"><span>Paid booking / buying count</span><strong>{Number(summary.paidBookingBuyingCount).toLocaleString()}</strong></article>
            <article className="root-stat-card"><span>Total wallet deposits paid</span><strong>{Number(summary.walletDepositsPaid).toLocaleString()} ETB</strong></article>
            <article className="root-stat-card"><span>Total paid amount</span><strong>{Number(summary.totalPaid).toLocaleString()} ETB</strong></article>
          </div>
          <h3>Current system wallet balances</h3>
          <div className="root-stat-grid root-analytics-stats">
            <article className="root-stat-card"><span>View wallet balance</span><strong>{Number(summary.viewBalance).toLocaleString()} ETB</strong></article>
            <article className="root-stat-card"><span>Booking / buying wallet balance</span><strong>{Number(summary.transactionBalance).toLocaleString()} ETB</strong></article>
            <article className="root-stat-card"><span>Deposit wallet balance</span><strong>{Number(summary.depositBalance).toLocaleString()} ETB</strong></article>
            <article className="root-stat-card"><span>Locked withdrawal balance</span><strong>{Number(summary.lockedBalance).toLocaleString()} ETB</strong></article>
          </div>
          <h3>Paid and pending payment history</h3>
          <p className="root-muted">{total} booking, buying, or wallet payment records.</p>
          <div className="root-table-wrap">
            <table className="root-table">
              <thead>
                <tr>
                  <th>Reference</th><th>Purpose</th><th>Customer</th><th>Method</th>
                  <th>Amount</th><th>Paid</th><th>Status</th><th>Date</th>
                </tr>
              </thead>
              <tbody>
                {history.map(payment => (
                  <tr key={payment.id}>
                    <td>{payment.txRef}</td>
                    <td>{payment.purpose === 'room_deposit' ? 'Room booking' : payment.purpose === 'marketplace_purchase' ? 'Marketplace buying' : 'Wallet deposit'}</td>
                    <td>{payment.customerName}<br /><small>{payment.customerPhone}</small></td>
                    <td>{payment.paymentProvider || payment.method}</td>
                    <td>{Number(payment.amount).toLocaleString()} {payment.currency}</td>
                    <td>{Number(payment.paidAmount).toLocaleString()} {payment.currency}</td>
                    <td>{payment.status}</td>
                    <td>{new Date(payment.updatedAt || payment.createdAt).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {history.length === 0 && <div className="root-empty">No wallet payment history yet.</div>}
          <RootPagination page={page} pageCount={pageCount} onPageChange={setPage} label="Wallet payment history pagination" />
        </>
      )}
    </section>
  )
}

function AgentWalletsTab() {
  const [searchParams] = useSearchParams()
  const [settings, setSettings] = useState({
    agentViewShareMode: 'percentage',
    agentViewShareValue: 20,
    agentTransactionShareMode: 'percentage',
    agentTransactionShareValue: 10,
  })
  const [agents, setAgents] = useState([])
  const [withdrawals, setWithdrawals] = useState([])
  const [search, setSearch] = useState(() => searchParams.get('search') || '')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [adjustingAgentId, setAdjustingAgentId] = useState('')
  const [adjustment, setAdjustment] = useState({
    walletType: 'transaction',
    action: 'credit',
    amount: '',
    description: '',
  })
  const [analytics, setAnalytics] = useState(null)
  const [analyticsFrom, setAnalyticsFrom] = useState('')
  const [analyticsTo, setAnalyticsTo] = useState('')
  const [selectedAgentId, setSelectedAgentId] = useState('')
  const [analyticsError, setAnalyticsError] = useState('')
  const loadInFlight = useRef(false)

  async function load(includeSettings = true) {
    if (loadInFlight.current) return
    loadInFlight.current = true
    try {
      const [settingsResult, agentsResult, withdrawalsResult] = await Promise.all([
        includeSettings ? rootRequest('/api/root/wallet-settings') : Promise.resolve(null),
        rootRequest(`/api/root/wallets?search=${encodeURIComponent(search)}`),
        rootRequest('/api/root/wallet-withdrawals'),
      ])
      if (settingsResult) setSettings(settingsResult.settings)
      setAgents(agentsResult.agents)
      setWithdrawals(withdrawalsResult.withdrawals)
    } finally {
      loadInFlight.current = false
    }
  }

  useEffect(() => { load().catch(requestError => setError(requestError.message)) }, [])
  useEffect(() => {
    const timer = window.setTimeout(() => load().catch(requestError => setError(requestError.message)), 300)
    return () => window.clearTimeout(timer)
  }, [search])
  useEffect(() => {
    const timer = window.setInterval(() => load(false).catch(requestError => setError(requestError.message)), 1000)
    return () => window.clearInterval(timer)
  }, [search])
  useEffect(() => {
    let active = true
    let inFlight = false
    const refresh = async () => {
      if (inFlight) return
      inFlight = true
      try {
        const query = new URLSearchParams()
        if (analyticsFrom) query.set('from', analyticsFrom)
        if (analyticsTo) query.set('to', analyticsTo)
        if (selectedAgentId) query.set('agentId', selectedAgentId)
        const result = await rootRequest(`/api/root/analytics?${query.toString()}`)
        if (active) {
          setAnalytics(result)
          setAnalyticsError('')
        }
      } catch (requestError) {
        if (active) setAnalyticsError(requestError.message)
      } finally {
        inFlight = false
      }
    }
    refresh()
    const timer = window.setInterval(refresh, 30000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [analyticsFrom, analyticsTo, selectedAgentId])

  async function saveSettings(event) {
    event.preventDefault()
    setError('')
    setNotice('')
    try {
      await rootRequest('/api/root/wallet-settings', {
        method: 'PUT',
        body: JSON.stringify(settings),
      })
      setNotice('Agent wallet sharing settings saved.')
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  async function updateWithdrawal(id, status) {
    setError('')
    try {
      await rootRequest(`/api/root/wallet-withdrawals/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      })
      await load()
      setNotice('Withdrawal status updated.')
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  async function adjustWallet(event) {
    event.preventDefault()
    if (!adjustingAgentId) return
    setError('')
    setNotice('')
    try {
      const result = await rootRequest(`/api/root/wallets/${adjustingAgentId}/adjust`, {
        method: 'POST',
        body: JSON.stringify({
          ...adjustment,
          amount: Number(adjustment.amount),
        }),
      })
      setAgents(current => current.map(agent => Number(agent.id) === Number(adjustingAgentId)
        ? { ...agent, ...result.wallet }
        : agent))
      setAdjustment(current => ({ ...current, amount: '', description: '' }))
      setNotice('Provider wallet adjustment saved to the ledger.')
      await load(false)
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  return (
    <section className="root-section">
      {error && <p className="root-alert root-alert-error">{error}</p>}
      {notice && <p className="root-alert">{notice}</p>}
      <form className="root-card" onSubmit={saveSettings}>
        <div className="root-section-heading"><div><h2>Agent profit sharing</h2><p>Share income by view and by booking/buying payment.</p></div></div>
        <div className="root-grid root-grid-2">
          <label className="root-field"><span>View profit type</span><select value={settings.agentViewShareMode} onChange={event => setSettings(current => ({ ...current, agentViewShareMode: event.target.value }))}><option value="percentage">Percentage</option><option value="fixed">Fixed amount</option></select></label>
          <label className="root-field"><span>View profit {settings.agentViewShareMode === 'percentage' ? '(%)' : '(ETB)'}</span><input type="number" min="0" step="0.01" value={settings.agentViewShareValue} onChange={event => setSettings(current => ({ ...current, agentViewShareValue: event.target.value }))} /></label>
          <label className="root-field"><span>Booking/buying profit type</span><select value={settings.agentTransactionShareMode} onChange={event => setSettings(current => ({ ...current, agentTransactionShareMode: event.target.value }))}><option value="percentage">Percentage</option><option value="fixed">Fixed amount</option></select></label>
          <label className="root-field"><span>Booking/buying profit {settings.agentTransactionShareMode === 'percentage' ? '(%)' : '(ETB)'}</span><input type="number" min="0" step="0.01" value={settings.agentTransactionShareValue} onChange={event => setSettings(current => ({ ...current, agentTransactionShareValue: event.target.value }))} /></label>
        </div>
        <button className="root-primary-button" type="submit">Save profit sharing</button>
      </form>
      <div className="root-card">
        <div className="root-section-heading"><div><h2>Agent and provider search</h2><p>Search name, email, phone, city, or approval status.</p></div></div>
        <label className="root-field"><span>Global agent search</span><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Name, phone, email, city..." /></label>
        <div className="root-table-wrap"><table className="root-table"><thead><tr><th>Agent</th><th>Status</th><th>View wallet</th><th>Transaction wallet</th><th>Deposit wallet</th><th>Last activity</th><th>Action</th></tr></thead><tbody>
          {agents.map(agent => <tr key={agent.id}><td>{agent.fullName}<br /><small>{agent.email} · {agent.phone}</small></td><td>{agent.providerStatus || 'pending'} · {agent.isOnline ? 'Online' : 'Offline'}</td><td>{Number(agent.viewBalance).toLocaleString()} ETB</td><td>{Number(agent.transactionBalance).toLocaleString()} ETB</td><td>{Number(agent.depositBalance).toLocaleString()} ETB</td><td>{agent.lastActivity || 'No activity'}{agent.lastActivityAt && <><br /><small>{new Date(agent.lastActivityAt).toLocaleString()}</small></>}</td><td><button type="button" className="root-secondary-button" onClick={() => setAdjustingAgentId(String(agent.id))}>Adjust wallet</button></td></tr>)}
        </tbody></table></div>
        {adjustingAgentId && (
          <form className="root-grid root-grid-2" onSubmit={adjustWallet}>
            <h3>Adjust {agents.find(agent => String(agent.id) === adjustingAgentId)?.fullName || 'provider'} wallet</h3>
            <label className="root-field"><span>Wallet</span><select value={adjustment.walletType} onChange={event => setAdjustment(current => ({ ...current, walletType: event.target.value }))}><option value="view">View</option><option value="transaction">Booking / buying</option><option value="deposit">Deposit</option></select></label>
            <label className="root-field"><span>Action</span><select value={adjustment.action} onChange={event => setAdjustment(current => ({ ...current, action: event.target.value }))}><option value="credit">Credit</option><option value="debit">Debit</option></select></label>
            <label className="root-field"><span>Amount (ETB)</span><input type="number" min="0.01" max="10000000" step="0.01" value={adjustment.amount} onChange={event => setAdjustment(current => ({ ...current, amount: event.target.value }))} required /></label>
            <label className="root-field"><span>Reason</span><input maxLength="300" value={adjustment.description} onChange={event => setAdjustment(current => ({ ...current, description: event.target.value }))} required /></label>
            <div className="root-form-actions"><button className="root-primary-button" type="submit">Save adjustment</button><button className="root-secondary-button" type="button" onClick={() => setAdjustingAgentId('')}>Cancel</button></div>
          </form>
        )}
      </div>
      <div className="root-card">
        <div className="root-section-heading">
          <div>
            <h2>Each agent analysis</h2>
            <p>Choose an agent to show customer requests, phone numbers, addresses, products, and listing details.</p>
          </div>
        </div>
        <label className="root-field">
          <span>Agent / provider</span>
          <select value={selectedAgentId} onChange={event => setSelectedAgentId(event.target.value)}>
            <option value="">All agents</option>
            {agents.map(agent => (
              <option key={agent.id} value={agent.id}>{agent.fullName} · {agent.phone}</option>
            ))}
          </select>
        </label>
        {analytics && (
          <div className="root-table-wrap">
            <table className="root-table">
              <thead><tr><th>Agent</th><th>Customer</th><th>Phone</th><th>Product / listing</th><th>Category</th><th>Address / location</th><th>Quantity</th><th>Total</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>{(analytics.requestDetails || []).map(item => (
                <tr key={item.id}>
                  <td>{item.agentName || 'Agent not provided'}<br /><small>{item.agentPhone || 'Phone not provided'}</small></td>
                  <td>{item.customerName}</td>
                  <td><a href={`tel:${item.customerPhone}`}>{item.customerPhone}</a></td>
                  <td>{item.listingTitle}<br /><small>{item.propertyType || 'Type not provided'}</small></td>
                  <td>{item.category}</td>
                  <td>{item.deliveryAddress || 'Address not provided'}<br /><small>{item.deliveryPhone || 'Phone not provided'}</small></td>
                  <td>{Number(item.quantity).toLocaleString()} {item.unit}</td>
                  <td>{Number(item.totalPrice).toLocaleString()} ETB</td>
                  <td>{item.status}</td>
                  <td><a className="root-secondary-button" href="/root/purchases">Open / action</a></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </div>
      <div className="root-card">
        <div className="root-section-heading"><div><h2>Withdrawal requests</h2><p>Approve or mark approved withdrawals as paid.</p></div></div>
        {withdrawals.map(item => (
          <article className="root-payment-row" key={item.id}>
            <strong>{item.fullName} · {Number(item.amount).toLocaleString()} ETB</strong>
            <p>{item.destinationProvider} · {item.destinationAccount} · {item.destinationHolder}</p>
            <span>{item.status}</span>
            {item.status === 'pending' && <div><button type="button" className="root-secondary-button" onClick={() => updateWithdrawal(item.id, 'approved')}>Approve</button><button type="button" className="root-secondary-button" onClick={() => updateWithdrawal(item.id, 'rejected')}>Reject</button></div>}
            {item.status === 'approved' && <button type="button" className="root-primary-button" onClick={() => updateWithdrawal(item.id, 'paid')}>Mark paid</button>}
          </article>
        ))}
      </div>
      <div className="root-card">
        <div className="root-section-heading"><div><h2>Profit and marketplace analysis</h2><p>Website profit, category earnings, agent profit, product totals, and payment status.</p></div></div>
        <div className="root-grid root-grid-2">
          <label className="root-field"><span>From</span><input type="date" value={analyticsFrom} onChange={event => setAnalyticsFrom(event.target.value)} /></label>
          <label className="root-field"><span>To</span><input type="date" value={analyticsTo} onChange={event => setAnalyticsTo(event.target.value)} /></label>
        </div>
        <button type="button" className="root-secondary-button" onClick={() => {
          setAnalyticsFrom('')
          setAnalyticsTo('')
        }}>All time</button>
        {analyticsError && <p className="root-alert root-alert-error">{analyticsError}</p>}
        {!analytics && !analyticsError ? <p className="root-empty">Loading analysis…</p> : analytics && (
          <>
            <div className="root-stat-grid root-analytics-stats">
              <article className="root-stat-card"><span>Website gross revenue</span><strong>{Number(analytics.summary.revenue).toLocaleString()} ETB</strong></article>
              <article className="root-stat-card"><span>Website profit</span><strong>{Number(analytics.summary.websiteProfit).toLocaleString()} ETB</strong></article>
              <article className="root-stat-card"><span>Agent/provider profit</span><strong>{Number(analytics.summary.providerShare).toLocaleString()} ETB</strong></article>
              <article className="root-stat-card"><span>Paid transactions</span><strong>{Number(analytics.summary.payments).toLocaleString()}</strong></article>
            </div>
            <h3>Profit by category</h3>
            <div className="root-table-wrap"><table className="root-table"><thead><tr><th>Category</th><th>Payments</th><th>Gross revenue</th><th>Agent/provider share</th><th>Website profit</th></tr></thead><tbody>
              {analytics.categories.map(item => <tr key={item.category}><td>{item.category}</td><td>{Number(item.payments).toLocaleString()}</td><td>{Number(item.revenue).toLocaleString()} ETB</td><td>{Number(item.providerShare).toLocaleString()} ETB</td><td>{Number(item.websiteProfit).toLocaleString()} ETB</td></tr>)}
            </tbody></table></div>
            <h3>Agent profit analysis</h3>
            <div className="root-table-wrap"><table className="root-table"><thead><tr><th>Agent / provider</th><th>Phone</th><th>View profit</th><th>Booking / buying profit</th><th>Total</th></tr></thead><tbody>
              {analytics.agents.map(agent => <tr key={agent.id}><td>{agent.fullName}</td><td>{agent.phone}</td><td>{Number(agent.viewProfit).toLocaleString()} ETB</td><td>{Number(agent.transactionProfit).toLocaleString()} ETB</td><td>{Number(agent.totalProfit).toLocaleString()} ETB</td></tr>)}
            </tbody></table></div>
            <h3>Published products / properties</h3>
            <div className="root-table-wrap"><table className="root-table"><thead><tr><th>Category</th><th>Total listed</th><th>Currently published</th></tr></thead><tbody>
              {analytics.listingCounts.map(item => <tr key={item.category}><td>{item.category}</td><td>{Number(item.total).toLocaleString()}</td><td>{Number(item.published).toLocaleString()}</td></tr>)}
            </tbody></table></div>
            <h3>Payment status analysis</h3>
            <div className="root-table-wrap"><table className="root-table"><thead><tr><th>Status</th><th>Transactions</th></tr></thead><tbody>
              {analytics.paymentStatuses.map(item => <tr key={item.status}><td>{item.status}</td><td>{Number(item.count).toLocaleString()}</td></tr>)}
            </tbody></table></div>
          </>
        )}
      </div>
    </section>
  )
}

function MessagesTab() {
  const [messages, setMessages] = useState([])
  const [error, setError] = useState('')

  async function loadMessages() {
    try {
      const result = await rootRequest('/api/root/contacts')
      setMessages(result.messages)
      setError('')
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  useEffect(() => { loadMessages() }, [])

  async function updateMessage(id, changes) {
    try {
      if (changes.remove) {
        await rootRequest(`/api/root/contacts/${id}`, { method: 'DELETE' })
      } else {
        await rootRequest(`/api/root/contacts/${id}`, {
          method: 'PATCH',
          body: JSON.stringify({ isRead: changes.isRead }),
        })
      }
      await loadMessages()
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  return (
    <section className="root-section">
      <div className="root-section-heading">
        <div>
          <h2>Contact inbox</h2>
          <p>{messages.length} latest messages · up to 200 shown</p>
        </div>
        <button className="root-secondary-button" onClick={loadMessages}>Refresh</button>
      </div>
      {error && <p className="root-alert root-alert-error">{error}</p>}
      {messages.length === 0 && !error && <div className="root-empty">No contact messages yet.</div>}
      <div className="root-message-list">
        {messages.map(message => (
          <article className={`root-message-card${message.isRead ? '' : ' unread'}`} key={message.id}>
            <div className="root-message-head">
              <div>
                <strong>{message.name}</strong>
                <span>{message.phone} · {message.createdAt}</span>
              </div>
              <span className={`root-badge ${message.isRead ? 'muted' : 'attention'}`}>
                {message.isRead ? 'Read' : 'Unread'}
              </span>
            </div>
            <p>{message.message}</p>
            <div className="root-row-actions">
              <a href={`tel:${message.phone}`}>Call</a>
              <button onClick={() => updateMessage(message.id, { isRead: !message.isRead })}>
                Mark {message.isRead ? 'unread' : 'read'}
              </button>
              <button className="danger-text" onClick={() => updateMessage(message.id, { remove: true })}>Delete</button>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}

function OrdersTab() {
  const [orders, setOrders] = useState([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function loadOrders() {
    try {
      const result = await rootRequest('/api/root/orders')
      setOrders(result.orders)
      setError('')
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  useEffect(() => { loadOrders() }, [])

  async function handleSubmit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    const form = event.currentTarget
    const payload = Object.fromEntries(new FormData(form))
    try {
      await rootRequest('/api/root/orders', { method: 'POST', body: JSON.stringify(payload) })
      form.reset()
      await loadOrders()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  async function updateOrder(id, changes) {
    try {
      await rootRequest(`/api/root/orders/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(changes),
      })
      await loadOrders()
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  async function deleteOrder(id) {
    try {
      await rootRequest(`/api/root/orders/${id}`, { method: 'DELETE' })
      await loadOrders()
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  return (
    <section className="root-section">
      <div className="root-section-heading">
        <div>
          <h2>Orders</h2>
          <p>Create orders and update their status.</p>
        </div>
      </div>
      <form className="root-panel root-order-form" onSubmit={handleSubmit}>
        <label className="root-field">
          <span>Customer</span>
          <input name="customerName" maxLength="100" required />
        </label>
        <label className="root-field">
          <span>Phone</span>
          <input name="phone" type="tel" maxLength="40" required />
        </label>
        <label className="root-field">
          <span>Category</span>
          <select name="category" defaultValue="Ox">
            <option>Ox</option>
            <option>Sheep</option>
            <option>Goat</option>
            <option>Other</option>
          </select>
        </label>
        <label className="root-field">
          <span>Group size</span>
          <input name="groupSize" type="number" min="1" max="10000" defaultValue="1" required />
        </label>
        <label className="root-field root-order-note">
          <span>Note (optional)</span>
          <input name="note" maxLength="1000" />
        </label>
        <button className="root-primary-button" type="submit" disabled={busy}>
          {busy ? 'Adding…' : 'Add order'}
        </button>
      </form>
      {error && <p className="root-alert root-alert-error">{error}</p>}
      <div className="root-order-list">
        {orders.map(order => (
          <article className="root-order-card" key={order.id}>
            <div className="root-order-summary">
              <strong>{order.customerName}</strong>
              <span>{order.category} · group of {order.groupSize}</span>
              <a href={`tel:${order.phone}`}>{order.phone}</a>
              {order.note && <small>{order.note}</small>}
            </div>
            <label className="root-status-field">
              <span>Status</span>
              <select value={order.status} onChange={event => updateOrder(order.id, { status: event.target.value })}>
                <option value="pending">Pending</option>
                <option value="confirmed">Confirmed</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </label>
            <button className="danger-text" onClick={() => deleteOrder(order.id)}>Delete</button>
          </article>
        ))}
        {orders.length === 0 && !error && <div className="root-empty">No orders yet.</div>}
      </div>
    </section>
  )
}

function MarketplaceRequestsTab({ bookedTab = false }) {
  const [requests, setRequests] = useState([])
  const [error, setError] = useState('')
  const [page, setPage] = useState(1)
  const [paidAcceptedPage, setPaidAcceptedPage] = useState(1)
  const paidAcceptedRequests = bookedTab
    ? requests.filter(request =>
      request.depositPaymentStatus === 'paid'
      || request.purchasePaymentStatus === 'paid'
      || Number(request.paidAmount || 0) > 0)
    : []
  const unpaidRequests = bookedTab
    ? requests.filter(request =>
      request.depositPaymentStatus !== 'paid'
      && request.purchasePaymentStatus !== 'paid'
      && Number(request.paidAmount || 0) <= 0)
    : requests
  const pageCount = Math.ceil(unpaidRequests.length / rootPageSize)
  const paidAcceptedPageCount = Math.ceil(paidAcceptedRequests.length / rootPageSize)
  const visibleRequests = unpaidRequests.slice((page - 1) * rootPageSize, page * rootPageSize)
  const visiblePaidAcceptedRequests = paidAcceptedRequests.slice(
    (paidAcceptedPage - 1) * rootPageSize,
    paidAcceptedPage * rootPageSize,
  )
  const loadInFlight = useRef(false)

  async function loadRequests() {
    if (loadInFlight.current) return
    loadInFlight.current = true
    try {
      const result = await rootRequest('/api/root/purchase-requests')
      setRequests(result.requests)
      setError('')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      loadInFlight.current = false
    }
  }

  useEffect(() => {
    loadRequests()
    const timer = window.setInterval(loadRequests, 1000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    setPage(current => Math.min(current, Math.max(1, Math.ceil(unpaidRequests.length / rootPageSize))))
  }, [unpaidRequests.length])

  useEffect(() => {
    setPaidAcceptedPage(current => Math.min(current, Math.max(1, paidAcceptedPageCount)))
  }, [paidAcceptedPageCount])

  async function updateStatus(id, status) {
    try {
      await rootRequest(`/api/root/purchase-requests/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      })
      await loadRequests()
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  return (
    <section className="root-section">
      <div className="root-section-heading">
        <div>
          <h2>{bookedTab ? 'Booking / buying inquiries' : 'Booking inquiries'}</h2>
          <p>{bookedTab
            ? 'All customer bookings, purchases, and appointment requests with their current status.'
            : 'Customer property inquiries and optional appointment dates are saved here.'}</p>
        </div>
        <button className="root-secondary-button" onClick={loadRequests}>Refresh</button>
      </div>
      {error && <p className="root-alert root-alert-error">{error}</p>}
      <div className="root-order-list">
        {visibleRequests.map(request => (
          <article className="root-order-card" key={request.id}>
            <div className="root-order-summary">
              <strong>{request.listingTitle}</strong>
              <span>{request.category} · {request.quantity} {request.unit}</span>
              <span>Provider: {request.providerName}</span>
              <strong>{Number(request.totalPrice).toLocaleString()} ETB requested</strong>
              <span>{request.customerName} · <a href={`tel:${request.phone}`}>{request.phone}</a></span>
              <span>Delivery address: {request.deliveryAddress || 'Not provided'}</span>
              <span>Delivery phone: {request.deliveryPhone || request.phone}</span>
              {request.deliveryRequested && <span>Delivery: {request.startLocation} → {request.deliveryLocation} · {request.distanceKm === null ? 'Distance unavailable' : `${request.distanceKm} km estimated`}</span>}
              {request.appointmentDate && <span>Visit appointment date: {request.appointmentDate}</span>}
              {request.checkInDate && <span>Check-in date: {request.checkInDate}</span>}
              {request.checkOutDate && <span>Check-out date: {request.checkOutDate}</span>}
              <small>Confirm delivery availability and fee with the customer.</small>
              <small>Submitted {request.createdAt} · Full payment is collected only after confirmation when enabled.</small>
              {Number(request.paidAmount || 0) > 0 && (
                <PurchaseReceiptDialog
                  requestId={request.id}
                  buttonClassName="root-secondary-button"
                />
              )}
            </div>
            <label className="root-status-field">
              <span>Status</span>
              <select value={request.status} onChange={event => updateStatus(request.id, event.target.value)}>
                <option value="pending">Pending</option>
                <option value="confirmed">Confirmed</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </label>
          </article>
        ))}
        {visibleRequests.length === 0 && !error && (
          <div className="root-empty">
            {bookedTab ? 'No unpaid booking or buying inquiries.' : 'No bookings, purchases, or appointments yet.'}
          </div>
        )}
      </div>
      <RootPagination
        page={page}
        pageCount={pageCount}
        onPageChange={setPage}
        label={bookedTab ? 'Booked, bought, appointed pagination' : 'Booking inquiries pagination'}
      />
      {bookedTab && (
        <>
          <div className="root-section-heading">
            <div>
              <h2>Paid / accepted bookings and purchases</h2>
              <p>Requests move here after customer payment is accepted.</p>
            </div>
          </div>
          <div className="root-order-list">
            {visiblePaidAcceptedRequests.map(request => (
              <article className="root-order-card" key={`paid-${request.id}`}>
                <div className="root-order-summary">
                  <strong>{request.listingTitle}</strong>
                  <span>{request.category} · {request.quantity} {request.unit}</span>
                  <span>Provider: {request.providerName}</span>
                  <strong>{Number(request.totalPrice).toLocaleString()} ETB requested</strong>
                  <span>Paid accepted: {Number(request.paidAmount || 0).toLocaleString()} ETB</span>
                  <span>{request.customerName} · <a href={`tel:${request.phone}`}>{request.phone}</a></span>
                  {request.appointmentDate && <span>Visit appointment date: {request.appointmentDate}</span>}
                  {request.checkInDate && <span>Check-in date: {request.checkInDate}</span>}
                  {request.checkOutDate && <span>Check-out date: {request.checkOutDate}</span>}
                  {Number(request.paidAmount || 0) > 0 && (
                    <PurchaseReceiptDialog
                      requestId={request.id}
                      buttonClassName="root-secondary-button"
                    />
                  )}
                </div>
                <label className="root-status-field">
                  <span>Status</span>
                  <select value={request.status} onChange={event => updateStatus(request.id, event.target.value)}>
                    <option value="pending">Pending</option>
                    <option value="confirmed">Confirmed</option>
                    <option value="completed">Completed</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </label>
              </article>
            ))}
            {paidAcceptedRequests.length === 0 && <div className="root-empty">No paid / accepted requests yet.</div>}
          </div>
          <RootPagination
            page={paidAcceptedPage}
            pageCount={paidAcceptedPageCount}
            onPageChange={setPaidAcceptedPage}
            label="Paid accepted bookings and purchases pagination"
          />
        </>
      )}
    </section>
  )
}

function AppointmentRequestsTab() {
  const [requests, setRequests] = useState([])
  const [page, setPage] = useState(1)
  const [error, setError] = useState('')
  const appointmentRequests = requests.filter(request => Boolean(request.appointmentDate))
  const pageCount = Math.max(1, Math.ceil(appointmentRequests.length / rootPageSize))
  const visibleRequests = appointmentRequests.slice((page - 1) * rootPageSize, page * rootPageSize)

  async function loadRequests() {
    try {
      const result = await rootRequest('/api/root/purchase-requests')
      setRequests(result.requests)
      setError('')
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  useEffect(() => { loadRequests() }, [])
  useEffect(() => {
    setPage(current => Math.min(current, pageCount))
  }, [pageCount])

  async function updateStatus(id, status) {
    try {
      await rootRequest(`/api/root/purchase-requests/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      })
      await loadRequests()
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  return (
    <section className="root-section">
      <div className="root-section-heading">
        <div>
          <h2>Appointments</h2>
          <p>Customer visit requests for homes, rentals, and rooms, with date and time.</p>
        </div>
        <button type="button" className="root-secondary-button" onClick={loadRequests}>Refresh</button>
      </div>
      {error && <p className="root-alert root-alert-error">{error}</p>}
      <div className="root-order-list">
        {visibleRequests.map(request => (
          <article className="root-order-card" key={request.id}>
            <div className="root-order-summary">
              <strong>{request.listingTitle}</strong>
              <span>{request.category} · Agent: {request.providerName}</span>
              <span>{request.customerName} · <a href={`tel:${request.phone}`}>{request.phone}</a></span>
              <span>Appointment date: {request.appointmentDate}</span>
              <span>Appointment time: {request.appointmentTime || 'Not provided'}</span>
              <span>Delivery phone: {request.deliveryPhone || request.phone}</span>
              {request.deliveryAddress && <span>Address: {request.deliveryAddress}</span>}
              <small>Submitted {request.createdAt}</small>
            </div>
            <label className="root-status-field">
              <span>Status</span>
              <select value={request.status} onChange={event => updateStatus(request.id, event.target.value)}>
                <option value="pending">Pending</option>
                <option value="confirmed">Confirmed</option>
                <option value="completed">Completed visit</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </label>
          </article>
        ))}
        {appointmentRequests.length === 0 && !error && <div className="root-empty">No appointment requests yet.</div>}
      </div>
      <RootPagination page={page} pageCount={pageCount} onPageChange={setPage} label="Appointment requests pagination" />
    </section>
  )
}

function ListedByAgentTab() {
  const [listings, setListings] = useState([])
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  async function loadListings() {
    try {
      const result = await rootRequest('/api/root/listings?period=all')
      setListings(result.listings)
      setError('')
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  useEffect(() => { loadListings() }, [])

  const filteredListings = listings.filter(listing => {
    const needle = search.trim().toLowerCase()
    if (!needle) return true
    return [listing.title, listing.category, listing.providerName, listing.providerPhone, listing.city, listing.country]
      .some(value => String(value || '').toLowerCase().includes(needle))
  })
  const pageCount = Math.max(1, Math.ceil(filteredListings.length / rootPageSize))
  const visibleListings = filteredListings.slice((page - 1) * rootPageSize, page * rootPageSize)

  useEffect(() => {
    setPage(current => Math.min(current, pageCount))
  }, [pageCount])

  async function updateListingStatus(id, available) {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await rootRequest(`/api/root/listings/${id}/available`, {
        method: 'PATCH',
        body: JSON.stringify({ available }),
      })
      await loadListings()
      setNotice(available ? 'Listing put on air.' : 'Listing taken off air.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  async function editListing(listing) {
    const title = window.prompt('Product / property title', listing.title)
    if (title === null) return
    const description = window.prompt('Description', listing.description || '')
    if (description === null) return
    const price = window.prompt('Price (ETB)', String(listing.price))
    if (price === null) return
    const city = window.prompt('City / area', listing.city || '')
    if (city === null) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await rootRequest(`/api/root/listings/${listing.id}/edit`, {
        method: 'PATCH',
        body: JSON.stringify({
          category: listing.category,
          title,
          price: Number(price),
          unit: listing.unit,
          description,
          city,
          country: listing.country,
          quantity: Number(listing.quantity),
          ownerPhone: listing.ownerPhone,
          ownerName: listing.ownerName || '',
          propertyType: listing.propertyType || '',
          customerAction: listing.customerAction || (listing.category === 'Home Rent' ? 'rent' : listing.category === 'Room Book' ? 'book' : 'buy'),
          imageData: listing.imageData || [],
          videoData: '',
        }),
      })
      await loadListings()
      setNotice('Agent listing updated.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  async function deleteListing(id) {
    if (!window.confirm('Delete this agent listing permanently?')) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await rootRequest(`/api/root/listings/${id}/delete`, { method: 'DELETE' })
      await loadListings()
      setNotice('Agent listing deleted.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="root-section">
      <div className="root-section-heading">
        <div>
          <h2>Listed by agent</h2>
          <p>All products and properties posted by agents, with full edit and publication controls.</p>
        </div>
        <button type="button" className="root-secondary-button" onClick={loadListings} disabled={busy}>Refresh</button>
      </div>
      {error && <p className="root-alert root-alert-error">{error}</p>}
      {notice && <p className="root-alert root-alert-success">{notice}</p>}
      <label className="root-field">
        <span>Filter by agent, product, category, phone, or location</span>
        <input value={search} onChange={event => { setSearch(event.target.value); setPage(1) }} placeholder="Search posted listings..." />
      </label>
      <div className="root-payment-list">
        {visibleListings.map(listing => (
          <article className="root-panel root-payment-card" key={listing.id}>
            <div>
              {listing.imageData?.[0] && <img src={listing.imageData[0]} alt={listing.title} style={{ width: 96, height: 72, objectFit: 'cover', borderRadius: 8 }} />}
              <strong>{listing.title}</strong>
              <p>{listing.category} · {listing.city}, {listing.country}</p>
              <p>Agent: {listing.providerName} · {listing.providerPhone}</p>
              <p>{Number(listing.price).toLocaleString()} ETB / {listing.unit}</p>
              <p>Views {listing.viewCount || 0} · Favorites {listing.favoriteCount || 0} · Bookings {listing.bookingCount || 0}</p>
              <span className={`root-control-status ${listing.available ? 'on-air' : 'off-air'}`}>
                {listing.available ? 'On air' : 'Off air'}
              </span>
            </div>
            <div className="root-payment-card-actions">
              <button type="button" className="root-secondary-button" onClick={() => editListing(listing)} disabled={busy}>Edit</button>
              <button type="button" className="root-secondary-button" onClick={() => updateListingStatus(listing.id, !listing.available)} disabled={busy}>
                {listing.available ? 'Off air' : 'On air'}
              </button>
              <button type="button" className="danger-text" onClick={() => deleteListing(listing.id)} disabled={busy}>Delete</button>
            </div>
          </article>
        ))}
      </div>
      {filteredListings.length === 0 && !error && <div className="root-empty">No agent listings found.</div>}
      <RootPagination page={page} pageCount={pageCount} onPageChange={setPage} label="Agent listings pagination" />
    </section>
  )
}

function ProviderReviewsTab() {
  const [applications, setApplications] = useState([])
  const [categoryRequests, setCategoryRequests] = useState([])
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState(null)
  const [busyCategoryId, setBusyCategoryId] = useState(null)
  const [reviewNotes, setReviewNotes] = useState({})
  const [categoryReviewNotes, setCategoryReviewNotes] = useState({})

  async function loadApplications() {
    try {
      const [result, categoryResult] = await Promise.all([
        rootRequest('/api/root/providers'),
        rootRequest('/api/root/provider-category-requests'),
      ])
      setApplications(result.applications)
      setCategoryRequests(categoryResult.requests)
      setError('')
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  useEffect(() => { loadApplications() }, [])

  async function reviewApplication(id, status) {
    setBusyId(id)
    setError('')
    try {
      await rootRequest(`/api/root/providers/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status, reviewNote: reviewNotes[id] || '' }),
      })
      await loadApplications()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusyId(null)
    }
  }

  async function reviewCategoryRequest(id, status) {
    setBusyCategoryId(id)
    setError('')
    try {
      await rootRequest(`/api/root/provider-category-requests/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status,
          reviewNote: categoryReviewNotes[id] || '',
        }),
      })
      await loadApplications()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusyCategoryId(null)
    }
  }

  return (
    <section className="root-section">
      <div className="root-section-heading">
        <div>
          <h2>Provider applications</h2>
          <p>Review application details and submitted documents before approval.</p>
        </div>
        <button className="root-secondary-button" onClick={loadApplications}>Refresh</button>
      </div>
      {error && <p className="root-alert root-alert-error">{error}</p>}
      <div className="root-provider-list">
        <div className="root-section-heading">
          <div>
            <h2>Provider category upgrade requests</h2>
            <p>Approve or reject category additions and category changes submitted from agent profiles.</p>
          </div>
        </div>
        {categoryRequests.map(request => (
          <article className="root-provider-card" key={`category-${request.id}`}>
            <div className="root-provider-head">
              <div>
                <strong>{request.providerName}</strong>
                <span>{request.email} · {request.phone}</span>
                <small>Submitted {new Date(request.createdAt).toLocaleString()}</small>
              </div>
              <span className={`root-badge ${request.status === 'approved' ? 'success' : request.status === 'rejected' ? 'muted' : 'attention'}`}>
                {request.status}
              </span>
            </div>
            <p><b>Current categories:</b> {(request.currentCategories || []).join(', ') || 'None'}</p>
            <p><b>Requested categories:</b> {(request.requestedCategories || []).join(', ')}</p>
            {request.status !== 'pending' && request.reviewNote && <p><b>Review note:</b> {request.reviewNote}</p>}
            {request.status === 'pending' && (
              <>
                <label className="root-field">
                  <span>Review note (optional)</span>
                  <input
                    value={categoryReviewNotes[request.id] || ''}
                    onChange={event => setCategoryReviewNotes(current => ({
                      ...current,
                      [request.id]: event.target.value,
                    }))}
                    maxLength="1000"
                  />
                </label>
                <div className="root-form-actions root-review-actions">
                  <button
                    className="root-secondary-button"
                    disabled={busyCategoryId === request.id}
                    onClick={() => reviewCategoryRequest(request.id, 'rejected')}
                  >
                    Reject update
                  </button>
                  <button
                    className="root-primary-button"
                    disabled={busyCategoryId === request.id}
                    onClick={() => reviewCategoryRequest(request.id, 'approved')}
                  >
                    Approve update
                  </button>
                </div>
              </>
            )}
          </article>
        ))}
        {categoryRequests.length === 0 && <div className="root-empty">No provider category update requests.</div>}
      </div>
      <div className="root-provider-list">
        {applications.map(application => (
          <article className="root-provider-card" key={application.id}>
            <div className="root-provider-head">
              <div>
                <strong>{application.fullName}</strong>
                <span>{application.email} · {application.phone}</span>
                <small>Submitted {application.createdAt}</small>
              </div>
              <span className={`root-badge ${application.status === 'approved' ? 'success' : application.status === 'rejected' ? 'muted' : 'attention'}`}>
                {application.status}
              </span>
            </div>
            <p><b>Categories:</b> {application.categories.join(', ')}</p>
            <p><b>License / agent:</b> {application.licenseName || 'Not provided'}</p>
            <p><b>License number:</b> {application.licenseNumber || 'Not provided'}</p>
            <div className="root-provider-documents">
              <b>Submitted documents</b>
              {application.documents.length === 0
                ? <span>No documents</span>
                : application.documents.map((document, index) => (
                  <a
                    key={document.id}
                    href={`/api/root/provider-documents/${document.id}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {document.fileName || `Document ${index + 1}`} ↗
                  </a>
                ))}
            </div>
            {application.status === 'pending' && (
              <>
                <label className="root-field">
                  <span>Review note (optional)</span>
                  <input
                    value={reviewNotes[application.id] || ''}
                    onChange={event => setReviewNotes(current => ({ ...current, [application.id]: event.target.value }))}
                    maxLength="1000"
                  />
                </label>
                <div className="root-form-actions root-review-actions">
                  <button className="root-secondary-button" disabled={busyId === application.id} onClick={() => reviewApplication(application.id, 'rejected')}>Request changes / reject</button>
                  <button className="root-primary-button" disabled={busyId === application.id} onClick={() => reviewApplication(application.id, 'approved')}>Approve provider</button>
                </div>
              </>
            )}
          </article>
        ))}
        {applications.length === 0 && !error && <div className="root-empty">No provider applications have been submitted.</div>}
      </div>
    </section>
  )
}

function UsersTab({ currentUser }) {
  const [users, setUsers] = useState([])
  const [accounts, setAccounts] = useState([])
  const [accountTab, setAccountTab] = useState('customers')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [accountNotice, setAccountNotice] = useState('')
  const [accountSearch, setAccountSearch] = useState('')
  const loadInFlight = useRef(false)

  async function loadUsers() {
    if (loadInFlight.current) return
    loadInFlight.current = true
    try {
      const [result, accountResult] = await Promise.all([
        rootRequest('/api/root/users'),
        rootRequest('/api/root/accounts'),
      ])
      setUsers(result.users)
      setAccounts(accountResult.accounts)
      setError('')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      loadInFlight.current = false
    }
  }

  useEffect(() => {
    let active = true
    const refresh = () => {
      if (active) loadUsers()
    }
    refresh()
    const timer = window.setInterval(refresh, 30000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [])

  const normalizedSearch = accountSearch.trim().toLowerCase()
  const filteredUsers = users.filter(user => [
    rootIdentifier(user), user.email, user.username, user.phone, user.role,
  ].some(value => String(value || '').toLowerCase().includes(normalizedSearch)))
  const filteredAccounts = accounts.filter(account =>
    (accountTab === 'customers' ? account.role === 'customer' : account.role === 'provider')
  ).filter(account => [
    account.fullName, account.email, account.phone, account.role, account.providerStatus,
  ].some(value => String(value || '').toLowerCase().includes(normalizedSearch)))

  async function handleAgentSubmit(event) {
    event.preventDefault()
    setError('')
    setAccountNotice('')
    setBusy(true)
    const form = event.currentTarget
    const formData = new FormData(form)
    const customCategory = String(formData.get('customCategory') || '').trim()
    const payload = {
      fullName: formData.get('fullName'),
      phone: formData.get('phone'),
      city: formData.get('city'),
      country: formData.get('country'),
      categories: [
        ...formData.getAll('categories'),
        ...(customCategory ? [customCategory] : []),
      ],
    }
    try {
      await rootRequest('/api/root/accounts', {
        method: 'POST',
        body: JSON.stringify(payload),
      })
      form.reset()
      await loadUsers()
      setAccountNotice('Approved agent account created. The agent can now sign in with this phone number.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  async function removeUser(id) {
    try {
      await rootRequest(`/api/root/users/${id}`, { method: 'DELETE' })
      await loadUsers()
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  return (
    <section className="root-section">
      <div className="root-section-heading">
        <div>
          <h2>Stored staff records</h2>
          <p>Staff sign-in is disabled. Root portal access uses the administrator credentials configured on the server.</p>
        </div>
      </div>
      {error && <p className="root-alert root-alert-error">{error}</p>}
      <label className="root-field">
        <span>Search users and staff by name, email, phone, or account type</span>
        <input value={accountSearch} onChange={event => setAccountSearch(event.target.value)} placeholder="Search account list..." />
      </label>
      <div className="root-user-list">
        {filteredUsers.map(user => (
          <article className="root-user-card" key={user.id}>
            <div>
              <strong>{rootIdentifier(user)}</strong>
              <span>{user.role === 'root' ? 'Root administrator' : 'Staff'} · Phone: {user.phone || 'Not set'} · {user.isOnline ? 'Online' : 'Offline'} · Created {user.createdAt}</span>
            </div>
            {user.id !== currentUser.id && user.role !== 'root' && (
              <button className="danger-text" onClick={() => removeUser(user.id)}>Remove</button>
            )}
          </article>
        ))}
        {filteredUsers.length === 0 && <div className="root-empty">No staff accounts match this search.</div>}
      </div>
      <div className="root-section-heading root-account-heading">
        <div>
          <h2>Register an approved agent</h2>
          <p>Create a provider account directly. The agent signs in with the phone number and OTP.</p>
        </div>
      </div>
      <form className="root-panel root-agent-form" onSubmit={handleAgentSubmit}>
        <label className="root-field">
          <span>Agent full name</span>
          <input name="fullName" autoComplete="name" required />
        </label>
        <label className="root-field">
          <span>Phone number</span>
          <input name="phone" type="tel" autoComplete="tel" placeholder="+251 9XX XXX XXX" required />
        </label>
        <label className="root-field">
          <span>City / area</span>
          <input name="city" required />
        </label>
        <label className="root-field">
          <span>Country</span>
          <input name="country" defaultValue="Ethiopia" required />
        </label>
        <fieldset className="root-agent-categories">
          <legend>Approved services</legend>
          {marketplaceCategoryOptions.map(({ id: value, label }) => (
            <label key={value}>
              <input name="categories" type="checkbox" value={value} />
              {label}
            </label>
          ))}
          <label className="root-field">
            <span>Other market/service category</span>
            <input name="customCategory" maxLength="60" placeholder="Type a category" />
          </label>
        </fieldset>
        <button className="root-primary-button" type="submit" disabled={busy}>
          {busy ? 'Creating…' : 'Create approved agent'}
        </button>
      </form>
      {accountNotice && <p className="root-alert root-alert-success">{accountNotice}</p>}
      <nav className="provider-wallet-tabs" aria-label="Registered account types">
        <button
          type="button"
          className={accountTab === 'customers' ? 'active' : ''}
          onClick={() => setAccountTab('customers')}
        >
          Customers
        </button>
        <button
          type="button"
          className={accountTab === 'providers' ? 'active' : ''}
          onClick={() => setAccountTab('providers')}
        >
          Agents / providers
        </button>
      </nav>
      <div className="root-section-heading root-account-heading">
        <div>
          <h2>{accountTab === 'customers' ? 'Registered customers' : 'Registered agents and providers'}</h2>
          <p>{accountTab === 'customers'
            ? 'Customer accounts, status, and online activity.'
            : 'Approved and pending providers, categories, and online activity.'}</p>
        </div>
      </div>
      <div className="root-user-list">
        {filteredAccounts.map(account => (
          <article className="root-user-card" key={`account-${account.id}`}>
            <div>
              <strong>{account.fullName}</strong>
              <span>Email: {account.email || 'Not set'} · Phone: {account.phone || 'Not set'}</span>
              <span>
                {account.role === 'provider'
                  ? `Agent / provider · ${account.providerStatus || 'pending'} · ${account.isOnline ? 'Online' : 'Offline'} · ${(account.categories || []).join(', ')}`
                  : `Customer · ${account.isOnline ? 'Online' : 'Offline'}`}
              </span>
            </div>
          </article>
        ))}
        {filteredAccounts.length === 0 && <div className="root-empty">{normalizedSearch ? 'No customer or provider accounts match this search.' : 'No customer accounts yet.'}</div>}
      </div>
    </section>
  )
}

function StaffPrivilegesTab() {
  const [staff, setStaff] = useState([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const assignableTabs = rootTabs.filter(tab => !tab.rootOnly)

  async function loadStaff() {
    setLoading(true)
    try {
      const result = await rootRequest('/api/root/privileges')
      setStaff(result.staff.map(user => ({
        ...user,
        permissions: Array.isArray(user.permissions) ? user.permissions : [],
      })))
      setError('')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadStaff() }, [])

  function updatePermission(userId, permission, checked) {
    setStaff(current => current.map(user => {
      if (user.id !== userId) return user
      return {
        ...user,
        permissions: checked
          ? [...new Set([...user.permissions, permission])]
          : user.permissions.filter(value => value !== permission),
      }
    }))
  }

  async function savePermissions(user) {
    setBusyId(user.id)
    setError('')
    setNotice('')
    try {
      const result = await rootRequest('/api/root/privileges', {
        method: 'PUT',
        body: JSON.stringify({ staffUserId: user.id, permissions: user.permissions }),
      })
      setStaff(current => current.map(item => item.id === user.id
        ? { ...item, permissions: result.permissions }
        : item))
      setNotice(`Portal access saved for ${rootIdentifier(user)}.`)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusyId(null)
    }
  }

  return (
    <section className="root-section">
      <div className="root-section-heading">
        <div>
          <h2>Staff privileges</h2>
          <p>Choose which portal sections each staff account can view and manage. Root-only settings, payments, accounts, and user management cannot be assigned.</p>
        </div>
        <button className="root-secondary-button" type="button" onClick={loadStaff}>Refresh</button>
      </div>
      {error && <p className="root-alert root-alert-error" role="alert">{error}</p>}
      {notice && <p className="root-alert root-alert-success" role="status">{notice}</p>}
      {loading ? <p className="root-muted">Loading staff privileges…</p> : staff.length === 0 ? (
        <div className="root-empty">No staff accounts yet. Create one in Users &amp; admins.</div>
      ) : (
        <div className="root-user-list">
          {staff.map(user => (
            <article className="root-user-card root-staff-privilege-card" key={user.id}>
              <div>
                <strong>{rootIdentifier(user)}</strong>
                <span>Select accessible sections:</span>
                <div className="root-control-switches">
                  {assignableTabs.map(tab => (
                    <label key={tab.id}>
                      <input
                        type="checkbox"
                        checked={user.permissions.includes(tab.id)}
                        onChange={event => updatePermission(user.id, tab.id, event.target.checked)}
                      />
                      <span>{tab.label}</span>
                    </label>
                  ))}
                </div>
              </div>
              <button
                className="root-primary-button"
                type="button"
                disabled={busyId === user.id}
                onClick={() => savePermissions(user)}
              >
                {busyId === user.id ? 'Saving…' : 'Save access'}
              </button>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}

function WebsiteVisitorsTab() {
  const [search, setSearch] = useState('')
  const [appliedSearch, setAppliedSearch] = useState('')
  const [visitors, setVisitors] = useState([])
  const [page, setPage] = useState(1)
  const [pageCount, setPageCount] = useState(1)
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    setLoading(true)
    const params = new URLSearchParams({ page: String(page) })
    if (appliedSearch) params.set('search', appliedSearch)
    rootRequest(`/api/root/website-visitors?${params}`)
      .then(result => {
        if (!active) return
        setVisitors(result.visitors)
        setPage(result.page)
        setPageCount(result.pageCount)
        setTotal(result.total)
        setError('')
      })
      .catch(requestError => {
        if (active) setError(requestError.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [appliedSearch, page])

  function submitSearch(event) {
    event.preventDefault()
    setPage(1)
    setAppliedSearch(search.trim())
  }

  const exportBase = '/api/root/website-visitors?export=csv'
  const filteredExport = appliedSearch
    ? `${exportBase}&search=${encodeURIComponent(appliedSearch)}`
    : exportBase

  return (
    <section className="root-section">
      <div className="root-section-heading">
        <div><h2>Website visitors</h2><p>{total} unique phone numbers. Signed-in visits are counted once per account per day; guests are included only after contact-form consent.</p></div>
      </div>
      <div className="root-visitor-toolbar">
        <form className="root-visitor-search" role="search" onSubmit={submitSearch}>
          <input value={search} onChange={event => setSearch(event.target.value)} maxLength={120} placeholder="Search name, phone, or role" aria-label="Search website visitors" />
          <button className="root-primary-button" type="submit">Search</button>
        </form>
        <a className="root-secondary-button" href={exportBase} download>Export all CSV</a>
        <a className="root-secondary-button" href={filteredExport} download>Export filtered CSV</a>
      </div>
      {error && <p className="root-alert root-alert-error" role="alert">{error}</p>}
      {loading ? <p className="root-muted">Loading visitors…</p> : visitors.length === 0 ? (
        <div className="root-empty">No consented visitor records match this search.</div>
      ) : (
        <div className="root-user-list">
          {visitors.map(visitor => (
            <article className="root-user-card root-visitor-card" key={visitor.phone}>
              <div>
                <strong>{visitor.fullName || 'Name not provided'}</strong>
                <span><a href={`tel:${visitor.phone}`}>{visitor.phone}</a> · {visitor.role}</span>
                <small>{Number(visitor.visitCount)} visit{Number(visitor.visitCount) === 1 ? '' : 's'} · First {new Date(visitor.firstSeenAt).toLocaleString()} · Last {new Date(visitor.lastSeenAt).toLocaleString()}</small>
              </div>
            </article>
          ))}
        </div>
      )}
      <RootPagination page={page} pageCount={pageCount} onPageChange={setPage} label="Website visitors pagination" />
    </section>
  )
}

function RootBidRequestsTab() {
  const [search, setSearch] = useState('')
  const [appliedSearch, setAppliedSearch] = useState('')
  const [bids, setBids] = useState([])
  const [page, setPage] = useState(1)
  const [pageCount, setPageCount] = useState(1)
  const [total, setTotal] = useState(0)
  const [openThreadId, setOpenThreadId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadBids = useCallback(async (query, currentPage) => {
    setLoading(true)
    try {
      const params = new URLSearchParams({ page: String(currentPage) })
      if (query) params.set('search', query)
      const result = await rootRequest(`/api/root/bid-requests?${params}`)
      setBids(result.bids)
      setPage(result.page)
      setPageCount(result.pageCount)
      setTotal(result.total)
      setError('')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { loadBids(appliedSearch, page) }, [appliedSearch, loadBids, page])

  return (
    <section className="root-section">
      <div className="root-section-heading">
        <div><h2>Bid request oversight</h2><p>{total} customer requests broadcast to providers. Join their shared conversations.</p></div>
        <button className="root-secondary-button" type="button" onClick={() => loadBids(appliedSearch, page)}>Refresh</button>
      </div>
      <form className="root-visitor-search" role="search" onSubmit={event => {
        event.preventDefault()
        setPage(1)
        setAppliedSearch(search.trim())
      }}>
        <input value={search} onChange={event => setSearch(event.target.value)} maxLength={120} placeholder="Search product, customer, provider, or phone" aria-label="Search bid requests" />
        <button className="root-primary-button" type="submit">Search</button>
      </form>
      {error && <p className="root-alert root-alert-error" role="alert">{error}</p>}
      {loading ? <p className="root-muted">Loading bid requests…</p> : bids.length === 0 ? (
        <div className="root-empty">No bid requests match this search.</div>
      ) : (
        <div className="root-user-list">
          {bids.map(bid => (
            <article className="root-user-card root-bid-review-card" key={bid.id}>
              <div>
                <strong>{bid.productName} · {bid.status}</strong>
                <span>{bid.category} · Customer {bid.customerName} ({bid.customerPhone}) · Provider {bid.providerName} ({bid.providerPhone})</span>
                {bid.message && <small>Initial request: {bid.message}</small>}
                <small>{Number(bid.messageCount)} thread message{Number(bid.messageCount) === 1 ? '' : 's'} · {new Date(bid.createdAt).toLocaleString()}</small>
                <button className="root-secondary-button" type="button" onClick={() => setOpenThreadId(current => current === bid.id ? null : bid.id)}>
                  {openThreadId === bid.id ? 'Hide conversation' : 'Open / reply to conversation'}
                </button>
                {openThreadId === bid.id && <BidRequestThread endpoint={`/api/root/bid-requests/${bid.id}/messages`} />}
              </div>
            </article>
          ))}
        </div>
      )}
      <RootPagination page={page} pageCount={pageCount} onPageChange={setPage} label="Bid request pagination" />
    </section>
  )
}

function DepositReviewTab() {
  const [deposits, setDeposits] = useState([])
  const [selectedId, setSelectedId] = useState(null)
  const [deposit, setDeposit] = useState(null)
  const [page, setPage] = useState(1)
  const [pageCount, setPageCount] = useState(1)
  const [total, setTotal] = useState(0)
  const [reviewFields, setReviewFields] = useState({})
  const [verifiedAmount, setVerifiedAmount] = useState('')
  const [receiverAccount, setReceiverAccount] = useState('')
  const [reviewNote, setReviewNote] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const loadQueue = useCallback(async (currentPage = page) => {
    setLoading(true)
    try {
      const result = await rootRequest(`/api/admin/deposits?page=${currentPage}`)
      setDeposits(result.deposits || [])
      setPage(result.page)
      setPageCount(result.pageCount)
      setTotal(result.total)
      setSelectedId(current => result.deposits.some(item => item.id === current)
        ? current
        : result.deposits[0]?.id || null)
      setError('')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }, [page])

  useEffect(() => { loadQueue() }, [loadQueue])

  useEffect(() => {
    if (!selectedId) {
      setDeposit(null)
      return undefined
    }
    let active = true
    rootRequest(`/api/admin/deposits/${selectedId}`)
      .then(result => {
        if (!active) return
        setDeposit(result.deposit)
        setReviewFields(result.deposit.verificationFields || {})
        setVerifiedAmount(String(result.deposit.verifiedAmount || result.deposit.extractedAmount || result.deposit.expectedAmount || ''))
        setReceiverAccount(result.deposit.receiverAccount || '')
        setReviewNote('')
      })
      .catch(requestError => {
        if (active) setError(requestError.message)
      })
    return () => { active = false }
  }, [selectedId])

  async function review(action) {
    if (!deposit) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const payload = action === 'reject'
        ? { review_note: reviewNote }
        : {
          review_note: reviewNote,
          transactionId: reviewFields.transactionId || deposit.transactionId || '',
          verifiedAmount: Number(verifiedAmount),
          receiverAccount,
          fields: reviewFields,
        }
      const result = await rootRequest(`/api/admin/deposits/${deposit.id}/${action}`, {
        method: 'POST',
        body: JSON.stringify(payload),
      })
      if (result.status === 'DUPLICATE') {
        setNotice(`Marked duplicate of deposit #${result.duplicateOf}. No wallet credit was issued.`)
      } else {
        setNotice(action === 'approve'
          ? `${result.status}: ${Number(result.verifiedAmount || verifiedAmount).toLocaleString()} ETB credited.`
          : 'Deposit rejected. No wallet credit was issued.')
      }
      setDeposit(null)
      setSelectedId(null)
      await loadQueue(page)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const bank = BANKS_CONFIG.find(item => item.id === deposit?.bank)

  return (
    <section className="root-section">
      <div className="root-section-heading">
        <div><h2>Deposit verification review</h2><p>{total} deposit{total === 1 ? '' : 's'} awaiting a manual decision. Accepting credits the customer or agent deposit wallet once.</p></div>
        <button className="root-secondary-button" type="button" onClick={() => loadQueue(page)}>Refresh</button>
      </div>
      {error && <p className="root-alert root-alert-error" role="alert">{error}</p>}
      {notice && <p className="root-alert root-alert-success" role="status">{notice}</p>}
      {loading ? <p className="root-muted">Loading review queue…</p> : deposits.length === 0 ? (
        <div className="root-empty">No deposits are waiting for review.</div>
      ) : (
        <div className="root-deposit-review-layout">
          <nav className="root-deposit-review-queue" aria-label="Pending deposits">
            {deposits.map(item => (
              <button
                type="button"
                className={selectedId === item.id ? 'active' : ''}
                key={item.id}
                onClick={() => setSelectedId(item.id)}
              >
                <strong>#{item.id} · {item.bank.toUpperCase()}</strong>
                <span>{item.transactionId || 'Transaction ID needs review'}</span>
                <small>{item.customerName} · {new Date(item.createdAt).toLocaleString()}</small>
              </button>
            ))}
            <RootPagination page={page} pageCount={pageCount} onPageChange={setPage} label="Pending deposits pagination" />
          </nav>
          {!deposit ? <p className="root-muted">Select a deposit to review.</p> : (
            <article className="root-panel root-deposit-review-detail">
              <div className="root-section-heading">
                <div>
                  <h3>Deposit #{deposit.id} · {bank?.label || deposit.bank}</h3>
                  <p>{deposit.customerName} · {deposit.customerPhone} · {deposit.sourceType} · {new Date(deposit.createdAt).toLocaleString()}</p>
                </div>
                <span className="root-payment-status status-pending_review">PENDING REVIEW</span>
              </div>
              <div className="root-deposit-review-facts">
                <span>Extracted amount: {deposit.extractedAmount ? `${Number(deposit.extractedAmount).toLocaleString()} ETB` : 'Not found'}</span>
                <span>Expected amount: {deposit.expectedAmount ? `${Number(deposit.expectedAmount).toLocaleString()} ETB` : 'Not specified'}</span>
                {deposit.senderName && <span>Sender: {deposit.senderName}</span>}
                {deposit.receiverAccount && <span>Detected receiver: {deposit.receiverAccount}</span>}
                {deposit.reviewNote && <span>Review reason: {deposit.reviewNote}</span>}
              </div>
              {deposit.rawSms && <details open><summary>Original SMS</summary><pre>{deposit.rawSms}</pre></details>}
              {deposit.imageBase64 && (
                <details open>
                  <summary>Transfer screenshot · {deposit.imageName}</summary>
                  <img
                    className="root-deposit-review-image"
                    src={`data:${deposit.imageMimeType};base64,${deposit.imageBase64}`}
                    alt={`Deposit ${deposit.id} transfer screenshot`}
                  />
                </details>
              )}
              <details>
                <summary>Verify.et / OCR provider response</summary>
                <pre>{JSON.stringify(deposit.providerResponse || {}, null, 2)}</pre>
              </details>
              <div className="root-deposit-review-fields">
                {(bank?.fields || []).map(field => (
                  <label className="root-field" key={field.id}>
                    <span>{field.label}{field.required ? ' *' : ''}</span>
                    <input
                      value={reviewFields[field.id] || ''}
                      maxLength={field.maxLength || 120}
                      inputMode={field.inputMode}
                      pattern={field.pattern}
                      onChange={event => setReviewFields(current => ({ ...current, [field.id]: event.target.value }))}
                    />
                  </label>
                ))}
                <label className="root-field">
                  <span>Verified amount (ETB)</span>
                  <input type="number" min="0.01" max="10000000" step="0.01" value={verifiedAmount} onChange={event => setVerifiedAmount(event.target.value)} />
                </label>
                <label className="root-field">
                  <span>Verified receiver account / phone</span>
                  <input value={receiverAccount} onChange={event => setReceiverAccount(event.target.value)} maxLength={120} />
                </label>
                <label className="root-field root-deposit-review-note">
                  <span>Review note (required for rejection)</span>
                  <textarea value={reviewNote} onChange={event => setReviewNote(event.target.value)} rows={3} maxLength={1000} />
                </label>
              </div>
              <div className="root-deposit-review-actions">
                <button className="root-secondary-button" type="button" disabled={busy || !reviewNote.trim()} onClick={() => review('reject')}>
                  {busy ? 'Saving…' : 'Reject deposit'}
                </button>
                <button className="root-primary-button" type="button" disabled={busy} onClick={() => review('approve')}>
                  {busy ? 'Saving…' : 'Accept and credit wallet'}
                </button>
              </div>
            </article>
          )}
        </div>
      )}
    </section>
  )
}

function RootSearchTab({ query }) {
  const [groups, setGroups] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (query.trim().length < 2) {
      setGroups([])
      setLoading(false)
      setError('')
      return undefined
    }
    let active = true
    setLoading(true)
    setError('')
    rootRequest(`/api/root/search?q=${encodeURIComponent(query)}`)
      .then(result => {
        if (active) setGroups(result.results)
      })
      .catch(requestError => {
        if (active) setError(requestError.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [query])

  return (
    <section className="root-section">
      <div className="root-section-heading"><div><h2>Portal search</h2><p>Results are limited to the sections your account is allowed to access.</p></div></div>
      {query.length < 2 && <p className="root-muted">Enter at least two characters in the search box above.</p>}
      {loading && <p className="root-muted">Searching…</p>}
      {error && <p className="root-alert root-alert-error" role="alert">{error}</p>}
      {!loading && query.length >= 2 && groups.length === 0 && !error && <div className="root-empty">No matching content found in your accessible sections.</div>}
      <div className="root-search-groups">
        {groups.map(group => (
          <section className="root-search-group" key={group.title}>
            <h3>{group.title}</h3>
            {group.results.map((item, index) => (
              <a className="root-search-result" href={item.href} key={`${item.href}-${index}`}>
                <strong>{item.label}</strong><span>{item.detail}</span>
              </a>
            ))}
          </section>
        ))}
      </div>
    </section>
  )
}

export default function RootPortal() {
  const location = useLocation()
  const navigate = useNavigate()
  const [auth, setAuth] = useState({ checking: true, user: null, error: '' })
  const activeTab = rootTabs.find(tab => tab.path === location.pathname)?.id
    || (location.pathname === '/root/promotions' ? 'marketing' : 'dashboard')

  useEffect(() => {
    let active = true
    rootRequest('/api/root/session')
      .catch(error => {
        if (error.status === 401) return { user: null }
        throw error
      })
      .then(session => {
        if (active) {
          setAuth({ checking: false, user: session.user, error: '' })
        }
      })
      .catch(error => {
        if (active) setAuth(current => ({ ...current, checking: false, error: error.message }))
      })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (auth.user && location.pathname === '/root') navigate('/root/dashboard', { replace: true })
  }, [auth.user, location.pathname, navigate])

  useEffect(() => {
    if (location.pathname === '/root/promotions') {
      navigate('/root/marketing?section=listings', { replace: true })
    }
  }, [location.pathname, navigate])

  useEffect(() => {
    if (!auth.user) return undefined
    let active = true
    let inFlight = false
    const heartbeat = async () => {
      if (inFlight) return
      inFlight = true
      try {
        await rootRequest('/api/account/presence', { method: 'POST' })
      } catch (error) {
        if (active) console.error('Could not update staff presence:', error)
      } finally {
        inFlight = false
      }
    }
    heartbeat()
    const timer = window.setInterval(heartbeat, 10000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [auth.user])

  async function logout() {
    try {
      await rootRequest('/api/root/logout', { method: 'POST' })
      setAuth(current => ({ ...current, user: null }))
      navigate('/root', { replace: true })
    } catch (error) {
      setAuth(current => ({ ...current, error: error.message }))
    }
  }

  if (auth.checking) {
    return <main className="root-auth-screen"><p className="root-muted">Checking root access…</p></main>
  }
  if (auth.error && !auth.user) {
    return <main className="root-auth-screen"><p className="root-alert root-alert-error">{auth.error}</p></main>
  }
  if (!auth.user) {
    return (
      <RootAuth
        onAuthenticated={user => setAuth(current => ({ ...current, user }))}
      />
    )
  }

  const activeTabDefinition = rootTabs.find(tab => tab.id === activeTab)
  const canAccessTab = auth.user.role === 'root'
    || (!activeTabDefinition?.rootOnly
      && Array.isArray(auth.user.permissions)
      && auth.user.permissions.includes(activeTabDefinition ? rootTabPermission(activeTabDefinition) : activeTab))
  if (!canAccessTab) {
    return (
      <RootLayout user={auth.user} activeTab="dashboard" onLogout={logout}>
        <p className="root-alert root-alert-error">
          {auth.user.role === 'root'
            ? 'The requested portal section does not exist.'
            : activeTabDefinition?.rootOnly
              ? 'Only the root administrator can access this section.'
              : 'Root has not granted your staff account access to this section.'}
        </p>
      </RootLayout>
    )
  }

  const tabContent = {
    dashboard: <DashboardTab isRoot={auth.user.role === 'root'} />,
    control: <SettingsTab isRoot={auth.user.role === 'root'} controlPanel />,
    settings: <SettingsTab isRoot={auth.user.role === 'root'} />,
    imageStyle: <ListingImageStyleTab />,
    marketing: <MarketingTab />,
    messages: <MessagesTab />,
    supportChat: <RootSupportInbox />,
    bidRequests: <RootBidRequestsTab />,
    visitors: <WebsiteVisitorsTab />,
    search: <RootSearchTab query={new URLSearchParams(location.search).get('q') || ''} />,
    deposits: <DepositReviewTab />,
    providers: <ProviderReviewsTab />,
    orders: <OrdersTab />,
    purchases: <MarketplaceRequestsTab />,
    appointments: <AppointmentRequestsTab />,
    bookings: <MarketplaceRequestsTab bookedTab />,
    listedByAgent: <ListedByAgentTab />,
    payments: <PaymentGatewayTab />,
    rootWallet: <RootWalletTab />,
    wallets: <AgentWalletsTab />,
    withdrawals: <WithdrawalsReviewTab />,
    bookingPayments: <BookingBuyingPaymentTab />,
    privileges: <StaffPrivilegesTab />,
    accounts: <AccountConfigurationTab />,
    sms: <SmsConfigurationTab />,
    otpTest: <OtpTestTab />,
    users: <UsersTab currentUser={auth.user} />,
  }[activeTab] || <DashboardTab isRoot={auth.user.role === 'root'} />

  return (
    <RootLayout user={auth.user} activeTab={activeTab} onLogout={logout}>
      {auth.error && <p className="root-alert root-alert-error">{auth.error}</p>}
      {tabContent}
    </RootLayout>
  )
}
