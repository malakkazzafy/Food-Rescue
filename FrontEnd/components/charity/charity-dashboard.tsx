'use client'

import { useState } from 'react'
import { useActual, useAvailability, useDonations, useSurplusSummary } from '@/lib/api'
import { prettyDate, todayISO } from '@/lib/date'
import { useLookups } from '@/lib/lookups'
import { DonationList } from '../donation-list'
import { EmptyState, PageIntro, Panel, Segmented, Skeleton, StatSticker } from '../kit'
import { AvailabilityCard } from './availability-card'
import { OfferCard } from './offer-card'

export function CharityDashboard() {
  const lk = useLookups()
  const [cid, setCid] = useState('CHAR_01')
  const today = todayISO()
  const { data: all } = useDonations({ charity_id: cid })
  const { data: availability } = useAvailability()
  const { data: summary } = useSurplusSummary()
  const { data: actual } = useActual()

  const charity = lk.charities.find((c) => c.charity_id === cid)
  const todays = all?.filter((d) => d.date === today) ?? []
  const offers = todays.filter((d) => d.status === 'offered')
  const toCollect = todays.filter((d) => d.status === 'accepted' || d.status === 'partially_accepted')
  const history = all?.filter((d) => d.date < today || d.status === 'picked_up' || d.status === 'rejected') ?? []
  const collected = todays.reduce((n, d) => n + (d.picked_up_quantity ?? 0), 0)
  const committedToday = todays.reduce((n, d) => n + (d.status === 'rejected' ? 0 : d.status === 'offered' ? 0 : (d.accepted_quantity ?? 0)), 0)

  const expected = (summary ?? [])
    .filter((s) => {
      const r = lk.restaurants.find((x) => x.restaurant_id === s.restaurant_id)
      return r && charity?.accepted_categories.includes(r.food_category)
    })
    .map((s) => ({ ...s, category: lk.restaurants.find((x) => x.restaurant_id === s.restaurant_id)?.food_category }))

  return (
    <>
      <PageIntro icon="bag" eyebrow="Charity dashboard" title={charity ? `${charity.name}, ${charity.location}` : 'Your pantry today'}>
        {charity && (
          <p className="max-w-xs text-sm font-semibold text-muted-foreground">
            Accepts {charity.accepted_categories.join(', ')} · pickup {charity.pickup_start}–{charity.pickup_end}
          </p>
        )}
      </PageIntro>

      <Segmented label="Charity" value={cid} onChange={setCid} options={lk.charities.map((c) => ({ value: c.charity_id, label: c.name }))} />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatSticker icon="box" label="New offers" value={all ? offers.length : '–'} hint="waiting for your answer" tone="peel" />
        <StatSticker icon="cherries" label="Committed tonight" value={all ? committedToday : '–'} hint={charity ? `of ${charity.max_capacity_meals} meals capacity` : undefined} delay={60} />
        <StatSticker icon="bag" label="Collected today" value={all ? collected : '–'} hint="meals" delay={120} />
        <StatSticker icon="watermelon" label="Meals rescued (all time)" value={all ? all.reduce((n, d) => n + (d.picked_up_quantity ?? 0), 0) : '–'} tone="leaf" delay={180} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Panel title="Tonight's availability" icon="egg">
          {charity ? <AvailabilityCard key={cid} charity={charity} current={availability?.find((a) => a.charity_id === cid)} /> : <Skeleton className="h-40" />}
        </Panel>

        <Panel title="Expected donations (morning forecast)" icon="pot" className="lg:col-span-2">
          {summary ? (
            expected.length ? (
              <ul className="grid gap-2 sm:grid-cols-2">
                {expected.map((e) => (
                  <li key={e.restaurant_id} className="flex items-center justify-between gap-3 rounded-2xl bg-muted px-4 py-3">
                    <div className="flex min-w-0 flex-col">
                      <span className="truncate font-display font-semibold">{e.name}</span>
                      <span className="text-sm text-muted-foreground">
                        {e.category} · {e.items.filter((i) => i.at_risk).length} items at risk
                      </span>
                    </div>
                    <span className="font-display text-2xl font-semibold tabular-nums text-primary">~{e.total_expected_surplus}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState title="No matching restaurants today" />
            )
          ) : (
            <Skeleton className="h-40" />
          )}
          <p className="text-xs text-muted-foreground">Forecasts are estimates. Only the evening offers below are confirmed food.</p>
        </Panel>
      </div>

      <section className="flex flex-col gap-4" aria-labelledby="offers-title">
        <h2 id="offers-title" className="font-display text-2xl font-semibold">
          Donation offers
        </h2>
        {!all ? (
          <Skeleton className="h-56" />
        ) : offers.length + toCollect.length === 0 ? (
          <EmptyState title="All caught up">New offers land here after restaurants submit their shift numbers.</EmptyState>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {[...offers, ...toCollect].map((d) => (
              <OfferCard key={d.id} donation={d} food={lk.foodName(d.food_id)} restaurant={lk.restaurantName(d.restaurant_id)} surplus={actual?.find((a) => a.id === d.actual_surplus_id)} />
            ))}
          </div>
        )}
      </section>

      <Panel title="Donation history" icon="watermelon">
        {all ? (
          <DonationList donations={history.slice(0, 12)} foodName={lk.foodName} subtitle={(d) => `${lk.restaurantName(d.restaurant_id)} · ${prettyDate(d.date)}`} empty="No history yet" />
        ) : (
          <Skeleton className="h-40" />
        )}
      </Panel>
    </>
  )
}
