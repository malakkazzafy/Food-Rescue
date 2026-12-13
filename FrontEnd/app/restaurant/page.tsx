import type { Metadata } from 'next'
import { RestaurantDashboard } from '@/components/restaurant/restaurant-dashboard'

export const metadata: Metadata = { title: 'Restaurant dashboard · Food Rescue AI' }

export default function RestaurantPage() {
  return <RestaurantDashboard />
}
