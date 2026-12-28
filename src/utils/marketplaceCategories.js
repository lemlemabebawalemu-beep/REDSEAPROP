const categoryLabels = {
  'Home Buy': 'Homes for sale',
  'Home Rent': 'Homes for rent',
  'Room Book': 'Rooms',
}

export const marketplaceCategoryOptions = [
  { id: 'Home Buy', label: 'Homes for sale', icon: '🏡' },
  { id: 'Home Rent', label: 'Homes for rent', icon: '🔑' },
  { id: 'Room Book', label: 'Book a room', icon: '🛏️' },
  { id: 'Fashion', label: 'Fashion', icon: '👕' },
  { id: 'T-shirts', label: 'T-shirts', icon: '👚' },
  { id: 'Shoes', label: 'Shoes', icon: '👟' },
  { id: 'Home & Garden', label: 'Home & Garden', icon: '🪴' },
  { id: 'Electronics', label: 'Electronics', icon: '📱' },
  { id: 'Beauty Salon Booking', label: 'Beauty Salon Booking', icon: '💇' },
  { id: 'Car Rental Booking', label: 'Car Rental Booking', icon: '🚗' },
  { id: 'Bus Ticket Booking', label: 'Bus Ticket Booking', icon: '🚌' },
]

export function getMarketplaceCategoryLabel(category) {
  const key = Object.keys(categoryLabels).find(value => value.toLowerCase() === String(category || '').trim().toLowerCase())
  return (key && categoryLabels[key])
    || marketplaceCategoryOptions.find(item => item.id.toLowerCase() === String(category || '').trim().toLowerCase())?.label
    || category
}
