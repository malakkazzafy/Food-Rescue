import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import type { DonationStatus } from '@/lib/types'
import { FoodIcon, type FoodIconName } from './food-icon'

export function PageIntro({ icon, eyebrow, title, children }: { icon: FoodIconName; eyebrow: string; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div className="flex items-center gap-4">
        <div className="group grid size-20 shrink-0 place-items-center rounded-3xl bg-card sticker">
          <FoodIcon name={icon} size={64} motion="bob" priority />
        </div>
        <div className="flex flex-col gap-1">
          <p className="font-display text-sm font-medium uppercase tracking-widest text-primary">{eyebrow}</p>
          <h1 className="text-balance font-display text-3xl font-semibold leading-tight md:text-4xl">{title}</h1>
        </div>
      </div>
      {children}
    </div>
  )
}

export function StatSticker({
  icon,
  label,
  value,
  hint,
  tone = 'card',
  delay = 0,
}: {
  icon: FoodIconName
  label: string
  value: ReactNode
  hint?: ReactNode
  tone?: 'card' | 'leaf' | 'peel'
  delay?: number
}) {
  return (
    <div
      className={cn(
        'group sticker flex animate-rise items-center gap-4 p-4',
        tone === 'leaf' && 'bg-leaf-soft',
        tone === 'peel' && 'bg-peel-soft',
      )}
      style={{ animationDelay: `${delay}ms` }}
    >
      <FoodIcon name={icon} size={56} />
      <div className="flex min-w-0 flex-col">
        <span className="text-sm font-semibold text-muted-foreground">{label}</span>
        <span className="font-display text-3xl font-semibold leading-tight tabular-nums">{value}</span>
        {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
      </div>
    </div>
  )
}

export function Panel({ title, icon, action, children, className }: { title: string; icon?: FoodIconName; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn('sticker flex flex-col gap-4 p-5', className)} aria-label={title}>
      <header className="group flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {icon && <FoodIcon name={icon} size={32} />}
          <h2 className="font-display text-lg font-semibold">{title}</h2>
        </div>
        {action}
      </header>
      {children}
    </section>
  )
}

const STATUS: Record<DonationStatus, { label: string; className: string }> = {
  offered: { label: 'Offered', className: 'bg-peel-soft text-foreground border-accent/40' },
  accepted: { label: 'Accepted', className: 'bg-leaf-soft text-secondary-foreground border-primary/30' },
  partially_accepted: { label: 'Partly accepted', className: 'bg-leaf-soft text-secondary-foreground border-primary/30 border-dashed' },
  rejected: { label: 'Declined', className: 'bg-muted text-muted-foreground border-border' },
  picked_up: { label: 'Picked up', className: 'bg-primary text-primary-foreground border-primary' },
}

export function StatusPill({ status }: { status: DonationStatus }) {
  const s = STATUS[status]
  return <span className={cn('inline-flex shrink-0 items-center rounded-full border-2 px-2.5 py-0.5 text-xs font-bold', s.className)}>{s.label}</span>
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl bg-muted px-4 py-8 text-center">
      <FoodIcon name="onigiri" size={72} motion="bob" />
      <p className="font-display font-semibold">{title}</p>
      {children && <p className="max-w-xs text-pretty text-sm text-muted-foreground">{children}</p>}
    </div>
  )
}

export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            'rounded-full border-2 px-4 py-1.5 font-display text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
            value === o.value ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card hover:border-primary/50',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-2xl bg-muted', className)} />
}

export function ErrorNote({ error }: { error: unknown }) {
  if (!error) return null
  return (
    <p role="alert" className="rounded-2xl border-2 border-destructive/30 bg-card px-4 py-3 text-sm font-semibold text-destructive">
      {(error as Error).message ?? 'Something went wrong'}
    </p>
  )
}
