'use client'

import { useActual, useAvailability, useDonations, useSurplusSummary } from '@/lib/api'
import { prettyDate, todayISO } from '@/lib/date'
import { FoodIcon, type FoodIconName } from '../food-icon'
import { Skeleton } from '../kit'

const STEPS: { wf: string; title: string; icon: FoodIconName }[] = [
  { wf: 'WF1', title: 'Predict demand', icon: 'egg' },
  { wf: 'WF2', title: 'Warn charities', icon: 'bag' },
  { wf: 'WF3', title: 'Measure leftovers', icon: 'pot' },
  { wf: 'WF4', title: 'Match charities', icon: 'cherries' },
  { wf: 'WF5', title: 'Confirm pickup', icon: 'box' },
  { wf: 'WF6', title: 'Report impact', icon: 'watermelon' },
]

function Num({ value, label }: { value?: number; label: string }) {
  return (
    <div className="flex flex-col">
      {value === undefined ? <Skeleton className="h-9 w-16" /> : <span className="font-display text-4xl font-semibold tabular-nums">{value}</span>}
      <span className="text-sm font-semibold text-muted-foreground">{label}</span>
    </div>
  )
}

export function TodayJourney() {
  const today = todayISO()
  const { data: summary } = useSurplusSummary()
  const { data: actual } = useActual()
  const { data: donations } = useDonations({ date: today })
  const { data: availability } = useAvailability()

  const expected = summary?.reduce((n, r) => n + r.total_expected_surplus, 0)
  const atRisk = summary?.reduce((n, r) => n + r.items.filter((i) => i.at_risk).length, 0)
  const available = availability?.filter((a) => a.status === 'available').length
  const actualTotal = actual?.reduce((n, a) => n + a.actual_surplus, 0)
  const accepted = donations?.reduce((n, d) => n + (d.accepted_quantity ?? 0), 0)
  const picked = donations?.reduce((n, d) => n + (d.picked_up_quantity ?? 0), 0)

  return (
    <section className="flex flex-col gap-5" aria-labelledby="today-title">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h2 id="today-title" className="font-display text-3xl font-semibold">
          {"Today's rescue"}
        </h2>
        <p className="font-semibold text-muted-foreground">{prettyDate(today)}</p>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <article className="group sticker flex flex-col gap-5 bg-peel-soft p-6">
          <header className="flex items-center gap-3">
            <FoodIcon name="egg" size={60} motion="bob" />
            <div>
              <p className="text-sm font-bold uppercase tracking-widest text-muted-foreground">Stage A · Morning</p>
              <h3 className="font-display text-2xl font-semibold">Predict before waste</h3>
            </div>
          </header>
          <div className="flex flex-wrap gap-x-10 gap-y-4">
            <Num value={expected} label="meals expected to be left" />
            <Num value={atRisk} label="items at risk" />
            <Num value={available} label="charities said yes" />
          </div>
        </article>

        <article className="group sticker flex flex-col gap-5 bg-leaf-soft p-6">
          <header className="flex items-center gap-3">
            <FoodIcon name="box" size={60} motion="bob" />
            <div>
              <p className="text-sm font-bold uppercase tracking-widest text-muted-foreground">Stage B · Evening</p>
              <h3 className="font-display text-2xl font-semibold">Automate after surplus</h3>
            </div>
          </header>
          <div className="flex flex-wrap gap-x-10 gap-y-4">
            <Num value={actualTotal} label="actual leftovers so far" />
            <Num value={accepted} label="accepted by charities" />
            <Num value={picked} label="already picked up" />
          </div>
        </article>
      </div>

      <ol className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6" aria-label="Automation workflow">
        {STEPS.map((s, i) => (
          <li key={s.wf} className="group sticker flex animate-rise flex-col items-center gap-1 p-4 text-center" style={{ animationDelay: `${i * 70}ms` }}>
            <FoodIcon name={s.icon} size={52} />
            <span className="font-display text-xs font-semibold text-primary">{s.wf}</span>
            <span className="text-sm font-bold leading-tight">{s.title}</span>
          </li>
        ))}
      </ol>
    </section>
  )
}
