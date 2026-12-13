'use client'

import { useState } from 'react'
import { setAvailability } from '@/lib/api'
import { todayISO } from '@/lib/date'
import type { Charity, CharityAvailability } from '@/lib/types'
import { ErrorNote } from '../kit'

export function AvailabilityCard({ charity, current }: { charity: Charity; current?: CharityAvailability }) {
  const [capacity, setCapacity] = useState(String(current?.available_capacity ?? charity.max_capacity_meals))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)

  const save = async (status: 'available' | 'unavailable') => {
    setBusy(true)
    setError(null)
    try {
      await setAvailability(charity.charity_id, {
        date: todayISO(),
        status,
        available_capacity: status === 'available' ? Math.min(Number(capacity) || 0, charity.max_capacity_meals) : 0,
      })
    } catch (e) {
      setError(e)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-pretty leading-relaxed text-muted-foreground">
        {current
          ? current.status === 'available'
            ? `You told restaurants you can take up to ${current.available_capacity ?? '?'} meals tonight.`
            : 'You marked tonight as unavailable. We will not send you offers.'
          : 'Can you collect food tonight? Your answer helps restaurants plan early.'}
      </p>
      <label className="flex flex-col gap-1 text-xs font-bold text-muted-foreground">
        Meals you can take (max {charity.max_capacity_meals})
        <input
          type="number"
          min={0}
          max={charity.max_capacity_meals}
          value={capacity}
          onChange={(e) => setCapacity(e.target.value)}
          className="h-11 rounded-xl border-2 border-input bg-card px-3 text-base font-bold text-foreground outline-none focus:border-primary"
        />
      </label>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy}
          aria-pressed={current?.status === 'available'}
          onClick={() => save('available')}
          className="candy-btn flex-1 bg-primary text-primary-foreground disabled:opacity-60"
        >
          Yes, we can collect
        </button>
        <button
          type="button"
          disabled={busy}
          aria-pressed={current?.status === 'unavailable'}
          onClick={() => save('unavailable')}
          className="candy-btn flex-1 border-2 border-border bg-card text-foreground disabled:opacity-60"
        >
          Not today
        </button>
      </div>
      <ErrorNote error={error} />
    </div>
  )
}
