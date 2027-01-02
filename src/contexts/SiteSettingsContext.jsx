import { createContext, useContext, useEffect, useRef, useState } from 'react'

export const DEFAULT_SITE_SETTINGS = {
  brandName: 'REDSEA PROPERTY',
  loginStyle: 'phone_otp',
  maintenanceMode: 'false',
  brandLogoData: '',
  faviconData: '',
  footerEmail: '',
  phone: '',
  address: '',
  footerDescription: 'Explore trusted homes for sale, apartments for rent, and comfortable rooms for your next move in the city.',
  footerQuickLinksTitle: 'Quick Links',
  footerContactTitle: 'Contact',
  footerCopyrightText: '© {year} {name}. All rights reserved.',
  footerQuickLinks: 'About|/about\nProperty services|/services\nHow it works|/how-to-join\nGuides|/blog\nFAQ|/faq\nPrivacy Policy|/privacy-policy\nTerms & Conditions|/terms-and-conditions',
  footerSocialLinks: 'Instagram|https://instagram.com/redseaproperty\nFacebook|https://facebook.com/redseaproperty\nLinkedin|https://linkedin.com/company/redseaproperty\nX|https://x.com/redseaproperty\nYouTube|https://youtube.com/@redseaproperty',
  poweredByText: 'Powered by REDSEA PROPERTY',
  appVersion: '1.0.0',
  showPoweredBy: 'true',
  showAppVersion: 'true',
  showNavExplore: 'true',
  showNavBuy: 'true',
  showNavRent: 'true',
  showNavRoom: 'true',
  showNavAllMarket: 'true',
  showNavFavorites: 'true',
  showNavInquiries: 'true',
  showNavServices: 'true',
  showNavHowItWorks: 'true',
  showNavListProperty: 'true',
  homeTitleOne: 'Find a place to call home',
  homeTitleTwo: 'Buy, rent, or book a room',
  tagline: 'Homes, rentals, and rooms made easier',
  listingViewFee: '0',
  roomBookingDepositAmount: '0',
  marketplacePaymentsEnabled: 'false',
  listingCardImageStyle: 'original',
  listingTickerEnabled: 'false',
  listingBannerEnabled: 'false',
  listingPopupEnabled: 'false',
  listingPromotionDurationMinutes: '15',
  listingPromotionSource: 'random',
  listingLockEnabled: 'false',
  listingUnlockDuration: '24h',
  listingUnlockHours: '24',
  listingUnlockSessionValue: '1',
  listingUnlockSessionUnit: 'hours',
  listingUnlockWeeks: '1',
  listingFreeViewThreshold: '10',
  listingFreeViewCount: '2',
}

const SiteSettingsContext = createContext(DEFAULT_SITE_SETTINGS)

export function SiteSettingsProvider({ children }) {
  const [settings, setSettings] = useState({ ...DEFAULT_SITE_SETTINGS, settingsLoaded: false })
  const settingsRevisionRef = useRef(0)

  useEffect(() => {
    document.title = `${settings.brandName} | ${settings.tagline}`
    document.querySelectorAll('meta[name="application-name"]').forEach(meta => {
      meta.setAttribute('content', settings.brandName)
    })
    if (settings.faviconData) {
      let favicon = document.querySelector('link[data-site-favicon="true"]')
      if (!favicon) {
        favicon = document.createElement('link')
        favicon.rel = 'icon'
        favicon.dataset.siteFavicon = 'true'
        document.head.appendChild(favicon)
      }
      favicon.href = settings.faviconData
      favicon.type = settings.faviconData.match(/^data:(image\/[^;]+);/)?.[1] || ''
    } else {
      document.querySelector('link[data-site-favicon="true"]')?.remove()
    }
    let description = document.querySelector('meta[name="description"]')
    if (!description) {
      description = document.createElement('meta')
      description.name = 'description'
      document.head.appendChild(description)
    }
    description.setAttribute('content',
      settings.footerDescription
      || 'Find homes, rentals, rooms, products, and services across Ethiopia.')
  }, [settings.brandName, settings.tagline, settings.faviconData, settings.footerDescription])

  useEffect(() => {
    let active = true
    let inFlight = false
    let refreshPending = false

    const refreshSettings = async () => {
      if (!active) return
      if (inFlight) {
        refreshPending = true
        return
      }
      inFlight = true
      const revisionAtStart = settingsRevisionRef.current
      try {
        const response = await fetch('/api/site-settings', { cache: 'no-store' })
        if (!response.ok) throw new Error(`Site settings request failed: ${response.status}`)
        const result = await response.json()
        if (active && result.settings && settingsRevisionRef.current === revisionAtStart) {
          setSettings(current => ({ ...current, ...result.settings, settingsLoaded: true }))
        }
      } catch (error) {
        console.error('Could not load site settings:', error)
        if (active) setSettings(current => ({ ...current, settingsLoaded: true }))
      } finally {
        inFlight = false
        if (active && refreshPending) {
          refreshPending = false
          refreshSettings()
        }
      }
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') refreshSettings()
    }
    const handleStorageChange = event => {
      if (event.key === 'redsea-property:site-settings-updated') {
        settingsRevisionRef.current += 1
        refreshSettings()
      }
    }

    refreshSettings()

    const handleSettingsUpdated = event => {
      if (event.detail) {
        settingsRevisionRef.current += 1
        setSettings(current => ({ ...current, ...event.detail }))
      }
    }

    window.addEventListener('focus', refreshSettings)
    window.addEventListener('storage', handleStorageChange)
    document.addEventListener('visibilitychange', handleVisibilityChange)
    window.addEventListener('redsea-property:settings-updated', handleSettingsUpdated)
    return () => {
      active = false
      window.removeEventListener('focus', refreshSettings)
      window.removeEventListener('storage', handleStorageChange)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      window.removeEventListener('redsea-property:settings-updated', handleSettingsUpdated)
    }
  }, [])

  return (
    <SiteSettingsContext.Provider value={settings}>
      {children}
    </SiteSettingsContext.Provider>
  )
}

export function useSiteSettings() {
  return useContext(SiteSettingsContext)
}
