import { createContext, useContext } from 'react'

export const NavigationCountsContext = createContext({
  activeInquiries: 0,
  bidRequests: 0,
  bookings: 0,
  chat: 0,
  inquiries: 0,
  pastInquiries: 0,
})

export function useNavigationCounts() {
  return useContext(NavigationCountsContext)
}
