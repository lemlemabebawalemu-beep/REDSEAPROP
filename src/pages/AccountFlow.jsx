import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useAccount } from '../contexts/AccountContext'
import { useLanguage } from '../contexts/LanguageContext'
import { useSiteSettings } from '../contexts/SiteSettingsContext'
import { ethiopianCities } from '../utils/ethiopianCities'
import {
  getMarketplaceCategoryLabel,
  marketplaceCategoryOptions,
  marketplacePropertyTypes,
} from '../utils/marketplaceCategories'
import { languages } from '../utils/translations'
import ListingShareButtons from '../components/ListingShareButtons'
import BidRequestThread from '../components/BidRequestThread'
import DepositVerification from '../components/DepositVerification'
import WithdrawalPanel from '../components/WithdrawalPanel'
import { AccountSupportChat } from '../components/SupportChat'
import './AccountFlow.css'

function RememberLoginCheckbox({ checked, onChange }) {
  return (
    <label className="phone-auth-remember">
      <input type="checkbox" checked={checked} onChange={onChange} />
      <span>
        <LoginBilingualText english="Keep me logged in for 30 days" amharic="ለ30 ቀናት ግብተው ይቆዩ" />
      </span>
    </label>
  )
}

const categoryOptions = marketplaceCategoryOptions
  .filter(option => option.id !== 'Other')
  .map(option => ({
    id: option.id,
    label: option.label,
    description: `Offer ${option.label.toLowerCase()} products or services.`,
  }))

const pageSize = 10

function LoginBilingualText({ english, amharic }) {
  const { language, t } = useLanguage()
  const text = language === 'Amharic' ? amharic : t(english)
  return (
    <span lang={language === 'Amharic' ? 'am' : 'en'}>{text}</span>
  )
}

function Pagination({ page, pageCount, onPageChange, label }) {
  if (pageCount <= 1) return null
  return (
    <nav className="provider-pagination" aria-label={label}>
      <button type="button" disabled={page === 1} onClick={() => onPageChange(page - 1)}>← Previous</button>
      <span>Page {page} of {pageCount}</span>
      <button type="button" disabled={page === pageCount} onClick={() => onPageChange(page + 1)}>Next →</button>
    </nav>
  )
}

async function submitJson(url, payload, method = 'POST') {
  const response = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  const result = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(result.error || `Request failed (${response.status}).`)
  return result
}

function CompleteOnboarding({ navigate }) {
  function finish() {
    navigate('/start')
  }

  const [slide, setSlide] = useState(0)
  const slides = [
    { label: 'Welcome', title: 'Find your next address.', text: 'Explore trusted homes, rentals, and room stays in one simple search.' },
    { label: 'Find', title: 'Search smarter.', text: 'Browse Home Buy, Home Rent, Room Book, and more property options.' },
    { label: 'List', title: 'Grow with confidence.', text: 'Apply to list a property, share your availability, and manage bookings after approval.' },
  ]

  return (
    <main className="account-onboarding">
      <div className="account-onboarding-top">
        <Link className="account-brand" to="/marketplace">RP <span>{settings.brandName}</span></Link>
      </div>
      <section className="onboarding-panel">
        <div className={`onboarding-illustration onboarding-slide-${slide + 1}`} aria-hidden="true">
          <div className="onboarding-orbit orbit-one" />
          <div className="onboarding-orbit orbit-two" />
          <div className="onboarding-center-mark">RP</div>
          <span className="onboarding-float float-one">BUY</span>
          <span className="onboarding-float float-two">RENT</span>
          <span className="onboarding-float float-three">BOOK</span>
        </div>
        <div className="onboarding-copy">
          <span className="account-eyebrow">{slides[slide].label} · {slide + 1} / {slides.length}</span>
          <h1>{slides[slide].title}</h1>
          <p>{slides[slide].text}</p>
        </div>
        <div className="onboarding-controls">
          <div className="onboarding-dots" role="group" aria-label="Onboarding progress">
            {slides.map((item, index) => (
              <span
                key={item.label}
                className={index === slide ? 'active' : ''}
                aria-current={index === slide ? 'step' : undefined}
              />
            ))}
          </div>
          {slide > 0 && (
            <button className="account-secondary-button" onClick={() => setSlide(current => current - 1)}>Back</button>
          )}
          {slide < slides.length - 1
            ? <button className="account-primary-button" onClick={() => setSlide(current => current + 1)}>Next <span aria-hidden="true">→</span></button>
            : <button className="account-primary-button" onClick={finish}>Get started <span aria-hidden="true">→</span></button>}
        </div>
      </section>
    </main>
  )
}

export function OnboardingPage() {
  const navigate = useNavigate()
  return <CompleteOnboarding navigate={navigate} />
}

export function StartPage() {
  const settings = useSiteSettings()
  const navigate = useNavigate()

  function continueTo(role) {
    navigate(`/register?role=${role}`)
  }

  return (
    <main className="account-start-screen">
      <header className="account-onboarding-top">
        <Link className="account-brand" to="/marketplace">RP <span>{settings.brandName}</span></Link>
        <Link className="account-text-link" to="/login">Already have an account? <strong>Sign in</strong></Link>
      </header>
      <section className="account-start-content">
        <span className="account-eyebrow">WELCOME TO {settings.brandName}</span>
        <h1>How would you like to get started?</h1>
        <p>Choose your portal. You can search homes and rooms or list a property for buyers and renters.</p>
        <div className="account-choice-grid">
          <button className="account-choice-card" onClick={() => continueTo('customer')}>
            <span className="choice-icon">⌕</span>
            <span className="choice-kicker">FOR MY NEXT MOVE</span>
            <strong>Find a home</strong>
            <span>Browse trusted listings for buying, renting, or room booking.</span>
            <span className="choice-action">Create a search account <b aria-hidden="true">→</b></span>
          </button>
          <button className="account-choice-card provider-choice" onClick={() => continueTo('provider')}>
            <span className="choice-icon">↗</span>
            <span className="choice-kicker">FOR MY PROPERTY</span>
            <strong>List a property</strong>
            <span>Apply to publish homes, rentals, or rooms and manage bookings after approval.</span>
            <span className="choice-action">Apply as a host <b aria-hidden="true">→</b></span>
          </button>
        </div>
        <Link className="account-back-link" to="/marketplace">← Back to homepage</Link>
      </section>
    </main>
  )
}

