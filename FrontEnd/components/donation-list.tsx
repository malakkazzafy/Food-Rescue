import type { Donation } from '@/lib/types'
import { EmptyState, StatusPill } from './kit'

export function DonationList({
  donations,
  foodName,
  subtitle,
  empty = 'No donations yet',
}: {
  donations: Donation[]
  foodName: (id: string) => string
  subtitle: (d: Donation) => string
  empty?: string
}) {
  if (!donations.length) return <EmptyState title={empty}>Offers appear here as soon as charities are matched.</EmptyState>
  return (
    <ul className="flex flex-col gap-2">
      {donations.map((d) => (
        <li key={d.id} className="flex items-center justify-between gap-3 rounded-2xl bg-muted px-4 py-3">
          <div className="flex min-w-0 flex-col">
            <span className="truncate font-display font-semibold">{foodName(d.food_id)}</span>
            <span className="truncate text-sm text-muted-foreground">{subtitle(d)}</span>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <span className="text-right text-sm font-bold tabular-nums">
              {d.picked_up_quantity ?? d.accepted_quantity ?? d.offered_quantity}
              <span className="text-muted-foreground">/{d.offered_quantity}</span>
            </span>
            <StatusPill status={d.status} />
          </div>
        </li>
      ))}
    </ul>
  )
}
