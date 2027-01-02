import { createContext, useCallback, useContext, useEffect, useState } from 'react'

const AccountContext = createContext(null)

export function AccountProvider({ children }) {
  const [user, setUser] = useState(null)
  const [isLoading, setIsLoading] = useState(true)

  const refreshUser = useCallback(async () => {
    try {
      const response = await fetch('/api/auth/session')
      if (!response.ok) throw new Error(`Account session request failed: ${response.status}`)
      const result = await response.json()
      setUser(result.user || null)
      return result.user || null
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    refreshUser().catch(error => {
      console.error('Could not load account session:', error)
    })
  }, [refreshUser])

  useEffect(() => {
    if (!user) return undefined
    let active = true
    let inFlight = false
    const heartbeat = async () => {
      if (inFlight) return
      inFlight = true
      try {
        const response = await fetch('/api/account/presence', { method: 'POST' })
        if (!response.ok) throw new Error(`Account presence request failed: ${response.status}`)
      } catch (error) {
        if (active) console.error('Could not update account presence:', error)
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
  }, [user])

  const signOut = useCallback(async () => {
    const response = await fetch('/api/auth/logout', { method: 'POST' })
    if (!response.ok) throw new Error('Could not sign out.')
    setUser(null)
  }, [])

  const value = { user, isLoading, setUser, refreshUser, signOut }
  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>
}

export function useAccount() {
  const context = useContext(AccountContext)
  if (!context) throw new Error('useAccount must be used within AccountProvider.')
  return context
}