export function AccountProfilePage() {
  const { user, isLoading, setUser, signOut } = useAccount()
  const settings = useSiteSettings()
  const navigate = useNavigate()
  const [editing, setEditing] = useState(false)
  const [profile, setProfile] = useState({ fullName: '', email: '', phone: '' })
  const [providerCategories, setProviderCategories] = useState([])
  const [categoryDraft, setCategoryDraft] = useState([])
  const [customCategory, setCustomCategory] = useState('')
  const [categoryRequests, setCategoryRequests] = useState([])
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (user) {
      setProfile({ fullName: user.fullName, email: user.email, phone: user.phone })
      return
    }
    if (!isLoading) navigate('/login', { replace: true })
  }, [user, isLoading, navigate])

  useEffect(() => {
    if (!user || user.role !== 'provider') return
    fetch('/api/provider/category-request')
      .then(async response => {
        const result = await response.json()
        if (!response.ok) throw new Error(result.error || 'Could not load provider categories.')
        setProviderCategories(result.categories || [])
        setCategoryDraft(result.categories || [])
        setCategoryRequests(result.requests || [])
      })
      .catch(requestError => setError(requestError.message))
  }, [user?.id, user?.role])

  function updateProfile(event) {
    setProfile(current => ({ ...current, [event.target.name]: event.target.value }))
  }

  function toggleProviderCategory(category) {
    setCategoryDraft(current => current.includes(category)
      ? current.filter(item => item !== category)
      : [...current, category])
  }

  function addProviderCustomCategory() {
    const category = customCategory.trim().replace(/\s+/g, ' ')
    if (!category || category.length > 60) {
      setError('Enter a category up to 60 characters.')
      return
    }
    if (!categoryDraft.some(item => item.toLowerCase() === category.toLowerCase())) {
      setCategoryDraft(current => [...current, category])
    }
    setCustomCategory('')
  }

  async function submitProviderCategoryRequest(event) {
    event.preventDefault()
    setError('')
    setNotice('')
    setBusy(true)
    try {
      const response = await fetch('/api/provider/category-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ categories: categoryDraft }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not send the category request.')
      setCategoryRequests(current => [{
        id: result.request.id,
        status: 'pending',
        requestedCategories: result.request.requestedCategories,
        currentCategories: providerCategories,
        createdAt: new Date().toISOString(),
      }, ...current])
      setNotice(result.message)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  async function saveProfile(event) {
    event.preventDefault()
    setError('')
    setNotice('')
    setBusy(true)
    try {
      const result = await submitJson('/api/auth/profile', profile, 'PATCH')
      setUser(result.user)
      setProfile({ fullName: result.user.fullName, email: result.user.email, phone: result.user.phone })
      setEditing(false)
      setNotice('Your profile has been updated.')
    } catch (saveError) {
      setError(saveError.message)
    } finally {
      setBusy(false)
    }
  }

  async function logout() {
    try {
      await signOut()
      navigate('/login', { replace: true })
    } catch (signOutError) {
      setError(signOutError.message)
    }
  }

  if (isLoading || !user) {
    return <main className="account-form-screen"><p>Loading account profile…</p></main>
  }

  const providerStatus = user.providerStatus || 'pending'

  return (
    <main className="account-form-screen">
      <header className="profile-page-header">
        <Link className="account-form-brand" to="/marketplace">RP <span>{settings.brandName}</span></Link>
        <div className="profile-page-actions">
          <Link className="account-secondary-button" to={user.role === 'provider' ? '/provider/dashboard' : '/'}>Back</Link>
          <button className="account-text-button" onClick={logout}>Sign out</button>
        </div>
      </header>
      <section className="account-form-card profile-card">
        <span className="account-eyebrow">{user.role === 'provider' ? 'PROVIDER ACCOUNT' : 'CUSTOMER ACCOUNT'}</span>
        <h1>My profile</h1>
        {editing ? (
          <form className="account-form-fields" onSubmit={saveProfile}>
            <label className="account-field">
              <span>Full name</span>
              <input name="fullName" value={profile.fullName} onChange={updateProfile} autoComplete="name" maxLength="120" required />
            </label>
            <label className="account-field">
              <span>Email address</span>
              <input name="email" type="email" value={profile.email} onChange={updateProfile} autoComplete="email" maxLength="120" required />
            </label>
            <label className="account-field">
              <span>Phone number</span>
              <input name="phone" type="tel" value={profile.phone} onChange={updateProfile} autoComplete="tel" maxLength="40" required />
            </label>
            {error && <p className="account-error" role="alert">{error}</p>}
            <div className="account-form-actions">
              <button className="account-secondary-button" type="button" onClick={() => {
                setProfile({ fullName: user.fullName, email: user.email, phone: user.phone })
                setEditing(false)
                setError('')
              }}>Cancel</button>
              <button className="account-primary-button" type="submit" disabled={busy}>
                {busy ? 'Saving…' : 'Save changes'}
              </button>
            </div>
          </form>
        ) : (
          <>
            <dl className="profile-details">
              <div><dt>Full name</dt><dd>{user.fullName}</dd></div>
              <div><dt>Email address</dt><dd>{user.email}</dd></div>
              <div><dt>Phone number</dt><dd>{user.phone}</dd></div>
              {user.role === 'provider' && (
                <div><dt>Provider application</dt><dd>{providerStatus}</dd></div>
              )}
            </dl>
            {error && <p className="account-error" role="alert">{error}</p>}
            {notice && <p className="profile-notice" role="status">{notice}</p>}
            <button className="account-primary-button" onClick={() => {
              setNotice('')
              setEditing(true)
            }}>Edit profile</button>
            {user.role === 'provider' && (
              <section className="profile-category-section">
                <h2>Provider categories</h2>
                <p>Current categories: {(providerCategories || []).join(', ') || 'None'}</p>
                <form className="account-form-fields" onSubmit={submitProviderCategoryRequest}>
                  <div className="provider-category-grid">
                    {marketplaceCategoryOptions.map(item => (
                      <label
                        className={`provider-category-option${categoryDraft.includes(item.id) ? ' selected' : ''}`}
                        key={item.id}
                      >
                        <input
                          type="checkbox"
                          checked={categoryDraft.includes(item.id)}
                          onChange={() => toggleProviderCategory(item.id)}
                        />
                        <strong>{item.label}</strong>
                        <small>{item.description}</small>
                      </label>
                    ))}
                  </div>
                  <div className="provider-add-category">
                    <input
                      aria-label="Custom provider category"
                      placeholder="Add or change to another category"
                      maxLength="60"
                      value={customCategory}
                      onChange={event => setCustomCategory(event.target.value)}
                    />
                    <button type="button" className="account-secondary-button" onClick={addProviderCustomCategory}>
                      Add category
                    </button>
                  </div>
                  {categoryDraft.filter(category =>
                    !marketplaceCategoryOptions.some(option => option.id === category)
                  ).map(category => (
                    <button
                      type="button"
                      className="provider-custom-category"
                      key={category}
                      onClick={() => toggleProviderCategory(category)}
                    >
                      {category} ×
                    </button>
                  ))}
                  {categoryRequests[0] && (
                    <p className="profile-notice">
                      Latest category request: {categoryRequests[0].status}
                      {categoryRequests[0].reviewNote ? ` — ${categoryRequests[0].reviewNote}` : ''}
                    </p>
                  )}
                  <button className="account-primary-button" type="submit" disabled={busy}>
                    {busy ? 'Sending…' : 'Send category update request'}
                  </button>
                </form>
              </section>
            )}
          </>
        )}
      </section>
      {user.role === 'customer' && (
        <section className="account-form-card profile-provider-card">
          <span className="account-eyebrow">GROW WITH THE COMMUNITY</span>
          <h2>Become a provider</h2>
          <p>Apply to offer products to the community. Your provider tools unlock after the administration team approves your application.</p>
          <Link className="account-primary-button" to="/register?role=provider&upgrade=true">Become a provider</Link>
        </section>
      )}
    </main>
  )
}

function ProviderDocuments({ onChange }) {
  const [error, setError] = useState('')

  async function handleFiles(event) {
    const selected = Array.from(event.target.files || [])
    setError('')
    if (selected.length > 3) {
      setError('Choose up to three documents.')
      event.target.value = ''
      onChange([])
      return
    }

    try {
      const documents = await Promise.all(selected.map(file => new Promise((resolve, reject) => {
        if (file.size < 8 || file.size > 2 * 1024 * 1024) {
          reject(new Error(`${file.name}: each file must be between 8 bytes and 2 MB.`))
          return
        }
        if (!['application/pdf', 'image/jpeg', 'image/png'].includes(file.type)) {
          reject(new Error(`${file.name}: upload a PDF, JPG, or PNG.`))
          return
        }
        const reader = new FileReader()
        reader.onload = () => resolve({
          name: file.name,
          type: file.type,
          dataBase64: String(reader.result).split(',')[1],
        })
        reader.onerror = () => reject(new Error(`Could not read ${file.name}.`))
        reader.readAsDataURL(file)
      })))

      if (documents.reduce((total, item) => total + item.dataBase64.length * 0.75, 0) > 5 * 1024 * 1024) {
        throw new Error('Combined document size must be 5 MB or less.')
      }
      onChange(documents)
    } catch (fileError) {
      setError(fileError.message)
      event.target.value = ''
      onChange([])
    }
  }

  return (
    <div className="provider-upload-field">
      <label className="account-field">
        <span>Business documents <b>Required</b></span>
        <input type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" multiple onChange={handleFiles} />
        <small>Upload 1-3 PDF, JPG, or PNG files. Maximum 2 MB each.</small>
      </label>
      {error && <p className="account-error" role="alert">{error}</p>}
    </div>
  )
}

export function RegisterPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { user, isLoading, setUser } = useAccount()
  const siteSettings = useSiteSettings()
  const loginStyle = siteSettings.loginStyle || 'phone_otp'
  const role = searchParams.get('role') === 'provider' ? 'provider' : 'customer'
  const isUpgrade = role === 'provider' && searchParams.get('upgrade') === 'true'
  const [step, setStep] = useState(isUpgrade ? 3 : 1)
  const [account, setAccount] = useState({ fullName: '', email: '', username: '', phone: '', password: '', confirmPassword: '' })
  const [categories, setCategories] = useState([])
  const [customCategory, setCustomCategory] = useState('')
  const [documents, setDocuments] = useState([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!isUpgrade || isLoading) return
    if (!user) navigate('/login', { replace: true })
    else if (user.role === 'provider') navigate('/provider/dashboard', { replace: true })
  }, [isUpgrade, isLoading, user, navigate])

  useEffect(() => {
    if (!isUpgrade && role === 'customer' && siteSettings.settingsLoaded
      && !['phone_password', 'telegram_password'].includes(loginStyle)) {
      navigate('/login', { replace: true })
    }
  }, [isUpgrade, role, loginStyle, siteSettings.settingsLoaded, navigate])

  function updateAccount(event) {
    setAccount(current => ({ ...current, [event.target.name]: event.target.value }))
  }

  function toggleCategory(category) {
    setCategories(current => current.includes(category)
      ? current.filter(item => item !== category)
      : [...current, category])
  }

  function addCustomCategory(event) {
    event.preventDefault()
    const category = customCategory.trim().replace(/\s+/g, ' ')
    if (!category || category.length > 60) {
      setError('Enter a market category up to 60 characters.')
      return
    }
    if (!categories.some(item => item.toLowerCase() === category.toLowerCase())) {
      setCategories(current => [...current, category])
    }
    setCustomCategory('')
    setError('')
  }

  function continueProfile(event) {
    event.preventDefault()
    setError('')
    setStep(2)
  }

  function continuePassword(event) {
    event.preventDefault()
    setError('')
    if (account.password.length < 12) {
      setError('Use a password with at least 12 characters.')
      return
    }
    if (account.password !== account.confirmPassword) {
      setError('The passwords do not match.')
      return
    }
    if (role === 'provider') setStep(3)
  }

  async function submitRegistration(event) {
    event.preventDefault()
    setError('')
    if (role === 'provider' && categories.length === 0) {
      setError('Choose at least one provider category.')
      return
    }
    if (role === 'provider' && documents.length === 0) {
      setError('Upload at least one supporting document for administration review.')
      return
    }

    setBusy(true)
    const payload = isUpgrade ? {
      categories,
      licenseName: event.currentTarget.licenseName.value,
      licenseNumber: event.currentTarget.licenseNumber.value,
      documents,
    } : {
      fullName: account.fullName,
      ...(role === 'customer' ? { email: account.email } : {}),
      username: account.username,
      phone: account.phone,
      password: account.password,
      role,
      ...(role === 'provider' ? {
        categories,
        licenseName: event.currentTarget.licenseName.value,
        licenseNumber: event.currentTarget.licenseNumber.value,
        documents,
      } : {}),
    }

    try {
      const result = await submitJson(
        isUpgrade ? '/api/provider/application' : '/api/auth/register',
        payload,
      )
      setUser(result.user)
      if (role === 'provider') navigate('/provider/dashboard', { replace: true })
      else {
        navigate('/marketplace', { replace: true })
      }
    } catch (submitError) {
      setError(submitError.message)
    } finally {
      setBusy(false)
    }
  }

  if (isUpgrade && (isLoading || !user || user.role !== 'customer')) {
    return <main className="account-form-screen"><p>Checking your account…</p></main>
  }
  if (!isUpgrade && role === 'customer' && !['phone_password', 'telegram_password'].includes(loginStyle)) {
    return <main className="account-form-screen"><p>Opening the configured signup method…</p></main>
  }

  return (
    <main className="account-form-screen">
      <Link className="account-form-brand" to="/">RP <span>{siteSettings.brandName}</span></Link>
      <section className="account-form-card">
        <Link className="account-back-link" to={isUpgrade ? '/profile' : '/start'}>{isUpgrade ? '← Back to profile' : '← Change portal'}</Link>
        <span className="account-eyebrow">{role === 'provider' ? 'PROPERTY APPLICATION' : 'FIND A HOME'}</span>
        <h1>{role === 'provider' ? isUpgrade ? 'Apply to become a host' : 'Create your property account' : step === 1 ? 'Start your search' : 'Set your password'}</h1>
        <p className="account-form-intro">
          {isUpgrade
            ? 'Your account details are already saved. Select your categories and submit the required documents for review.'
            : role === 'provider'
            ? 'Create your account, select property categories, and send your supporting documents to administration for review.'
            : step === 1 ? 'Start with your name and contact details.' : `Your account will take you to the ${siteSettings.brandName} homepage.`}
        </p>
        {!isUpgrade && <div className="account-stepper">
          <span className={step >= 1 ? 'active' : ''}>1 <small>Your details</small></span>
          <i />
          <span className={step >= 2 ? 'active' : ''}>2 <small>Password</small></span>
          {role === 'provider' && <><i /><span className={step >= 3 ? 'active' : ''}>3 <small>Application</small></span></>}
        </div>}

        {step === 1 ? (
          <form className="account-form-fields" onSubmit={continueProfile}>
            <label className="account-field">
              <span>Full name</span>
              <input name="fullName" value={account.fullName} onChange={updateAccount} autoComplete="name" maxLength="120" required />
            </label>
            {role === 'customer' && (
              <label className="account-field">
                <span>Email address</span>
                <input name="email" type="email" value={account.email} onChange={updateAccount} autoComplete="email" maxLength="120" required />
              </label>
            )}
            {loginStyle !== 'phone_otp' && (
              <label className="account-field">
                <span>Username <b>3-30 letters, numbers, . _ -</b></span>
                <input
                  name="username"
                  value={account.username}
                  onChange={updateAccount}
                  autoComplete="username"
                  minLength="3"
                  maxLength="30"
                  pattern="[A-Za-z0-9_.-]{3,30}"
                  required
                />
              </label>
            )}
            <label className="account-field">
              <span>Phone number</span>
              <input name="phone" type="tel" value={account.phone} onChange={updateAccount} autoComplete="tel" maxLength="40" required />
            </label>
            {error && <p className="account-error" role="alert">{error}</p>}
            <button className="account-primary-button full-width" type="submit">
              Next <span aria-hidden="true">→</span>
            </button>
          </form>
        ) : role === 'provider' && step === 3 ? (
          <form className="account-form-fields" onSubmit={submitRegistration}>
            <div className="account-field">
              <span>What would you like to provide? <b>Select all that apply</b></span>
              <div className="provider-category-grid">
                {categoryOptions.map(item => (
                  <label className={`provider-category-option${categories.includes(item.id) ? ' selected' : ''}`} key={item.id}>
                    <input type="checkbox" checked={categories.includes(item.id)} onChange={() => toggleCategory(item.id)} />
                    <strong>{item.label}</strong>
                    <small>{item.description}</small>
                  </label>
                ))}
              </div>
              <div className="provider-add-category">
                <input
                  aria-label="Custom market category"
                  placeholder="Add another market or service category"
                  maxLength="60"
                  value={customCategory}
                  onChange={event => setCustomCategory(event.target.value)}
                />
                <button className="account-secondary-button" type="button" onClick={addCustomCategory}>Add category</button>
              </div>
              {categories.filter(category => !categoryOptions.some(option => option.id === category)).map(category => (
                <button
                  className="provider-custom-category"
                  type="button"
                  key={category}
                  onClick={() => toggleCategory(category)}
                  aria-label={`Remove ${category} category`}
                >
                  {category} ×
                </button>
              ))}
            </div>
            <div className="account-optional-section">
              <strong>License details <span>Optional</span></strong>
              <p>Include a licensing agent or license information if available. You can still submit your application without it.</p>
              <div className="account-optional-grid">
                <label className="account-field">
                  <span>License / agent name <b>Optional</b></span>
                  <input name="licenseName" maxLength="120" />
                </label>
                <label className="account-field">
                  <span>License number <b>Optional</b></span>
                  <input name="licenseNumber" maxLength="80" />
                </label>
              </div>
            </div>
            <ProviderDocuments onChange={setDocuments} />
            {error && <p className="account-error" role="alert">{error}</p>}
            <div className="account-form-actions">
              <button className="account-secondary-button" type="button" onClick={() => isUpgrade ? navigate('/profile') : setStep(2)}>Back</button>
              <button className="account-primary-button" type="submit" disabled={busy}>
                {busy ? 'Submitting…' : 'Submit for review'}
              </button>
            </div>
          </form>
        ) : (
          <form className="account-form-fields" onSubmit={role === 'customer' ? submitRegistration : continuePassword}>
            <label className="account-field">
              <span>Password <b>12+ characters</b></span>
              <input name="password" type="password" value={account.password} onChange={updateAccount} autoComplete="new-password" minLength="12" required />
            </label>
            <label className="account-field">
              <span>Confirm password</span>
              <input name="confirmPassword" type="password" value={account.confirmPassword} onChange={updateAccount} autoComplete="new-password" minLength="12" required />
            </label>
            {error && <p className="account-error" role="alert">{error}</p>}
            <div className="account-form-actions">
              <button className="account-secondary-button" type="button" onClick={() => setStep(1)}>Back</button>
              {role === 'customer'
                ? <button className="account-primary-button" type="submit" disabled={busy}>{busy ? 'Creating account…' : 'Join and continue'}</button>
                : <button className="account-primary-button" type="submit">Next <span aria-hidden="true">→</span></button>}
            </div>
          </form>
        )}
        <p className="account-existing-link">Already registered? <Link to="/login">Sign in</Link></p>
      </section>
    </main>
  )
}

