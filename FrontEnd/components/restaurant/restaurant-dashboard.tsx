'use client'

import { useState } from 'react'
import { useActual, useAvailability, useDonations, useFoodItems, usePredictions } from '@/lib/api'
import { todayISO } from '@/lib/date'
import { useLookups } from '@/lib/lookups'
import { DonationList } from '../donation-list'
import { PageIntro, Panel, Segmented, Skeleton, StatSticker } from '../kit'
import { ShiftForm } from './shift-form'
import { SurplusChart } from './surplus-chart'

export function RestaurantDashboard() {
  const lk = useLookups()
  const [rid, setRid] = useState('REST_01')
  const today = todayISO()
  const { data: foods } = useFoodItems(rid)
  const { data: predictions } = usePredictions(rid)
  const { data: actual } = useActual(rid)
  const { data: donations } = useDonations({ date: today, restaurant_id: rid })
  const { data: availability } = useAvailability()

  const restaurant = lk.restaurants.find((r) => r.restaurant_id === rid)
  const predicted = predictions?.reduce((n, p) => n + p.expected_surplus, 0)
  const actualTotal = actual?.reduce((n, a) => n + a.actual_surplus, 0)
  const accepted = donations?.reduce((n, d) => n + (d.accepted_quantity ?? 0), 0)
  const picked = donations?.reduce((n, d) => n + (d.picked_up_quantity ?? 0), 0)
  const flagged = actual?.filter((a) => a.flagged).length ?? 0
  const ineligible = actual?.filter((a) => !a.is_eligible) ?? []
  const nearby = lk.charities.filter((c) => restaurant && c.accepted_categories.includes(restaurant.food_category))

  return (
    <>
      <PageIntro icon="pot" eyebrow="Restaurant dashboard" title={restaurant ? `${restaurant.name}, ${restaurant.location}` : 'Your kitchen today'}>
        <p className="max-w-xs text-sm font-semibold text-muted-foreground">Production target: {restaurant?.daily_production_target ?? '–'} meals / day</p>
      </PageIntro>

      <Segmented label="Restaurant" value={rid} onChange={setRid} options={lk.restaurants.map((r) => ({ value: r.restaurant_id, label: r.name }))} />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatSticker icon="egg" label="Predicted surplus" value={predicted ?? '–'} hint="this morning's ML forecast" tone="peel" />
        <StatSticker icon="box" label="Actual surplus" value={actualTotal ?? '–'} hint={flagged ? `${flagged} items differ a lot from forecast` : 'from submitted shifts'} delay={60} />
        <StatSticker icon="cherries" label="Accepted by charities" value={accepted ?? '–'} hint="meals" delay={120} />
        <StatSticker icon="bag" label="Picked up" value={picked ?? '–'} hint="meals rescued today" tone="leaf" delay={180} />
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <Panel title="Predicted vs actual surplus" icon="egg" className="lg:col-span-3">
          {predictions && actual ? <SurplusChart predictions={predictions} actual={actual} foodName={lk.foodName} /> : <Skeleton className="h-72" />}
          {ineligible.length > 0 && (
            <div className="rounded-2xl border-2 border-dashed border-destructive/40 px-4 py-3 text-sm">
              <p className="font-bold text-destructive">Not eligible for donation (food safety rules)</p>
              <ul className="mt-1 flex flex-col gap-0.5 text-muted-foreground">
                {ineligible.map((a) => (
                  <li key={a.id}>
                    {lk.foodName(a.food_id)} · {a.shift}: {a.ineligible_reason}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Panel>

        <Panel title="Early charity responses" icon="bag" className="lg:col-span-2">
          <ul className="flex flex-col gap-2">
            {nearby.map((c) => {
              const a = availability?.find((x) => x.charity_id === c.charity_id)
              return (
                <li key={c.charity_id} className="flex items-center justify-between gap-3 rounded-2xl bg-muted px-4 py-3">
                  <div className="flex min-w-0 flex-col">
                    <span className="truncate font-display font-semibold">{c.name}</span>
                    <span className="text-sm text-muted-foreground">
                      {c.location} · pickup {c.pickup_start}–{c.pickup_end}
                    </span>
                  </div>
                  <span
                    className={
                      a?.status === 'available'
                        ? 'rounded-full bg-primary px-2.5 py-0.5 text-xs font-bold text-primary-foreground'
                        : a?.status === 'unavailable'
                          ? 'rounded-full bg-card px-2.5 py-0.5 text-xs font-bold text-muted-foreground'
                          : 'rounded-full border-2 border-dashed border-border px-2.5 py-0.5 text-xs font-bold text-muted-foreground'
                    }
                  >
                    {a?.status === 'available' ? `Ready · ${a.available_capacity ?? '?'} meals` : a?.status === 'unavailable' ? 'Not today' : 'No answer yet'}
                  </span>
                </li>
              )
            })}
          </ul>
        </Panel>
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <Panel title="Submit shift production & sales" icon="pot" className="lg:col-span-3">
          {foods && predictions && actual ? (
            <ShiftForm key={rid} restaurantId={rid} foods={foods} predictions={predictions} actual={actual} />
          ) : (
            <Skeleton className="h-64" />
          )}
        </Panel>
        <Panel title="Donation status" icon="cherries" className="lg:col-span-2">
          {donations ? (
            <DonationList donations={donations} foodName={lk.foodName} subtitle={(d) => `${d.charity_name ?? lk.charityName(d.charity_id)} · rank ${d.match_rank ?? '–'}`} />
          ) : (
            <Skeleton className="h-48" />
          )}
        </Panel>
      </div>
    </>
  )
}
