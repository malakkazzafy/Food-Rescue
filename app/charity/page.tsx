import type { Metadata } from 'next'
import { CharityDashboard } from '@/components/charity/charity-dashboard'

export const metadata: Metadata = { title: 'Charity dashboard · Food Rescue AI' }

export default function CharityPage() {
  return <CharityDashboard />
}
