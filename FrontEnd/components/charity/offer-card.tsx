'use client'

import { Check, Minus, X } from 'lucide-react'
import { useState } from 'react'
import { confirmPickup, respondToDonation } from '@/lib/api'
import type { ActualSurplus, Donation } from '@/lib/types'
import { FoodIcon } from '../food-icon'
import { ErrorNote, StatusPill } from '../kit'

export function OfferCard({ donation, food, restaurant, surplus }: { donation: Donation; food: string; restaurant: string; surplus?: ActualSurplus }) {
  const [partial, setPartial] = useState(false)
  const [qty, setQty] = useState(String(Math.max(1, Math.floor(donation.offered_quantity / 2))))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)

  const act = async (fn: () => Promise<unknown>) => {
    setBusy(true)
    setError(null)
    try {
      await fn()
      setPartial(false)
    } catch (e) {
      setError(e)
    } finally {
      setBusy(false)
    }
  }

  const deadline = surplus?.safe_distribution_deadline?.slice(11, 16)
  const canPickup = donation.status === 'accepted' || donation.status === 'partially_accepted'

  return (
    <article className="group flex animate-rise flex-col gap-3 rounded-3xl border-2 border-border bg-card p-4">
      <header className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="grid size-14 shrink-0 place-items-center rounded-2xl bg-peel-soft">
            <FoodIcon name={donation.status === 'offered' ? 'box' : 'bag'} size={44} />
          </div>
          <div className="flex min-w-0 flex-col">
            <h3 className="font-display text-lg font-semibold leading-tight">{food}</h3>
            <p className="text-sm text-muted-foreground">from {restaurant}</p>
          </div>
        </div>
        <StatusPill status={donation.status} />
      </header>

      <dl className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-2xl bg-muted px-2 py-2">
          <dt className="text-xs font-bold text-muted-foreground">Meals</dt>
          <dd className="font-display text-2xl font-semibold tabular-nums">{donation.accepted_quantity ?? donation.offered_quantity}</dd>
        </div>
        <div className="rounded-2xl bg-muted px-2 py-2">
          <dt className="text-xs font-bold text-muted-foreground">Safe until</dt>
          <dd className="font-display text-2xl font-semibold tabular-nums">{deadline ?? '–'}</dd>
        </div>
        <div className="rounded-2xl bg-muted px-2 py-2">
          <dt className="text-xs font-bold text-muted-foreground">Match</dt>
          <dd className="font-display text-2xl font-semibold tabular-nums">#{donation.match_rank ?? '–'}</dd>
        </div>
      </dl>

      {surplus && (
        <p className="text-xs font-bold text-muted-foreground">
          {surplus.storage_conditions} · {surplus.shift} shift · <span className="text-primary">Eligible (verified rules)</span>
        </p>
      )}

      {donation.match_explanation && (
        <p className="rounded-2xl bg-leaf-soft px-3 py-2 text-sm leading-relaxed">
          <span className="font-bold">Why you: </span>
          {donation.match_explanation}
        </p>
      )}

      <ErrorNote error={error} />

      {donation.status === 'offered' && !partial && (
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={busy} onClick={() => act(() => respondToDonation(donation.id, { response: 'accept' }))} className="candy-btn flex-1 bg-primary text-primary-foreground disabled:opacity-60">
            <Check className="size-4" strokeWidth={3} /> Accept all
          </button>
          <button type="button" disabled={busy || donation.offered_quantity < 2} onClick={() => setPartial(true)} className="candy-btn flex-1 bg-accent text-accent-foreground disabled:opacity-60">
            <Minus className="size-4" strokeWidth={3} /> Some
          </button>
          <button type="button" disabled={busy} onClick={() => act(() => respondToDonation(donation.id, { response: 'reject' }))} className="candy-btn border-2 border-border bg-card text-foreground disabled:opacity-60">
            <X className="size-4" strokeWidth={3} /> Decline
          </button>
        </div>
      )}

      {donation.status === 'offered' && partial && (
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            act(() => respondToDonation(donation.id, { response: 'partial', accepted_quantity: Number(qty) }))
          }}
        >
          <label className="flex flex-1 flex-col gap-1 text-xs font-bold text-muted-foreground">
            How many meals can you take? (1–{donation.offered_quantity - 1})
            <input
              type="number"
              min={1}
              max={donation.offered_quantity - 1}
              required
              value={qty}
              onChange={(e) => setQty(e.target.value)}
              className="h-11 rounded-xl border-2 border-input bg-card px-3 text-base font-bold text-foreground outline-none focus:border-primary"
            />
          </label>
          <button type="submit" disabled={busy} className="candy-btn bg-primary text-primary-foreground disabled:opacity-60">
            Confirm
          </button>
          <button type="button" onClick={() => setPartial(false)} className="candy-btn border-2 border-border bg-card text-foreground">
            Cancel
          </button>
        </form>
      )}

      {canPickup && (
        <button type="button" disabled={busy} onClick={() => act(() => confirmPickup(donation.id, 'Charity volunteer'))} className="candy-btn w-full bg-foreground text-background disabled:opacity-60">
          {busy ? 'Saving…' : 'Confirm collection'}
        </button>
      )}
    </article>
  )
}