export function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { setUser } = useAccount()
  const siteSettings = useSiteSettings()
  const { language, setLanguage } = useLanguage()
  const loginStyle = siteSettings.loginStyle || 'phone_otp'
  const [step, setStep] = useState('portal')
  const [portal, setPortal] = useState('')
  const [phone, setPhone] = useState('+251')
  const [code, setCode] = useState('')
  const [credentials, setCredentials] = useState({ identifier: '', password: '' })
  const [keepLoggedIn, setKeepLoggedIn] = useState(false)
  const [telegramOtp, setTelegramOtp] = useState('')
  const [passwordReset, setPasswordReset] = useState({ code: '', password: '', username: '' })
  const [profile, setProfile] = useState({ fullName: '', address: '', city: '', language: 'English' })
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [telegramBotUrl, setTelegramBotUrl] = useState('')
  const [telegramStatusError, setTelegramStatusError] = useState('')
  const [languageMenuOpen, setLanguageMenuOpen] = useState(false)

  useEffect(() => {
    let active = true
    fetch('/api/auth/telegram/bot')
      .then(async response => {
        const result = await response.json()
        if (!response.ok) throw new Error(result.error || 'Could not load Telegram sign-in.')
        if (active) setTelegramBotUrl(result.botUrl || '')
      })
      .catch(requestError => {
        if (active) setTelegramStatusError(requestError.message)
      })
    return () => { active = false }
  }, [])

  async function sendCode(event) {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      const result = await submitJson('/api/auth/otp/request', {
        phone,
        portal,
      })
      setPhone(result.phone)
      setStep('otp')
      setNotice(result.delivery === 'root_test_inbox'
        ? 'Test code created. Ask the administrator to read it from the Root OTP test tab.'
        : '')
      if (result.demoCode) {
        setCode(result.demoCode)
        setError('')
      }
    } catch (submitError) {
      setError(submitError.message)
    } finally {
      setBusy(false)
    }
  }

  function choosePortal(selectedPortal) {
    setPortal(selectedPortal)
    setStep(['phone_otp', 'otp_test'].includes(loginStyle) ? 'phone' : 'credentials')
    setError('')
  }

  function finishLogin(user) {
    setUser(user)
    if (user.role === 'provider') navigate('/provider/dashboard', { replace: true })
    else {
      const from = location.state?.from
      const returnPath = typeof from?.pathname === 'string'
        && from.pathname.startsWith('/')
        && !from.pathname.startsWith('//')
        && from.pathname !== '/login'
        ? `${from.pathname}${from.search || ''}${from.hash || ''}`
        : '/marketplace'
      navigate(returnPath, { replace: true })
    }
  }

  async function submitPasswordLogin(event) {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      const result = await submitJson('/api/auth/login', {
        identifier: credentials.identifier,
        password: credentials.password,
        rememberMe: keepLoggedIn,
      })
      if (result.requiresTelegramOtp) {
        setTelegramOtp('')
        setStep('telegram-otp')
        setNotice('A one-time code was sent to your linked Telegram chat.')
      } else {
        finishLogin(result.user)
      }
    } catch (submitError) {
      setError(submitError.message)
    } finally {
      setBusy(false)
    }
  }

  async function verifyTelegramOtp(event) {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      const result = await submitJson('/api/auth/telegram/otp/verify', {
        identifier: credentials.identifier,
        code: telegramOtp,
        rememberMe: keepLoggedIn,
      })
      finishLogin(result.user)
    } catch (submitError) {
      setError(submitError.message)
    } finally {
      setBusy(false)
    }
  }

  async function requestPasswordReset(event) {
    event.preventDefault()
    setError('')
    setNotice('')
    setBusy(true)
    try {
      const result = await submitJson('/api/auth/password-reset/request', { phone })
      setPhone(result.phone)
      setNotice(result.message)
      setStep('password-reset-code')
    } catch (submitError) {
      setError(submitError.message)
    } finally {
      setBusy(false)
    }
  }

  async function submitPasswordReset(event) {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      const result = await submitJson('/api/auth/password-reset/verify', {
        phone,
        ...passwordReset,
      })
      finishLogin(result.user)
    } catch (submitError) {
      setError(submitError.message)
    } finally {
      setBusy(false)
    }
  }

  async function verifyCode(event) {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      const result = await submitJson('/api/auth/otp/verify', {
        phone,
        code,
        portal,
        rememberMe: keepLoggedIn,
        ...(step === 'profile' ? profile : {}),
      })
      if (result.requiresProfile) {
        setStep('profile')
      } else {
        finishLogin(result.user)
      }

    } catch (submitError) {
      setError(submitError.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="phone-auth-screen">
      <section className="phone-auth-card">
        <div className="phone-auth-image" aria-hidden="true">
          <Link className="phone-auth-brand" to="/">
            <span>RP</span>
            <strong><LoginBilingualText english="RedSea Property" amharic="ሬድሲ ፕሮፐርቲ" /></strong>
          </Link>
          <div className="phone-auth-image-copy">
            <h2><LoginBilingualText english="Find a place that feels like home" amharic="እንደ ቤት የሚሰማ ቦታ ያግኙ" /></h2>
            <p><LoginBilingualText english="Homes, apartments and rooms across Ethiopia." amharic="በመላው ኢትዮጵያ ያሉ ቤቶችን፣ አፓርታማዎችን እና ክፍሎችን ያስሱ።" /></p>
          </div>
        </div>
        <div className="phone-auth-panel">
          <div className="phone-auth-language-switcher">
            <button
              type="button"
              className="phone-auth-language-button"
              aria-label="Change language / ቋንቋ ይቀይሩ"
              aria-haspopup="menu"
              aria-expanded={languageMenuOpen}
              onClick={() => setLanguageMenuOpen(open => !open)}
            >
              <span className="phone-auth-language-globe" aria-hidden="true">◎</span>
              <span>{languages.find(item => item.value === language)?.label || 'English'}</span>
              <span className="phone-auth-language-chevron" aria-hidden="true">{languageMenuOpen ? '⌃' : '⌄'}</span>
            </button>
            {languageMenuOpen && (
              <div className="phone-auth-language-menu" role="menu" aria-label="Choose language / ቋንቋ ይምረጡ">
                {languages.map(item => (
                  <button
                    type="button"
                    role="menuitemradio"
                    aria-checked={language === item.value}
                    className={language === item.value ? 'selected' : ''}
                    key={item.value}
                    onClick={() => {
                      setLanguage(item.value)
                      setLanguageMenuOpen(false)
                    }}
                  >
                    <span>{item.label}</span>
                    {language === item.value && <span aria-hidden="true">✓</span>}
                  </button>
                ))}
              </div>
            )}
          </div>
          {step === 'portal' && (
            <div className="phone-auth-portals">
              <span className="phone-auth-kicker"><LoginBilingualText english="CHOOSE YOUR PORTAL" amharic="የመግቢያ አይነት ይምረጡ" /></span>
              <h1><LoginBilingualText english="How do you want to continue?" amharic="እንዴት መቀጠል ይፈልጋሉ?" /></h1>
              <p><LoginBilingualText english="Choose the account that matches what you need today." amharic="ዛሬ ከፍላጎትዎ ጋር የሚስማማውን መለያ ይምረጡ።" /></p>
              <button type="button" className="phone-auth-portal-card" onClick={() => choosePortal('customer')}>
                <span aria-hidden="true">⌕</span>
                <strong><LoginBilingualText english="Find a home" amharic="ቤት ይፈልጉ" /></strong>
                <small><LoginBilingualText english="Customer portal · Buy, rent, or book a room" amharic="የደንበኛ መግቢያ · ቤት ይግዙ፣ ይከራዩ ወይም ክፍል ያስይዙ" /></small>
                <b><LoginBilingualText english="Continue as customer →" amharic="እንደ ደንበኛ ይቀጥሉ →" /></b>
              </button>
              <button type="button" className="phone-auth-portal-card provider" onClick={() => choosePortal('provider')}>
                <span aria-hidden="true">↗</span>
                <strong><LoginBilingualText english="Provider / agent" amharic="አቅራቢ / ወኪል" /></strong>
                <small><LoginBilingualText english="Agent portal · Manage and publish property listings" amharic="የወኪል መግቢያ · የንብረት ማስታወቂያዎችን ያስተዳድሩ እና ያትሙ" /></small>
                <b><LoginBilingualText english="Continue as provider →" amharic="እንደ አቅራቢ ይቀጥሉ →" /></b>
              </button>
              {loginStyle === 'phone_otp' && telegramBotUrl && (
                <div className="phone-auth-telegram-options">
                  <a href={`${telegramBotUrl}?start=customer`} target="_blank" rel="noreferrer">
                    <LoginBilingualText english="Customer login with Telegram ↗" amharic="በቴሌግራም እንደ ደንበኛ ይግቡ ↗" />
                  </a>
                  <a href={`${telegramBotUrl}?start=provider`} target="_blank" rel="noreferrer">
                    <LoginBilingualText english="Agent login with Telegram ↗" amharic="በቴሌግራም እንደ ወኪል ይግቡ ↗" />
                  </a>
                </div>
              )}
              {telegramStatusError && <p className="phone-auth-error" role="alert"><LoginBilingualText english={telegramStatusError} amharic="የቴሌግራም መግቢያ ማግኘት አልተቻለም። እባክዎ ቆይተው ይሞክሩ።" /></p>}
            </div>
          )}
          {step === 'phone' && (
            <form className="phone-auth-form" onSubmit={sendCode}>
              <span className="phone-auth-kicker">
                <LoginBilingualText
                  english={portal === 'provider' ? 'PROVIDER / AGENT' : 'CUSTOMER PORTAL'}
                  amharic={portal === 'provider' ? 'አቅራቢ / ወኪል' : 'የደንበኛ መግቢያ'}
                />
              </span>
              <h1>
                <LoginBilingualText
                  english={portal === 'provider' ? 'Agent phone login' : 'Sign in with your phone'}
                  amharic={portal === 'provider' ? 'በስልክ እንደ ወኪል ይግቡ' : 'በስልክ ይግቡ'}
                />
              </h1>
              <p>
                <LoginBilingualText
                  english={loginStyle === 'otp_test'
                    ? 'Enter an allowlisted test phone. The code will appear in the Root OTP test tab.'
                    : 'Enter your phone number and we’ll send you a verification code.'}
                  amharic={loginStyle === 'otp_test'
                    ? 'የሙከራ ስልክ ቁጥር ያስገቡ። ኮዱ በRoot OTP test ትር ይታያል።'
                    : 'ስልክ ቁጥርዎን ያስገቡ፤ የማረጋገጫ ኮድ እንልክልዎታለን።'}
                />
              </p>
              <label>
                <span><LoginBilingualText english="Phone number" amharic="ስልክ ቁጥር" /></span>
                <input
                  value={phone}
                  onChange={event => setPhone(event.target.value)}
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="+251 9XX XXX XXX"
                  required
                />
              </label>
              <RememberLoginCheckbox checked={keepLoggedIn} onChange={event => setKeepLoggedIn(event.target.checked)} />
              {error && <p className="phone-auth-error" role="alert"><LoginBilingualText english={error} amharic="ስልክ ቁጥሩን ማረጋገጥ አልተቻለም። እባክዎ ደግመው ይሞክሩ።" /></p>}
              <button type="submit" disabled={busy}>
                <LoginBilingualText english={busy ? 'Sending…' : 'Send code'} amharic={busy ? 'በመላክ ላይ…' : 'ኮድ ላክ'} />
              </button>
              {loginStyle === 'phone_otp' && telegramBotUrl && (
                <a className="phone-auth-list-property" href={`${telegramBotUrl}?start=${portal}`} target="_blank" rel="noreferrer">
                  <LoginBilingualText
                    english={`Continue as ${portal === 'provider' ? 'agent' : 'customer'} with Telegram ↗`}
                    amharic={`በቴሌግራም እንደ ${portal === 'provider' ? 'ወኪል' : 'ደንበኛ'} ይቀጥሉ ↗`}
                  />
                </a>
              )}
              {portal === 'provider' && (
                <Link className="phone-auth-list-property" to="/register?role=provider">
                  <LoginBilingualText english="List a property — request provider approval" amharic="ንብረት ያስመዝግቡ — የአቅራቢነት ፈቃድ ይጠይቁ" />
                </Link>
              )}
              <button type="button" className="phone-auth-secondary" onClick={() => { setStep('portal'); setError('') }}>
                <LoginBilingualText english="Change portal" amharic="የመግቢያ አይነት ይቀይሩ" />
              </button>
            </form>
          )}
          {step === 'credentials' && (
            <form className="phone-auth-form" onSubmit={submitPasswordLogin}>
              <span className="phone-auth-kicker">
                <LoginBilingualText
                  english={portal === 'provider' ? 'PROVIDER / AGENT' : 'CUSTOMER PORTAL'}
                  amharic={portal === 'provider' ? 'አቅራቢ / ወኪል' : 'የደንበኛ መግቢያ'}
                />
              </span>
              <h1><LoginBilingualText english="Sign in with your account" amharic="ወደ መለያዎ ይግቡ" /></h1>
              <p><LoginBilingualText english="Use your phone number or username and password." amharic="ስልክ ቁጥርዎን ወይም የተጠቃሚ ስምዎን ከይለፍ ቃል ጋር ያስገቡ።" /></p>
              <label>
                <span><LoginBilingualText english="Phone number or username" amharic="ስልክ ቁጥር ወይም የተጠቃሚ ስም" /></span>
                <input
                  value={credentials.identifier}
                  onChange={event => setCredentials(current => ({ ...current, identifier: event.target.value }))}
                  autoComplete="username"
                  required
                />
              </label>
              <label>
                <span><LoginBilingualText english="Password" amharic="የይለፍ ቃል" /></span>
                <input
                  type="password"
                  value={credentials.password}
                  onChange={event => setCredentials(current => ({ ...current, password: event.target.value }))}
                  autoComplete="current-password"
                  required
                />
              </label>
              <RememberLoginCheckbox checked={keepLoggedIn} onChange={event => setKeepLoggedIn(event.target.checked)} />
              {error && <p className="phone-auth-error" role="alert"><LoginBilingualText english={error} amharic="መግባት አልተቻለም። የገቡትን መረጃ ያረጋግጡ።" /></p>}
              {notice && <p role="status">{notice}</p>}
              <button type="submit" disabled={busy}>
                <LoginBilingualText english={busy ? 'Signing in…' : 'Sign in'} amharic={busy ? 'በመግባት ላይ…' : 'ግባ'} />
              </button>
              <button
                type="button"
                className="phone-auth-secondary"
                onClick={() => { setError(''); setNotice(''); setStep('password-reset-phone') }}
              >
                <LoginBilingualText english="Set or reset password with phone verification" amharic="በስልክ ማረጋገጫ የይለፍ ቃል ያዘጋጁ ወይም ይቀይሩ" />
              </button>
              {['phone_password', 'telegram_password'].includes(loginStyle) ? (
                <Link className="phone-auth-list-property" to={`/register?role=${portal}`}>
                  <LoginBilingualText english="Create an account" amharic="መለያ ይፍጠሩ" />
                </Link>
              ) : portal === 'customer' && telegramBotUrl ? (
                <a className="phone-auth-list-property" href={`${telegramBotUrl}?start=customer`} target="_blank" rel="noreferrer">
                  <LoginBilingualText english="New customer? Sign up with Telegram ↗" amharic="አዲስ ደንበኛ? በቴሌግራም ይመዝገቡ ↗" />
                </a>
              ) : portal === 'provider' ? (
                <Link className="phone-auth-list-property" to="/register?role=provider">
                  <LoginBilingualText english="Apply as a provider" amharic="እንደ አቅራቢ ያመልክቱ" />
                </Link>
              ) : telegramStatusError ? (
                <p className="phone-auth-error" role="alert"><LoginBilingualText english={telegramStatusError} amharic="የቴሌግራም መግቢያ ማግኘት አልተቻለም።" /></p>
              ) : portal === 'customer' ? (
                <p className="phone-auth-error" role="status">
                  <LoginBilingualText english="Telegram signup is unavailable until the Root administrator configures the bot." amharic="የሩት አስተዳዳሪው ቴሌግራምን እስኪያዋቅር ድረስ ምዝገባ አይገኝም።" />
                </p>
              ) : null}
              {loginStyle === 'telegram_password' && telegramBotUrl && (
                <a className="phone-auth-list-property" href={`${telegramBotUrl}?start=${portal}`} target="_blank" rel="noreferrer">
                <LoginBilingualText english="Link your Telegram account / get sign-in code ↗" amharic="ቴሌግራምዎን ያገናኙ / የመግቢያ ኮድ ያግኙ ↗" />
                </a>
              )}
              <button type="button" className="phone-auth-secondary" onClick={() => { setStep('portal'); setError('') }}>
                <LoginBilingualText english="Change portal" amharic="የመግቢያ አይነት ይቀይሩ" />
              </button>
            </form>
          )}
          {step === 'telegram-otp' && (
            <form className="phone-auth-form" onSubmit={verifyTelegramOtp}>
              <span className="phone-auth-kicker"><LoginBilingualText english="TELEGRAM VERIFICATION" amharic="የቴሌግራም ማረጋገጫ" /></span>
              <h1><LoginBilingualText english="Enter your sign-in code" amharic="የመግቢያ ኮድዎን ያስገቡ" /></h1>
              <p><LoginBilingualText english="We sent a six-digit code to your linked Telegram chat. It expires in five minutes." amharic="የስድስት አሃዝ ኮድ ከቴሌግራም ቻትዎ ተልኳል። በአምስት ደቂቃ ውስጥ ያልቃል።" /></p>
              <label>
                <span><LoginBilingualText english="One-time code" amharic="የአንድ ጊዜ ኮድ" /></span>
                <input value={telegramOtp} onChange={event => setTelegramOtp(event.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength="6" required />
              </label>
              <RememberLoginCheckbox checked={keepLoggedIn} onChange={event => setKeepLoggedIn(event.target.checked)} />
              {error && <p className="phone-auth-error" role="alert">{error}</p>}
              <button type="submit" disabled={busy || telegramOtp.length !== 6}>
                <LoginBilingualText english={busy ? 'Verifying…' : 'Verify and sign in'} amharic={busy ? 'በማረጋገጥ ላይ…' : 'አረጋግጥ እና ግባ'} />
              </button>
              <button type="button" className="phone-auth-secondary" onClick={() => { setStep('credentials'); setTelegramOtp(''); setError(''); setNotice('') }}>
                <LoginBilingualText english="Back to sign in" amharic="ወደ መግቢያ ተመለስ" />
              </button>
            </form>
          )}
          {step === 'password-reset-phone' && (
            <form className="phone-auth-form" onSubmit={requestPasswordReset}>
              <span className="phone-auth-kicker"><LoginBilingualText english="PASSWORD RECOVERY" amharic="የይለፍ ቃል መመለሻ" /></span>
              <h1><LoginBilingualText english="Verify your phone" amharic="ስልክዎን ያረጋግጡ" /></h1>
              <p><LoginBilingualText english="We’ll send a one-time code if this phone belongs to an account." amharic="ይህ ስልክ ከመለያ ጋር ከተያያዘ አንድ ጊዜ የሚጠቀም ኮድ እንልካለን።" /></p>
              <label>
                <span><LoginBilingualText english="Phone number" amharic="ስልክ ቁጥር" /></span>
                <input type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={event => setPhone(event.target.value)} required />
              </label>
              {error && <p className="phone-auth-error" role="alert">{error}</p>}
              <button type="submit" disabled={busy}>
                <LoginBilingualText english={busy ? 'Sending…' : 'Send recovery code'} amharic={busy ? 'በመላክ ላይ…' : 'የመመለሻ ኮድ ላክ'} />
              </button>
              <button type="button" className="phone-auth-secondary" onClick={() => { setStep('credentials'); setError('') }}>
                <LoginBilingualText english="Back to sign in" amharic="ወደ መግቢያ ተመለስ" />
              </button>
            </form>
          )}
          {step === 'password-reset-code' && (
            <form className="phone-auth-form" onSubmit={submitPasswordReset}>
              <span className="phone-auth-kicker"><LoginBilingualText english="PASSWORD RECOVERY" amharic="የይለፍ ቃል መመለሻ" /></span>
              <h1><LoginBilingualText english="Create a new password" amharic="አዲስ የይለፍ ቃል ይፍጠሩ" /></h1>
              {notice && <p role="status">{notice}</p>}
              <label>
                <span><LoginBilingualText english="6-digit recovery code" amharic="6 አሃዝ ያለው የመመለሻ ኮድ" /></span>
                <input
                  value={passwordReset.code}
                  onChange={event => setPasswordReset(current => ({ ...current, code: event.target.value.replace(/\D/g, '').slice(0, 6) }))}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength="6"
                  required
                />
              </label>
              <label>
                <span><LoginBilingualText english="New password (12+ characters)" amharic="አዲስ የይለፍ ቃል (12+ ፊደላት)" /></span>
                <input
                  type="password"
                  value={passwordReset.password}
                  onChange={event => setPasswordReset(current => ({ ...current, password: event.target.value }))}
                  autoComplete="new-password"
                  minLength="12"
                  maxLength="200"
                  required
                />
              </label>
              <label>
                <span><LoginBilingualText english="Username (optional)" amharic="የተጠቃሚ ስም (አማራጭ)" /></span>
                <input
                  value={passwordReset.username}
                  onChange={event => setPasswordReset(current => ({ ...current, username: event.target.value }))}
                  autoComplete="username"
                  minLength="3"
                  maxLength="30"
                  pattern="[A-Za-z0-9_.-]{3,30}"
                />
              </label>
              {error && <p className="phone-auth-error" role="alert">{error}</p>}
              <button type="submit" disabled={busy || passwordReset.code.length !== 6}>
                <LoginBilingualText english={busy ? 'Updating…' : 'Save password and sign in'} amharic={busy ? 'በማዘመን ላይ…' : 'የይለፍ ቃል አስቀምጥና ግባ'} />
              </button>
              <button type="button" className="phone-auth-secondary" onClick={() => { setStep('password-reset-phone'); setError('') }}>
                <LoginBilingualText english="Change phone number" amharic="ስልክ ቁጥሩን ይቀይሩ" />
              </button>
            </form>
          )}
          {step === 'otp' && (
            <form className="phone-auth-form" onSubmit={verifyCode}>
              <span className="phone-auth-kicker"><LoginBilingualText english="VERIFY PHONE" amharic="ስልክ ያረጋግጡ" /></span>
              <h1><LoginBilingualText english="Enter the 6-digit code" amharic="6 አሃዝ ያለውን ኮድ ያስገቡ" /></h1>
              <p>
                {loginStyle === 'otp_test'
                  ? <LoginBilingualText english="Test code shown in Root OTP test for" amharic="የሙከራ ኮዱ በRoot OTP test ለዚህ ቁጥር ይታያል" />
                  : <LoginBilingualText english="Code sent to" amharic="ኮዱ የተላከው ወደ" />}
                {' '}<strong>{phone}</strong>
              </p>
              {notice && <p role="status">{notice}</p>}
              <label>
                <span><LoginBilingualText english="Verification code" amharic="የማረጋገጫ ኮድ" /></span>
                <input
                  value={code}
                  onChange={event => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  placeholder="000000"
                  maxLength="6"
                  required
                />
              </label>
              <RememberLoginCheckbox checked={keepLoggedIn} onChange={event => setKeepLoggedIn(event.target.checked)} />
              {error && <p className="phone-auth-error" role="alert"><LoginBilingualText english={error} amharic="ኮዱን ማረጋገጥ አልተቻለም። እባክዎ ኮዱን ያረጋግጡና ደግመው ይሞክሩ።" /></p>}
              <button type="submit" disabled={busy || code.length !== 6}>
                <LoginBilingualText english={busy ? 'Verifying…' : 'Verify code'} amharic={busy ? 'በማረጋገጥ ላይ…' : 'ኮዱን ያረጋግጡ'} />
              </button>
              <button type="button" className="phone-auth-secondary" onClick={() => { setStep('phone'); setCode(''); setError('') }}>
                <LoginBilingualText english="Change phone number" amharic="ስልክ ቁጥሩን ይቀይሩ" />
              </button>
            </form>
          )}
          {step === 'profile' && (
            <form className="phone-auth-form phone-auth-profile" onSubmit={verifyCode}>
              <span className="phone-auth-kicker"><LoginBilingualText english="CREATE ACCOUNT" amharic="መለያ ይፍጠሩ" /></span>
              <h1><LoginBilingualText english="Tell us about you" amharic="ስለ እርስዎ ይንገሩን" /></h1>
              <p><LoginBilingualText english="We’ll set up your account automatically." amharic="መለያዎን በራስ-ሰር እናዘጋጃለን።" /></p>
              <label>
                <span><LoginBilingualText english="Full name" amharic="ሙሉ ስም" /></span>
                <input value={profile.fullName} onChange={event => setProfile(current => ({ ...current, fullName: event.target.value }))} autoComplete="name" required />
              </label>
              <label>
                <span><LoginBilingualText english="Address" amharic="አድራሻ" /></span>
                <input value={profile.address} onChange={event => setProfile(current => ({ ...current, address: event.target.value }))} autoComplete="street-address" required />
              </label>
              <div className="phone-auth-profile-grid">
                <label>
                  <span><LoginBilingualText english="City" amharic="ከተማ" /></span>
                  <select value={profile.city} onChange={event => setProfile(current => ({ ...current, city: event.target.value }))} required>
                    <option value="" disabled>Select city / ከተማ ይምረጡ</option>
                    {ethiopianCities.map(city => <option key={city}>{city}</option>)}
                  </select>
                </label>
                <fieldset className="phone-auth-language-options">
                  <legend>Language / ቋንቋ</legend>
                  {[
                    ['English', 'EN'],
                    ['Amharic', 'አማ'],
                    ['Afaan Oromoo', 'OR'],
                    ['Af Soomaali', 'SO'],
                    ['Afar', 'AA'],
                    ['Tigrigna', 'TG'],
                  ].map(([language, short]) => (
                    <button
                      key={language}
                      type="button"
                      className={profile.language === language ? 'selected' : ''}
                      onClick={() => setProfile(current => ({ ...current, language }))}
                      aria-pressed={profile.language === language}
                    >
                      <span>{short}</span>
                      <strong>{language}</strong>
                    </button>
                  ))}
                </fieldset>
              </div>
              <RememberLoginCheckbox checked={keepLoggedIn} onChange={event => setKeepLoggedIn(event.target.checked)} />
              {error && <p className="phone-auth-error" role="alert"><LoginBilingualText english={error} amharic="መለያዎን መፍጠር አልተቻለም። እባክዎ መረጃዎን ያረጋግጡና ደግመው ይሞክሩ።" /></p>}
              <button type="submit" disabled={busy}>
                <LoginBilingualText english={busy ? 'Creating account…' : 'Create account'} amharic={busy ? 'መለያ በመፍጠር ላይ…' : 'መለያ ይፍጠሩ'} />
              </button>
            </form>
          )}
        </div>
      </section>
    </main>
  )
}

export function ProviderDashboardPage() {
  const { user, isLoading, signOut } = useAccount()
  const siteSettings = useSiteSettings()
  const { language, setLanguage } = useLanguage()
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const [application, setApplication] = useState(null)
  const [listings, setListings] = useState([])
  const [bidRequests, setBidRequests] = useState([])
  const [purchaseRequests, setPurchaseRequests] = useState([])
  const [listingPage, setListingPage] = useState(1)
  const [purchasePage, setPurchasePage] = useState(1)
  const [paidAcceptedPage, setPaidAcceptedPage] = useState(1)
  const [appointmentPage, setAppointmentPage] = useState(1)
  const [bidPage, setBidPage] = useState(1)
  const [providerTab, setProviderTab] = useState('dashboard')
  const [openBidThreadId, setOpenBidThreadId] = useState(null)
  const [providerSearch, setProviderSearch] = useState('')
  const [navigationCounts, setNavigationCounts] = useState({
    dashboard: 0,
    wallet: 0,
    inquiries: 0,
    bidRequests: 0,
    chat: 0,
  })
  const [reportData, setReportData] = useState(null)
  const [reportFrom, setReportFrom] = useState('')
  const [reportTo, setReportTo] = useState('')
  const [reportError, setReportError] = useState('')
  const providerLoadInFlight = useRef(false)
  const [wallet, setWallet] = useState(null)
  const [walletLedger, setWalletLedger] = useState([])
  const [walletDepositAmount, setWalletDepositAmount] = useState('')
  const [walletDepositMethod, setWalletDepositMethod] = useState('fastpay')
  const [walletGatewayId, setWalletGatewayId] = useState('')
  const [walletGateways, setWalletGateways] = useState([])
  const [walletFastPayAccounts, setWalletFastPayAccounts] = useState([])
  const [walletFastPayAccountId, setWalletFastPayAccountId] = useState('')
  const [walletChapaEnabled, setWalletChapaEnabled] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [editingListingId, setEditingListingId] = useState(null)
  const [listingImagePreviews, setListingImagePreviews] = useState([])
  const [listingVideoPreview, setListingVideoPreview] = useState('')
  const listingVideoInputRef = useRef(null)
  const [listingDraft, setListingDraft] = useState({
    category: '',
    title: '',
    price: '',
    unit: '',
    description: '',
    city: '',
    country: 'Ethiopia',
    quantity: '1',
    ownerPhone: '',
    ownerName: '',
    propertyType: '',
    customerAction: '',
    condition: '',
    color: '',
    size: '',
    mass: '',
    massUnit: 'kg',
  })

  const [listingCustomCategory, setListingCustomCategory] = useState('')
  const [listingCustomPropertyType, setListingCustomPropertyType] = useState('')

  async function loadProviderData() {
    if (providerLoadInFlight.current) return
    providerLoadInFlight.current = true
    try {
      const sessionResponse = await fetch('/api/auth/session')
      const sessionResult = await sessionResponse.json()
      if (!sessionResponse.ok) throw new Error(sessionResult.error || 'Could not load account.')
      if (!sessionResult.user) {
        navigate('/login', { replace: true })
        return
      }
      if (sessionResult.user.role !== 'provider') {
        navigate('/marketplace', { replace: true })
        return
      }
      const applicationResponse = await fetch('/api/provider/application')
      const applicationResult = await applicationResponse.json()
      if (!applicationResponse.ok) throw new Error(applicationResult.error || 'Could not load provider application.')
      setApplication(applicationResult.application)

      if (applicationResult.application?.status === 'approved') {
        const [listingResponse, bidResponse, purchaseResponse, walletResponse] = await Promise.all([
          fetch('/api/provider/listings'),
          fetch('/api/provider/bid-requests'),
          fetch('/api/provider/purchase-requests'),
          fetch('/api/provider/wallet'),
        ])
        const [listingResult, bidResult, purchaseResult, walletResult] = await Promise.all([
          listingResponse.json(),
          bidResponse.json(),
          purchaseResponse.json(),
          walletResponse.json(),
        ])
        if (!listingResponse.ok) throw new Error(listingResult.error || 'Could not load provider listings.')
        if (!bidResponse.ok) throw new Error(bidResult.error || 'Could not load customer bid requests.')
        if (!purchaseResponse.ok) throw new Error(purchaseResult.error || 'Could not load booking inquiries.')
        if (!walletResponse.ok) throw new Error(walletResult.error || 'Could not load provider wallet.')
        setListings(listingResult.listings)
        setBidRequests(bidResult.bids)
        setPurchaseRequests(purchaseResult.requests)
        setWallet(walletResult.wallet)
        setWalletLedger(walletResult.ledger || [])
      }
    } finally {
      providerLoadInFlight.current = false
    }
  }

  useEffect(() => {
    const refresh = () => loadProviderData().catch(requestError => setError(requestError.message))
    refresh()
    const interval = window.setInterval(refresh, 30000)
    return () => window.clearInterval(interval)
  }, [])

  useEffect(() => {
    if (user?.role !== 'provider') return
    fetch('/api/account/visit').then(async response => {
      if (!response.ok) {
        const result = await response.json().catch(() => ({}))
        throw new Error(result.error || 'Could not record this account visit.')
      }
    }).catch(requestError => console.error('Could not record provider visit:', requestError))
  }, [location.pathname, user?.id, user?.role])

  useEffect(() => {
    if (user?.role !== 'provider') return undefined
    let active = true
    let inFlight = false
    const refresh = async () => {
      if (inFlight) return
      inFlight = true
      try {
        const response = await fetch('/api/account/nav-counts')
        const result = await response.json()
        if (!response.ok) throw new Error(result.error || 'Could not load agent navigation counts.')
        if (active) setNavigationCounts(result.counts || {})
      } catch (requestError) {
        if (active) setError(requestError.message)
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
  }, [user?.id, user?.role])

  useEffect(() => {
    if (user?.role !== 'provider' || !['dashboard', 'wallet', 'inquiries', 'bidRequests'].includes(providerTab)) return undefined
    let active = true
    fetch('/api/account/nav-read', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tab: providerTab }),
    }).catch(requestError => {
      if (active) console.error(`Could not mark agent ${providerTab} tab as read:`, requestError)
    })
    return () => { active = false }
  }, [providerTab, user?.id, user?.role])

  useEffect(() => {
    const txRef = searchParams.get('payment_ref')
    if (!txRef) return
    let active = true
    const verifyWalletDeposit = async () => {
      try {
        const response = await fetch(`/api/payments/chapa/verify?tx_ref=${encodeURIComponent(txRef)}`)
        const result = await response.json()
        if (!response.ok) throw new Error(result.error || 'Could not verify the wallet deposit.')
        if (!active) return
        setNotice('Wallet deposit confirmed and added to your balance.')
        await loadProviderData()
      } catch (requestError) {
        if (active) setError(requestError.message)
      } finally {
        if (active) {
          const nextParams = new URLSearchParams(searchParams)
          nextParams.delete('payment_ref')
          setSearchParams(nextParams, { replace: true })
        }
      }
    }
    verifyWalletDeposit()
    return () => { active = false }
  }, [searchParams, setSearchParams])

  useEffect(() => {
    if (providerTab !== 'reports') return undefined
    let active = true
    let inFlight = false
    const refresh = async () => {
      if (inFlight) return
      inFlight = true
      try {
        const query = new URLSearchParams()
        if (reportFrom) query.set('from', reportFrom)
        if (reportTo) query.set('to', reportTo)
        const response = await fetch(`/api/provider/analytics?${query.toString()}`)
        const result = await response.json()
        if (!response.ok) throw new Error(result.error || 'Could not load provider analytics.')
        if (active) {
          setReportData(result)
          setReportError('')
        }
      } catch (requestError) {
        if (active) setReportError(requestError.message)
      } finally {
        inFlight = false
      }
    }
    refresh()
    const interval = window.setInterval(refresh, 30000)
    return () => {
      active = false
      window.clearInterval(interval)
    }
  }, [providerTab, reportFrom, reportTo])

  useEffect(() => {
    fetch('/api/payments/methods')
      .then(response => response.json())
      .then(result => {
        setWalletGateways(result.methods?.gateways || [])
        const accounts = result.methods?.fastPay?.accounts || []
        setWalletFastPayAccounts(accounts)
        setWalletFastPayAccountId(String(accounts[0]?.id || ''))
        setWalletChapaEnabled(result.methods?.chapa?.enabled === true)
        const activeProvider = result.methods?.activeProvider || 'fastpay'
        if (activeProvider === 'chapa') setWalletDepositMethod('chapa')
        else if (activeProvider !== 'fastpay') {
          setWalletDepositMethod('gateway')
          setWalletGatewayId(activeProvider)
        }
      })
      .catch(requestError => setError(requestError.message))
  }, [])

  useEffect(() => {
    setListingPage(current => Math.min(current, Math.max(1, Math.ceil(listings.length / pageSize))))
  }, [listings.length])

  useEffect(() => {
    const unpaidCount = purchaseRequests.filter(request =>
      request.depositPaymentStatus !== 'paid'
      && request.purchasePaymentStatus !== 'paid'
      && Number(request.paidAmount || 0) <= 0).length
    setPurchasePage(current => Math.min(current, Math.max(1, Math.ceil(unpaidCount / pageSize))))
  }, [purchaseRequests])

  useEffect(() => {
    const paidCount = purchaseRequests.filter(request =>
      request.depositPaymentStatus === 'paid'
      || request.purchasePaymentStatus === 'paid'
      || Number(request.paidAmount || 0) > 0).length
    setPaidAcceptedPage(current => Math.min(current, Math.max(1, Math.ceil(paidCount / pageSize))))
  }, [purchaseRequests])

  const appointmentRequestCount = purchaseRequests.filter(request => Boolean(request.appointmentDate)).length
  useEffect(() => {
    setAppointmentPage(current => Math.min(
      current,
      Math.max(1, Math.ceil(appointmentRequestCount / pageSize)),
    ))
  }, [appointmentRequestCount])

  useEffect(() => {
    setBidPage(current => Math.min(current, Math.max(1, Math.ceil(bidRequests.length / pageSize))))
  }, [bidRequests.length])

  async function createListing(event) {
    event.preventDefault()
    setError('')
    setNotice('')
    setBusy(true)
    const payload = {
      ...listingDraft,
      category: listingDraft.category === '__other__'
        ? listingCustomCategory.trim()
        : listingDraft.category,
      propertyType: listingDraft.propertyType === '__other__'
        ? listingCustomPropertyType.trim()
        : listingDraft.propertyType,
      price: Number(listingDraft.price),
      imageData: listingImagePreviews,
      videoData: listingVideoPreview,
      quantity: Number(listingDraft.quantity),
      mass: listingDraft.mass === '' ? '' : Number(listingDraft.mass),
    }
    try {
      const editing = editingListingId !== null
      const response = await fetch(editing ? `/api/provider/listings/${editingListingId}` : '/api/provider/listings', {
        method: editing ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not create listing.')
      resetListingDraft()
      await loadProviderData()
      setNotice(editing ? 'Listing updated.' : 'Listing added to your provider dashboard.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  async function updateListing(id, changes) {
    setError('')
    setNotice('')
    try {
      const response = await fetch(`/api/provider/listings/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(changes),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not update listing.')
      await loadProviderData()
      setNotice(changes.available ? 'Listing is on air.' : 'Listing is off air.')
    } catch (requestError) {
      setError(requestError.message)
    }

  }

  function updateListingDraft(event) {
    const { name, value } = event.target
    if (name === 'category' && value === '__other__') {
      setListingCustomCategory('')
    }
    if (name === 'propertyType' && value === '__other__') {
      setListingCustomPropertyType('')
    }
    setListingDraft(current => ({
      ...current,
      [name]: value,
      ...(name === 'category' ? {
        propertyType: '',
        customerAction: value === 'Home Rent'
          ? 'rent'
          : value === 'Room Book'
            ? 'book'
            : current.category !== value
              ? value === 'Home Buy' ? 'buy' : ''
              : current.customerAction,
      } : {}),
    }))
  }

  async function handleListingImage(event) {
    const files = Array.from(event.target.files || [])
    setError('')
    setListingVideoPreview('')
    if (listingVideoInputRef.current) listingVideoInputRef.current.value = ''
    if (files.length === 0) {
      setListingImagePreviews([])
      return
    }
    if (listingImagePreviews.length + files.length > 10) {
      setError('Choose up to 10 property images in total.')
      event.target.value = ''
      return
    }
    if (files.some(file => !['image/jpeg', 'image/png', 'image/webp'].includes(file.type))) {
      setError('Choose JPG, PNG, or WebP images.')
      event.target.value = ''
      return
    }
    if (files.some(file => file.size > 2 * 1024 * 1024)) {
      setError('Each property image must be smaller than 2 MB.')
      event.target.value = ''
      return
    }
    try {
      const previews = await Promise.all(files.map(file => new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result || ''))
        reader.onerror = () => reject(new Error(`Could not read ${file.name}.`))
        reader.readAsDataURL(file)
      })))
      setListingImagePreviews(current => [...current, ...previews])
    } catch (readError) {
      setError(readError.message)
      event.target.value = ''
      setListingImagePreviews([])
    }
  }

  async function handleListingVideo(event) {
    const file = event.target.files?.[0]
    setError('')
    if (!file) {
      setListingVideoPreview('')
      return
    }
    if (!['video/mp4', 'video/webm'].includes(file.type)) {
      setError('Choose an MP4 or WebM video.')
      event.target.value = ''
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('The video must be smaller than 10 MB.')
      event.target.value = ''
      return
    }
    setListingImagePreviews([])
    try {
      const reader = new FileReader()
      const preview = await new Promise((resolve, reject) => {
        reader.onload = () => resolve(String(reader.result || ''))
        reader.onerror = () => reject(new Error(`Could not read ${file.name}.`))
        reader.readAsDataURL(file)
      })
      setListingVideoPreview(preview)
    } catch (readError) {
      setError(readError.message)
      event.target.value = ''
      setListingVideoPreview('')
    }
  }

  function resetListingDraft() {
    setEditingListingId(null)
    setListingImagePreviews([])
    setListingVideoPreview('')
    setListingCustomCategory('')
    setListingCustomPropertyType('')
    if (listingVideoInputRef.current) listingVideoInputRef.current.value = ''
    setListingDraft({
      category: '',
      title: '',
      price: '',
      unit: '',
      description: '',
      city: '',
      country: 'Ethiopia',
      quantity: '1',
      ownerPhone: user?.phone || '',
      ownerName: '',
      propertyType: '',
      customerAction: '',
    })
  }

  async function editListing(listing) {
    setError('')
    setNotice('')
    setBusy(true)
    try {
      const response = await fetch(`/api/provider/listings/${listing.id}/media`)
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not load listing video.')
      setListingVideoPreview(result.videoData || '')
    } catch (requestError) {
      setError(requestError.message)
      setBusy(false)
      return
    }
    setEditingListingId(listing.id)
    setListingImagePreviews(Array.isArray(listing.imageData)
      ? listing.imageData
      : listing.imageData ? [listing.imageData] : [])
    setListingDraft({
      category: [...marketplaceCategoryOptions.map(option => option.id),
        ...(application?.categories || [])]
        .includes(listing.category)
        ? listing.category
        : '__other__',
      title: listing.title,
      price: String(listing.price),
      unit: listing.unit,
      description: listing.description || '',
      city: listing.city || '',
      country: listing.country || 'Ethiopia',
      quantity: String(listing.quantity || 1),
      ownerPhone: listing.ownerPhone || user?.phone || '',
      ownerName: listing.ownerName || '',
      propertyType: (marketplacePropertyTypes[listing.category] || []).includes(listing.propertyType)
        ? listing.propertyType
        : listing.propertyType ? '__other__' : '',
      customerAction: listing.customerAction
        || (listing.category === 'Home Rent' ? 'rent' : listing.category === 'Room Book' ? 'book' : 'buy'),
      condition: listing.condition || '',
      color: listing.color || '',
      size: listing.size || '',
      mass: listing.mass === null || listing.mass === undefined ? '' : String(listing.mass),
      massUnit: listing.massUnit || 'kg',
    })
    setListingCustomCategory(
      marketplaceCategoryOptions.some(option => option.id === listing.category) ? '' : listing.category || '',
    )
    setListingCustomPropertyType(
      (marketplacePropertyTypes[listing.category] || []).includes(listing.propertyType)
        ? ''
        : listing.propertyType || '',
    )
    setBusy(false)
  }

  async function deleteListing(id) {
    setError('')
    setNotice('')
    try {
      const response = await fetch(`/api/provider/listings/${id}`, { method: 'DELETE' })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not delete listing.')
      await loadProviderData()
      setNotice('Listing deleted.')
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  async function respondToBid(id, status) {
    setError('')
    try {
      const response = await fetch(`/api/provider/bid-requests/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not update this bid request.')
      await loadProviderData()
    } catch (requestError) {
      setError(requestError.message)
    }

  }

  async function updatePurchaseRequest(id, status) {
    setError('')
    try {
      const response = await fetch(`/api/provider/purchase-requests/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not update this booking inquiry.')
      await loadProviderData()
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  async function submitWalletDeposit(event) {
    event.preventDefault()
    setError('')
    setNotice('')
    try {
      const methodsResponse = await fetch('/api/payments/methods')
      const methods = await methodsResponse.json()
      if (!methodsResponse.ok) throw new Error(methods.error || 'Could not load payment methods.')
      setWalletGateways(methods.methods?.gateways || [])
      let fastPayAccountId = null
      if (walletDepositMethod === 'fastpay') {
        fastPayAccountId = walletFastPayAccountId
      }
      if (walletDepositMethod === 'gateway' && !walletGatewayId) {
        throw new Error('Choose a configured payment gateway.')
      }
      const response = await fetch('/api/payments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          purpose: 'wallet_deposit',
          method: walletDepositMethod,
          paymentAmount: Number(walletDepositAmount),
          fastPayAccountId,
          gatewayProviderId: walletGatewayId,
        }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not create wallet deposit.')
      if (result.transaction?.status === 'pending' && result.checkoutUrl) {
        window.location.assign(result.checkoutUrl)
        return
      }
      setNotice('Wallet deposit transaction created. Upload its proof or complete Chapa checkout.')
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  async function logout() {
    try {
      await signOut()
      navigate('/login', { replace: true })
    } catch (signOutError) {
      setError(signOutError.message)
    }
  }

  if (isLoading || (!user && !error && !application)) {
    return <main className="account-form-screen"><p>Loading provider portal…</p></main>
  }

  const status = application?.status || user?.providerStatus || 'pending'
  const onAirCount = listings.filter(listing => listing.available).length
  const offAirCount = listings.length - onAirCount
  const listingPageCount = Math.ceil(listings.length / pageSize)
  const bidPageCount = Math.ceil(bidRequests.length / pageSize)
  const visibleListings = listings.slice((listingPage - 1) * pageSize, listingPage * pageSize)
  const unpaidPurchaseRequests = purchaseRequests.filter(request =>
    request.depositPaymentStatus !== 'paid'
    && request.purchasePaymentStatus !== 'paid'
    && Number(request.paidAmount || 0) <= 0)
  const paidAcceptedPurchaseRequests = purchaseRequests.filter(request =>
    request.depositPaymentStatus === 'paid'
    || request.purchasePaymentStatus === 'paid'
    || Number(request.paidAmount || 0) > 0)
  const appointmentRequests = purchaseRequests.filter(request => Boolean(request.appointmentDate))
  const visibleUnpaidPurchaseRequests = unpaidPurchaseRequests.slice((purchasePage - 1) * pageSize, purchasePage * pageSize)
  const visiblePaidAcceptedPurchaseRequests = paidAcceptedPurchaseRequests.slice((paidAcceptedPage - 1) * pageSize, paidAcceptedPage * pageSize)
  const visibleAppointmentRequests = appointmentRequests.slice((appointmentPage - 1) * pageSize, appointmentPage * pageSize)
  const paidAcceptedPageCount = Math.ceil(paidAcceptedPurchaseRequests.length / pageSize)
  const appointmentPageCount = Math.ceil(appointmentRequests.length / pageSize)
  const purchasePageCount = Math.ceil(unpaidPurchaseRequests.length / pageSize)
  const visibleBidRequests = bidRequests.slice((bidPage - 1) * pageSize, bidPage * pageSize)
  const listingCities = [...new Set([
    ...ethiopianCities,
    ...listings.map(listing => listing.city),
  ].filter(Boolean))].sort()

  return (
    <main className="provider-dashboard">
      <header className="provider-dashboard-header">
        <Link className="account-brand" to="/">RP <span>{siteSettings.brandName}</span></Link>
        <div className="provider-header-user">
          <form className="provider-global-search" role="search" onSubmit={event => {
            event.preventDefault()
            const query = providerSearch.trim()
            navigate(query ? `/search?q=${encodeURIComponent(query)}` : '/search')
          }}>
            <input
              type="search"
              value={providerSearch}
              onChange={event => setProviderSearch(event.target.value)}
              placeholder="Search your portal..."
              aria-label="Search provider portal"
            />
            <button type="submit">Search</button>
          </form>
          <label className="provider-language-selector">
            <span aria-hidden="true">🌐</span>
            <select
              aria-label="Change language"
              value={language}
              onChange={event => setLanguage(event.target.value)}
            >
              {languages.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
          </label>
          <span>{user?.fullName || 'Provider'}</span>
          <Link className="account-text-link" to="/profile">Profile</Link>
          <button className="account-text-button" onClick={logout}>Sign out</button>
        </div>
      </header>
      <section className="provider-dashboard-content">
        <div className="provider-welcome">
          <div>
            <span className="account-eyebrow">PROPERTY PORTAL</span>
            <h1>Welcome, {user?.fullName || 'Host'}</h1>
            <p>Manage your property categories and listings.</p>
          </div>
          <span className={`provider-status status-${status}`}>{status === 'approved' ? 'Approved host' : status === 'rejected' ? 'Application needs changes' : 'Application under review'}</span>
        </div>
        {status === 'approved' && (
          <nav className="provider-wallet-tabs" aria-label="Provider portal sections">
            <button type="button" className={providerTab === 'dashboard' ? 'active' : ''} onClick={() => setProviderTab('dashboard')}>
              <span className="provider-tab-icon" aria-hidden="true">📊</span>
              <span className="provider-tab-label">Dashboard</span>
              {navigationCounts.dashboard > 0 && <span className="provider-tab-count" aria-label={`${navigationCounts.dashboard} dashboard updates`}>{navigationCounts.dashboard}</span>}
            </button>
            <button type="button" className={providerTab === 'wallet' ? 'active' : ''} onClick={() => setProviderTab('wallet')}>
              <span className="provider-tab-icon" aria-hidden="true">💳</span>
              <span className="provider-tab-label">Wallet</span>
              {navigationCounts.wallet > 0 && <span className="provider-tab-count" aria-label={`${navigationCounts.wallet} wallet updates`}>{navigationCounts.wallet}</span>}
            </button>
            <button type="button" className={providerTab === 'reports' ? 'active' : ''} onClick={() => setProviderTab('reports')}>
              <span className="provider-tab-icon" aria-hidden="true">📈</span>
              <span className="provider-tab-label">Reports</span>
            </button>
            <button type="button" className={providerTab === 'inquiries' ? 'active' : ''} onClick={() => setProviderTab('inquiries')}>
              <span className="provider-tab-icon" aria-hidden="true">📅</span>
              <span className="provider-tab-label">Booking inquiries</span>
              {navigationCounts.inquiries > 0 && <span className="provider-tab-count" aria-label={`${navigationCounts.inquiries} unread booking inquiries`}>{navigationCounts.inquiries}</span>}
            </button>
            <button type="button" className={providerTab === 'appointments' ? 'active' : ''} onClick={() => setProviderTab('appointments')}>
              <span className="provider-tab-icon" aria-hidden="true">📆</span>
              <span className="provider-tab-label">Appointments</span>
              <span className="provider-tab-count">{appointmentRequests.length}</span>
            </button>
            <button type="button" className={providerTab === 'bidRequests' ? 'active' : ''} onClick={() => setProviderTab('bidRequests')}>
              <span className="provider-tab-icon" aria-hidden="true">🛍️</span>
              <span className="provider-tab-label">Bid requests</span>
              {navigationCounts.bidRequests > 0 && <span className="provider-tab-count" aria-label={`${navigationCounts.bidRequests} unread bid requests`}>{navigationCounts.bidRequests}</span>}
            </button>
            <button type="button" className={providerTab === 'chat' ? 'active' : ''} onClick={() => setProviderTab('chat')}>
              <span className="provider-tab-icon" aria-hidden="true">💬</span>
              <span className="provider-tab-label">Support chat</span>
              {navigationCounts.chat > 0 && <span className="provider-tab-count" aria-label={`${navigationCounts.chat} unread chat messages`}>{navigationCounts.chat}</span>}
            </button>
          </nav>
        )}

        {error && <p className="account-error" role="alert">{error}</p>}
        {providerTab === 'chat' ? (
          <section className="provider-review-card">
            {status !== 'approved' && (
              <button type="button" className="account-secondary-button" onClick={() => setProviderTab('dashboard')}>
                Back to application status
              </button>
            )}
            <AccountSupportChat />
          </section>
        ) : status !== 'approved' ? (
          <section className="provider-review-card">
            <div className="provider-review-icon">{status === 'rejected' ? '!' : '◷'}</div>
            <h2>{status === 'rejected' ? 'Update your application' : 'Your documents are under review'}</h2>
            <p>
              {status === 'rejected'
                ? application?.reviewNote || user?.reviewNote || 'Please contact administration for the next steps.'
                : `The ${siteSettings.brandName} administration team will review your submitted documents. Your property dashboard and listing controls will unlock after approval.`}
            </p>
            {application && <div className="provider-review-meta">
              <span>Categories: {application.categories.join(', ')}</span>
              <span>Documents submitted: {application.documents.length}</span>
              {application.licenseName && <span>License / agent: {application.licenseName}</span>}
              {application.licenseNumber && <span>License number: {application.licenseNumber}</span>}
            </div>}
            <button type="button" className="account-secondary-button" onClick={() => setProviderTab('chat')}>
              Message Root / support staff
            </button>
            <Link className="account-secondary-button" to="/">Return to homepage</Link>
          </section>
        ) : providerTab === 'wallet' ? (
          <section className="provider-wallet-section">
            <div className="provider-section-heading">
              <div><h2>Wallet</h2><p>Current balances and recent agent wallet activity.</p></div>
              <button type="button" className="account-secondary-button" onClick={() => loadProviderData().catch(requestError => setError(requestError.message))}>Refresh</button>
            </div>
            <div className="provider-wallet-grid">
              <article><span>Deposit wallet</span><strong>{Number(wallet?.depositBalance || 0).toLocaleString()} ETB</strong></article>
            </div>
            <DepositVerification onDepositChanged={() => {
              loadProviderData().catch(requestError => setError(requestError.message))
            }} />
            <WithdrawalPanel />
            <section className="provider-wallet-history">
              <h3>Current activity</h3>
              {walletLedger.filter(entry => entry.walletType === 'deposit').length === 0
                ? <p className="provider-empty">No deposit wallet activity yet.</p>
                : walletLedger.filter(entry => entry.walletType === 'deposit').map(entry => (
                  <div className="provider-wallet-row" key={entry.id}>
                    <span>{entry.description}</span>
                    <strong>{entry.entryType === 'withdrawal' || entry.entryType === 'debit' ? '-' : '+'}{Number(entry.amount).toLocaleString()} ETB</strong>
                    <small>{entry.walletType} · Balance {Number(entry.balanceAfter).toLocaleString()} ETB · {new Date(entry.createdAt).toLocaleString()}</small>
                  </div>
                ))}
            </section>
          </section>
        ) : providerTab === 'reports' ? (
          <section className="provider-listing-section provider-report-section">
            <div className="provider-section-heading">
              <div><h2>Report analysis</h2><p>Sales, views, listed products, and profit for the selected period.</p></div>
              <span>{reportFrom || reportTo ? `${reportFrom || 'Beginning'} – ${reportTo || 'Today'}` : 'All time'}</span>
            </div>
            <div className="provider-report-filters">
              <label className="account-field"><span>From</span><input type="date" value={reportFrom} onChange={event => setReportFrom(event.target.value)} /></label>
              <label className="account-field"><span>To</span><input type="date" value={reportTo} onChange={event => setReportTo(event.target.value)} /></label>
              <button type="button" className="account-secondary-button" onClick={() => {
                setReportFrom('')
                setReportTo('')
              }}>All time</button>
            </div>
            {reportError && <p className="account-error" role="alert">{reportError}</p>}
            {!reportData && !reportError ? <p className="provider-empty">Loading report…</p> : reportData && (
              <>
                <div className="provider-wallet-grid provider-report-stats">
                  <article><span>Total listed products / properties</span><strong>{Number(reportData.totals.listedProducts).toLocaleString()}</strong></article>
                  <article><span>Currently on air</span><strong>{Number(reportData.totals.activeListings).toLocaleString()}</strong></article>
                  <article><span>Listing views</span><strong>{Number(reportData.totals.views).toLocaleString()}</strong></article>
                  <article><span>Bookings / requests</span><strong>{Number(reportData.totals.bookings).toLocaleString()}</strong></article>
                  <article><span>Completed bookings</span><strong>{Number(reportData.totals.completedBookings).toLocaleString()}</strong></article>
                  <article><span>Paid sales</span><strong>{Number(reportData.totals.paidSales).toLocaleString()} ETB</strong></article>
                  <article><span>View profit</span><strong>{Number(reportData.totals.viewProfit).toLocaleString()} ETB</strong></article>
                  <article><span>Booking / buying profit</span><strong>{Number(reportData.totals.transactionProfit).toLocaleString()} ETB</strong></article>
                  <article><span>Total profit</span><strong>{Number(reportData.totals.totalProfit).toLocaleString()} ETB</strong></article>
                </div>
                <div className="root-table-wrap">
                  <table className="root-table">
                    <thead><tr><th>Category</th><th>Listed products</th><th>Bookings / requests</th><th>Paid sales</th></tr></thead>
                    <tbody>{reportData.categories.map(item => (
                      <tr key={item.category}>
                        <td>{getMarketplaceCategoryLabel(item.category)}</td>
                        <td>{Number(item.listedProducts).toLocaleString()}</td>
                        <td>{Number(item.bookings).toLocaleString()}</td>
                        <td>{Number(item.paidSales).toLocaleString()} ETB</td>
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
                <h3>Customer requests and listed product details</h3>
                <div className="root-table-wrap">
                  <table className="root-table">
                    <thead><tr><th>Customer</th><th>Phone</th><th>Product / service</th><th>Category</th><th>Location / address</th><th>Quantity</th><th>Total</th><th>Status</th><th>Appointment</th></tr></thead>
                    <tbody>{(reportData.requestDetails || []).map(item => (
                      <tr key={item.id}>
                        <td>{item.customerName}</td>
                        <td><a href={`tel:${item.customerPhone}`}>{item.customerPhone}</a></td>
                        <td>{item.listingTitle}<br /><small>{item.propertyType || 'Type not provided'}</small></td>
                        <td>{getMarketplaceCategoryLabel(item.category)}</td>
                        <td>{item.deliveryAddress || 'Address not provided'}<br /><small>{item.deliveryPhone || 'Phone not provided'}</small></td>
                        <td>{Number(item.quantity).toLocaleString()} {item.unit}</td>
                        <td>{Number(item.totalPrice).toLocaleString()} ETB</td>
                        <td>{item.status}</td>
                        <td>{item.appointmentDate ? `${item.appointmentDate} ${item.appointmentTime || ''}` : 'No appointment'}</td>
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
              </>
            )}
          </section>
        ) : (
          <>
            <section className="provider-category-banner" hidden={providerTab !== 'dashboard'}>
              <div>
                <h2>Your approved categories</h2>
                <p>Category access is based on your approved application.</p>
              </div>
              <div className="provider-category-chips">
                {(application?.categories || user?.categories || []).map(category => <span key={category}>{getMarketplaceCategoryLabel(category)}</span>)}
              </div>
              <Link className="account-secondary-button" to="/profile">Update / add categories</Link>
            </section>
            <section className="provider-listing-section" hidden={providerTab !== 'dashboard'}>
              <div className="provider-section-heading">
                <div>
                  <h2>List a market offer</h2>
                  <p>Choose a category from the suggestions or type a new market or service category.</p>
                </div>
              </div>
              <form className="provider-listing-form" onSubmit={createListing}>
                <label className="account-field">
                  <span>Market or service category</span>
                  <select
                    name="category"
                    value={listingDraft.category}
                    onChange={updateListingDraft}
                    required
                  >
                    <option value="">Choose a category</option>
                    {[...new Set([
                      ...marketplaceCategoryOptions.map(item => item.id),
                      ...(application?.categories || user?.categories || []),
                      ...listings.map(item => item.category),
                    ])].filter(category => category !== 'Other').map(category => (
                      <option key={category} value={category}>
                        {getMarketplaceCategoryLabel(category)}
                      </option>
                    ))}
                    <option value="__other__">Other / undefined product or service</option>
                  </select>
                </label>
                {listingDraft.category === '__other__' && (
                  <label className="account-field">
                    <span>Other market or service category</span>
                    <input
                      value={listingCustomCategory}
                      onChange={event => setListingCustomCategory(event.target.value)}
                      maxLength="60"
                      placeholder="Type an undefined product or service category"
                      required
                    />
                  </label>
                )}
                {!['Home Rent', 'Room Book'].includes(listingDraft.category) && (
                  <label className="account-field">
                    <span>Customer action button</span>
                    <select name="customerAction" value={listingDraft.customerAction} onChange={updateListingDraft} required>
                      <option value="">Choose the customer button</option>
                      <option value="buy">Buy</option>
                      <option value="rent">Rent</option>
                      <option value="book">Book</option>
                    </select>
                    <small>Home Rent listings use Rent and Room Book listings use Book automatically.</small>
                  </label>
                )}
                <label className="account-field">
                  <span>Offer title</span>
                  <input name="title" value={listingDraft.title} onChange={updateListingDraft} placeholder="e.g. Apartment, T-shirt, salon service, or bus trip" maxLength="120" required />
                </label>
                <label className="account-field">
                  <span>{['Home Buy', 'Home Rent', 'Room Book'].includes(listingDraft.category) ? 'Property type' : 'Product or service type'}</span>
                  <select
                    name="propertyType"
                    value={listingDraft.propertyType}
                    onChange={updateListingDraft}
                    required
                  >
                    <option value="">Choose a product or service type</option>
                    {(marketplacePropertyTypes[listingDraft.category] || ['Other product', 'Other service', 'Undefined / custom']).map(type => (
                      <option key={type} value={type}>{type}</option>
                    ))}
                    <option value="__other__">Other / undefined type</option>
                  </select>
                </label>
                {listingDraft.propertyType === '__other__' && (
                  <label className="account-field">
                    <span>Other product or service type</span>
                    <input
                      value={listingCustomPropertyType}
                      onChange={event => setListingCustomPropertyType(event.target.value)}
                      maxLength="120"
                      placeholder="Type an undefined product or service"
                      required
                    />
                  </label>
                )}
                <label className="account-field">
                  <span>Price (ETB)</span>
                  <input name="price" value={listingDraft.price} onChange={updateListingDraft} type="number" min="0" max="1000000000" step="0.01" required />
                </label>
                <label className="account-field">
                  <span>Price basis</span>
                  <input name="unit" value={listingDraft.unit} onChange={updateListingDraft} placeholder="e.g. per month, per night, total price" maxLength="40" required />
                </label>
                <label className="account-field provider-description-field">
                  <span>Description</span>
                  <input name="description" value={listingDraft.description} onChange={updateListingDraft} maxLength="2000" />
                </label>
                <label className="account-field">
                  <span>Condition <b>Optional</b></span>
                  <select name="condition" value={listingDraft.condition} onChange={updateListingDraft}>
                    <option value="">Not specified</option>
                    <option value="new">New</option>
                    <option value="used">Used</option>
                  </select>
                </label>
                <label className="account-field">
                  <span>Color type <b>Optional</b></span>
                  <input name="color" value={listingDraft.color} onChange={updateListingDraft} maxLength="60" placeholder="e.g. Red, blue, or natural" />
                </label>
                <label className="account-field">
                  <span>Size <b>Optional</b></span>
                  <input name="size" value={listingDraft.size} onChange={updateListingDraft} maxLength="60" placeholder="e.g. XL, 40, 2 m, or 3 bedroom" />
                </label>
                <label className="account-field">
                  <span>Mass / weight <b>Optional</b></span>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 110px', gap: '8px' }}>
                    <input name="mass" value={listingDraft.mass} onChange={updateListingDraft} type="number" min="0" max="1000000" step="0.001" placeholder="e.g. 5" />
                    <select name="massUnit" value={listingDraft.massUnit} onChange={updateListingDraft}>
                      <option value="kg">kg</option>
                      <option value="g">g</option>
                    </select>
                  </div>
                </label>
                <label className="account-field">
                  <span>City / area</span>
                  <input
                    name="city"
                    value={listingDraft.city}
                    onChange={updateListingDraft}
                    list="provider-listing-cities"
                    placeholder="Select or type a city / area"
                    maxLength="120"
                    required
                  />
                  <datalist id="provider-listing-cities">
                    {listingCities.map(city => <option key={city} value={city} />)}
                  </datalist>
                </label>
                <label className="account-field">
                  <span>Country</span>
                  <input name="country" value={listingDraft.country} onChange={updateListingDraft} maxLength="120" required />
                </label>
                <label className="account-field provider-image-field">
                  <span>Property images <b>One or more</b></span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    onChange={handleListingImage}
                    required={!listingVideoPreview && editingListingId === null && listingImagePreviews.length === 0}
                  />
                  <small>Upload up to 10 JPG, PNG, or WebP images. Maximum 2 MB each. You can use images or a video; at least one is required.</small>
                  {listingImagePreviews.length > 0 && (
                    <>
                      <small>{listingImagePreviews.length} image{listingImagePreviews.length === 1 ? '' : 's'} selected</small>
                      <div className="provider-image-preview-grid">
                        {listingImagePreviews.map((image, index) => (
                          <div className="provider-image-preview-item" key={`${image.slice(0, 80)}-${index}`}>
                            <img className="provider-image-preview" src={image} alt={`Property preview ${index + 1}`} />
                            <button
                              type="button"
                              className="provider-image-remove"
                              onClick={() => setListingImagePreviews(current => current.filter((_, previewIndex) => previewIndex !== index))}
                              aria-label={`Remove property image ${index + 1}`}
                            >
                              Remove
                            </button>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </label>
                <label className="account-field provider-image-field">
                  <span>Listing video <b>Optional</b></span>
                  <input
                    ref={listingVideoInputRef}
                    type="file"
                    accept="video/mp4,video/webm"
                    onChange={handleListingVideo}
                  />
                  <small>Optional MP4 or WebM video, up to 10 MB. Uploading a video makes listing images optional.</small>
                  {listingVideoPreview && (
                    <div className="provider-video-preview">
                      <video src={listingVideoPreview} controls preload="metadata" />
                      <button
                        type="button"
                        className="account-secondary-button"
                        onClick={() => {
                          setListingVideoPreview('')
                          if (listingVideoInputRef.current) listingVideoInputRef.current.value = ''
                        }}
                      >
                        Remove video
                      </button>
                    </div>
                  )}
                </label>
                <label className="account-field">
                  <span>Quantity or available places</span>
                  <input name="quantity" value={listingDraft.quantity} onChange={updateListingDraft} type="number" min="1" max="10000" required />
                  <small>For homes and products, confirmed or completed requests reserve this quantity and the offer automatically goes off air when all units are reserved. Pending and cancelled requests do not count. Room bookings remain date-based.</small>
                </label>
                <label className="account-field">
                  <span>Owner phone number</span>
                  <input name="ownerPhone" value={listingDraft.ownerPhone} onChange={updateListingDraft} type="tel" placeholder="+251 9XX XXX XXX" maxLength="40" required />
                </label>
                <label className="account-field">
                  <span>Business or owner name <b>Required</b></span>
                  <input name="ownerName" value={listingDraft.ownerName} onChange={updateListingDraft} placeholder="e.g. TSEGAW Homes or City Salon" maxLength="120" required />
                </label>
                <div className="provider-listing-form-actions">
                  {editingListingId !== null && <button className="account-secondary-button" type="button" onClick={resetListingDraft}>Cancel edit</button>}
                  <button className="account-primary-button" type="submit" disabled={busy}>
                    {busy ? 'Saving…' : editingListingId !== null ? 'Save changes' : 'Add market offer'}
                  </button>
                </div>
              </form>
              {notice && <p className="provider-success" role="status">{notice}</p>}
            </section>
            <section className="provider-listing-section" hidden={providerTab !== 'dashboard'}>
              <div className="provider-section-heading provider-listings-heading">
                <h2>Your listings <span>{listings.length}</span></h2>
                <div className="provider-air-counts" aria-label="Listing availability counts">
                  <span className="provider-on-air-count">On air {onAirCount}</span>
                  <span className="provider-off-air-count">Off air {offAirCount}</span>
                </div>
              </div>
              {listings.length === 0 ? <div className="provider-empty">No market offers listed yet. Add your first offer above.</div> : (
                <div className="provider-listing-grid">
                  {visibleListings.map(listing => (
                    <article className="provider-listing-card" key={listing.id}>
                      {listing.imageData?.[0] && <img className="provider-listing-image" src={listing.imageData[0]} alt={listing.title} />}
                      <span className="provider-listing-category">{getMarketplaceCategoryLabel(listing.category)}</span>
                      <h3>{listing.title}</h3>
                      <p>{listing.description || 'No description provided.'}</p>
                      <p>{listing.city}, {listing.country}</p>
                      <p>{listing.propertyType}</p>
                      <p>Customer button: {listing.customerAction === 'rent' ? 'Rent' : listing.customerAction === 'book' ? 'Book' : 'Buy'}</p>
                      <p>{listing.category === 'Room Book'
                        ? `${listing.availableQuantity ?? listing.quantity} of ${listing.quantity} rooms available today`
                        : `${Math.max(0, listing.quantity - (listing.allocatedQuantity || 0))} of ${listing.quantity} available`} · Owner: <a href={`tel:${listing.ownerPhone}`}>{listing.ownerPhone}</a></p>
                      {listing.ownerName && <p>Owner / home / room: {listing.ownerName}</p>}
                      <strong>{listing.price.toLocaleString()} ETB <small>/ {listing.unit}</small></strong>
                      <p className="provider-listing-stats">
                        <span>👁 Views {listing.viewCount || 0}</span>
                        <span>♥ Favorites {listing.favoriteCount || 0}</span>
                        <span>📅 Bookings {listing.bookingCount || 0}</span>
                      </p>
                      <span className={`provider-listing-status ${listing.available ? 'on-air' : 'off-air'}`}>
                        {listing.available
                          ? listing.category === 'Room Book' && listing.availableQuantity === 0
                            ? 'Fully booked today'
                            : 'On air'
                          : 'Off air'}
                      </span>
                      <div className="provider-listing-actions">
                        <ListingShareButtons listing={listing} compact />
                        <button type="button" className="account-secondary-button" onClick={() => editListing(listing)}>Edit</button>
                        <button
                          type="button"
                          className={`provider-air-button ${listing.available ? 'turn-off' : 'turn-on'}`}
                          onClick={() => {
                            const action = listing.available ? 'take this listing off air' : 'put this listing on air'
                            if (window.confirm(`Are you sure you want to ${action}?`)) {
                              updateListing(listing.id, { available: !listing.available })
                            }
                          }}
                        >
                          {listing.available ? 'Off air' : 'On air'}
                        </button>
                        {listing.category !== 'Room Book' && (
                          <button
                            type="button"
                            className="account-danger-button"
                            onClick={() => {
                              if (window.confirm(`Delete "${listing.title}" permanently?`)) {
                                deleteListing(listing.id)
                              }
                            }}
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              )}
              <Pagination page={listingPage} pageCount={listingPageCount} onPageChange={setListingPage} label="Your listings pagination" />
            </section>
            <section className="provider-listing-section provider-purchase-requests" hidden={providerTab !== 'inquiries'}>
              <div className="provider-section-heading">
                <div>
                  <h2>Booking inquiries <span>{unpaidPurchaseRequests.filter(request => request.status === 'pending').length}</span></h2>
                  <p>Customer inquiries for your listed properties, including optional appointment dates.</p>
                </div>
                <button type="button" className="account-secondary-button" onClick={() => loadProviderData().catch(requestError => setError(requestError.message))}>Refresh</button>
              </div>
              {unpaidPurchaseRequests.length === 0 ? (
                <div className="provider-empty">No unpaid booking inquiries yet.</div>
              ) : (
                <div className="provider-listing-grid">
                  {visibleUnpaidPurchaseRequests.map(request => (
                    <article className="provider-listing-card" key={request.id}>
                      <span className="provider-listing-category">{request.category} · {request.status}</span>
                      <h3>{request.listingTitle}</h3>
                      <p>{request.customerName} · <a href={`tel:${request.customerPhone}`}>{request.customerPhone}</a></p>
                      <p>{request.quantity} {request.unit} · {Number(request.totalPrice).toLocaleString()} ETB</p>
                      <p>Message: {request.deliveryAddress || 'No message provided'}</p>
                      <p>Phone: {request.deliveryPhone || request.customerPhone}</p>
                      {request.deliveryRequested && <p>Delivery: {request.startLocation} → {request.deliveryLocation} · {request.distanceKm === null ? 'Distance unavailable' : `${request.distanceKm} km estimated`}</p>}
                      {request.appointmentDate && <p>Visit appointment date: {request.appointmentDate}</p>}
                      {request.checkInDate && <p>Check-in date: {request.checkInDate}</p>}
                      {request.checkOutDate && <p>Check-out date: {request.checkOutDate}</p>}
                      <small>Submitted {request.createdAt}</small>
                      {Number(request.paidAmount || 0) > 0 && (
                        <button
                          type="button"
                          className="account-secondary-button"
                          onClick={() => window.open(
                            `/api/receipts/purchase-requests/${request.id}`,
                            '_blank',
                            'noopener,noreferrer',
                          )}
                        >
                          Generate receipt PDF
                        </button>
                      )}
                      <label className="account-field">
                        <span>Status</span>
                        <select value={request.status} onChange={event => updatePurchaseRequest(request.id, event.target.value)}>
                          <option value="pending">Pending</option>
                          <option value="confirmed">Confirmed</option>
                          {request.status === 'completed' && <option value="completed" disabled>Completed (automatic)</option>}
                          <option value="cancelled">Cancelled</option>
                        </select>
                      </label>
                    </article>
                  ))}
                </div>
              )}
              <Pagination page={purchasePage} pageCount={purchasePageCount} onPageChange={setPurchasePage} label="Booking inquiries pagination" />
            </section>
            <section className="provider-listing-section provider-paid-accepted" hidden={providerTab !== 'inquiries'}>
              <div className="provider-section-heading">
                <div>
                  <h2>Paid / accepted bookings and purchases <span>{paidAcceptedPurchaseRequests.length}</span></h2>
                  <p>Customer booking and buying requests move here after the payment is accepted.</p>
                </div>
              </div>
              {paidAcceptedPurchaseRequests.length === 0 ? (
                <div className="provider-empty">No paid or accepted booking and buying requests yet.</div>
              ) : (
                <div className="provider-listing-grid">
                  {visiblePaidAcceptedPurchaseRequests.map(request => (
                    <article className="provider-listing-card" key={`paid-${request.id}`}>
                      <span className="provider-listing-category">{request.category} · {request.status}</span>
                      <h3>{request.listingTitle}</h3>
                      <p>{request.customerName} · <a href={`tel:${request.customerPhone}`}>{request.customerPhone}</a></p>
                      <p>{request.quantity} {request.unit} · {Number(request.totalPrice).toLocaleString()} ETB</p>
                      <p>Paid accepted: {Number(request.paidAmount || 0).toLocaleString()} ETB</p>
                      {request.appointmentDate && <p>Visit appointment date: {request.appointmentDate}</p>}
                      {request.checkInDate && <p>Check-in date: {request.checkInDate}</p>}
                      {request.checkOutDate && <p>Check-out date: {request.checkOutDate}</p>}
                      {Number(request.paidAmount || 0) > 0 && (
                        <button
                          type="button"
                          className="account-secondary-button"
                          onClick={() => window.open(
                            `/api/receipts/purchase-requests/${request.id}`,
                            '_blank',
                            'noopener,noreferrer',
                          )}
                        >
                          Generate receipt PDF
                        </button>
                      )}
                      <label className="account-field">
                        <span>Status</span>
                        <select value={request.status} onChange={event => updatePurchaseRequest(request.id, event.target.value)}>
                          <option value="pending">Pending</option>
                          <option value="confirmed">Confirmed</option>
                          {request.status === 'completed' && <option value="completed" disabled>Completed (automatic)</option>}
                          <option value="cancelled">Cancelled</option>
                        </select>
                      </label>
                    </article>
                  ))}
                </div>
              )}
              <Pagination
                page={paidAcceptedPage}
                pageCount={paidAcceptedPageCount}
                onPageChange={setPaidAcceptedPage}
                label="Paid accepted booking and purchase pagination"
              />
            </section>
            <section className="provider-listing-section provider-appointments" hidden={providerTab !== 'appointments'}>
              <div className="provider-section-heading">
                <div>
                  <h2>Appointments <span>{appointmentRequests.length}</span></h2>
                  <p>Customer visit requests for homes, rentals, and rooms, with date and time.</p>
                </div>
                <button type="button" className="account-secondary-button" onClick={() => loadProviderData().catch(requestError => setError(requestError.message))}>Refresh</button>
              </div>
              {appointmentRequests.length === 0 ? (
                <div className="provider-empty">No appointment requests yet.</div>
              ) : (
                <div className="provider-listing-grid">
                  {visibleAppointmentRequests.map(request => (
                    <article className="provider-listing-card" key={`appointment-${request.id}`}>
                      <span className="provider-listing-category">{request.category} · {request.status}</span>
                      <h3>{request.listingTitle}</h3>
                      <p>{request.customerName} · <a href={`tel:${request.customerPhone}`}>{request.customerPhone}</a></p>
                      <p>Appointment date: {request.appointmentDate}</p>
                      <p>Appointment time: {request.appointmentTime || 'Not provided'}</p>
                      <p>Phone: {request.deliveryPhone || request.customerPhone}</p>
                      {request.deliveryAddress && <p>Address: {request.deliveryAddress}</p>}
                      {request.deliveryRequested && <p>Delivery: {request.startLocation} → {request.deliveryLocation} · {request.distanceKm === null ? 'Distance unavailable' : `${request.distanceKm} km estimated`}</p>}
                      {request.status !== 'completed' && (
                        <button
                          type="button"
                          className="account-primary-button"
                          onClick={() => updatePurchaseRequest(request.id, 'completed')}
                        >
                          Completed visit
                        </button>
                      )}
                      {request.status === 'completed' && <p>Visit completed.</p>}
                      <label className="account-field">
                        <span>Status</span>
                        <select value={request.status} onChange={event => updatePurchaseRequest(request.id, event.target.value)}>
                          <option value="pending">Pending</option>
                          <option value="confirmed">Confirmed</option>
                          <option value="cancelled">Cancelled</option>
                          {request.status === 'completed' && <option value="completed" disabled>Completed visit</option>}
                        </select>
                      </label>
                    </article>
                  ))}
                </div>
              )}
              <Pagination
                page={appointmentPage}
                pageCount={appointmentPageCount}
                onPageChange={setAppointmentPage}
                label="Appointment requests pagination"
              />
            </section>
            <section className="provider-listing-section provider-bid-requests" hidden={providerTab !== 'bidRequests'}>
              <div className="provider-section-heading">
                <div>
                  <h2>Customer bid requests <span>{bidRequests.filter(bid => bid.status === 'pending').length}</span></h2>
                  <p>Requests are broadcast to every approved provider, regardless of category or current listings. Accepting confirms your ability to supply the requested product at the offered price.</p>
                </div>
              </div>
              {bidRequests.length === 0 ? (
                <div className="provider-empty">No customer bid requests yet.</div>
              ) : (
                <div className="provider-listing-grid">
                  {visibleBidRequests.map(bid => (
                    <article className="provider-listing-card" key={bid.id}>
                      <span className="provider-listing-category">{bid.category} · {bid.status}</span>
                      <h3>{bid.listingTitle}</h3>
                      <p>From {bid.customerName} · <a href={`tel:${bid.customerPhone}`}>{bid.customerPhone}</a></p>
                      <p>{bid.quantity} {bid.unit} at {Number(bid.offeredPrice).toLocaleString()} ETB / {bid.unit}</p>
                      {bid.referencePrice != null && (
                        <p>
                          Customer reference: {bid.referenceProductName} · {Number(bid.referencePrice).toLocaleString()} ETB / {bid.referenceUnit}
                        </p>
                      )}
                      {bid.message && <p>{bid.message}</p>}
                      <button
                        className="account-secondary-button"
                        type="button"
                        onClick={() => setOpenBidThreadId(current => current === bid.id ? null : bid.id)}
                      >
                        {openBidThreadId === bid.id ? 'Hide conversation' : 'Reply to customer'}
                      </button>
                      {openBidThreadId === bid.id && (
                        <BidRequestThread endpoint={`/api/provider/bid-requests/${bid.id}/messages`} />
                      )}
                      {bid.status === 'pending' && (
                        <div className="provider-listing-actions">
                          <button className="account-secondary-button" onClick={() => respondToBid(bid.id, 'declined')}>Decline</button>
                          <button className="account-primary-button" onClick={() => respondToBid(bid.id, 'accepted')}>Accept bid</button>
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              )}
              <Pagination page={bidPage} pageCount={bidPageCount} onPageChange={setBidPage} label="Customer bid requests pagination" />
            </section>
          </>
        )
      }
      </section>
    </main>
  )
}
