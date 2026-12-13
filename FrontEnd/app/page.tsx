import { Hero } from '@/components/home/hero'
import { RoleCards } from '@/components/home/role-cards'
import { TodayJourney } from '@/components/home/today-journey'

export default function HomePage() {
  return (
    <>
      <Hero />
      <TodayJourney />
      <RoleCards />
    </>
  )
}
