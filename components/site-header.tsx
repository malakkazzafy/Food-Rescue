'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useHealth } from '@/lib/api'
import { cn } from '@/lib/utils'
import { FoodIcon, type FoodIconName } from './food-icon'

const NAV: { href: string; label: string; icon: FoodIconName }[] = [
  { href: '/', label: 'Overview', icon: 'watermelon' },
  { href: '/restaurant', label: 'Restaurant', icon: 'pot' },
  { href: '/charity', label: 'Charity', icon: 'bag' },
  { href: '/admin', label: 'Admin', icon: 'broccoli' },
]

export function SiteHeader() {
  const pathname = usePathname()
  const { data: health, error } = useHealth()
  const live = health && health.mode !== 'frontend-mock'

  return (
    <header className="sticky top-0 z-40 border-b-2 border-border bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <Link href="/" className="group flex items-center gap-2 rounded-2xl focus-visible:outline-2 focus-visible:outline-ring">
          <FoodIcon name="mascot" size={40} />
          <span className="font-display text-xl font-semibold leading-none">
            Food Rescue <span className="text-accent">AI</span>
          </span>
        </Link>

        <nav aria-label="Dashboards" className="order-3 w-full overflow-x-auto md:order-2 md:w-auto">
          <ul className="flex gap-1.5">
            {NAV.map((n) => {
              const active = n.href === '/' ? pathname === '/' : pathname.startsWith(n.href)
              return (
                <li key={n.href}>
                  <Link
                    href={n.href}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'group flex items-center gap-1.5 rounded-full border-2 py-1 pl-1.5 pr-3.5 font-display text-sm font-medium transition-colors',
                      active ? 'border-foreground bg-foreground text-background' : 'border-transparent hover:border-border hover:bg-card',
                    )}
                  >
                    <FoodIcon name={n.icon} size={28} />
                    {n.label}
                  </Link>
                </li>
              )
            })}
          </ul>
        </nav>

        <span
          className={cn(
            'order-2 flex items-center gap-1.5 rounded-full border-2 px-3 py-1 text-xs font-bold md:order-3',
            error ? 'border-destructive/40 text-destructive' : live ? 'border-primary/40 text-primary' : 'border-accent/50 text-foreground',
          )}
          title={live ? 'Connected to the FastAPI backend' : 'Set BACKEND_URL to connect the real backend'}
        >
          <span className={cn('size-2 rounded-full', error ? 'bg-destructive' : live ? 'bg-primary' : 'bg-accent')} aria-hidden />
          {error ? 'Backend offline' : live ? 'Live backend' : 'Demo data'}
        </span>
      </div>
    </header>
  )
}
