'use client'

import { useState } from 'react'
import { runMatching, useAccuracy, useDaily, useDonations, useSummary, useSurplusSummary } from '@/lib/api'
import { todayISO } from '@/lib/date'
import { useLookups } from '@/lib/lookups'
import { ErrorNote, PageIntro, Panel, Skeleton, StatSticker, StatusPill } from '../kit'
import { ImpactChart } from './impact-chart'
import { WorkflowMonitor } from './workflow-monitor'

const pct = (v: number | null | undefined) => (v === null || v === undefined ? '–' : `${Math.round(v * 100)}%`)

export function AdminDashboard() {
  const lk = useLookups()
  const { data: week } = useSummary(7)
  const { data: daily } = useDaily(7)
  const { data: accuracy } = useAccuracy(7)
  const { data: ranking } = useSurplusSummary()
  const { data: matches } = useDonations({ date: todayISO() })
  const [running, setRunning] = useState(false)
  const [runMsg, setRunMsg] = useState<string | null>(null)
  const [runErr, setRunErr] = useState<unknown>(null)

  const max = Math.max(1, ...(ranking ?? []).map((r) => r.total_expected_surplus))

  const onRun = async () => {
    setRunning(true)
    setRunErr(null)
    setRunMsg(null)
    try {
      const res = await runMatching()
      setRunMsg(`${res.offers_created} new offers created${res.needs_human_review ? ' · some food still needs a human review' : ''}.`)
    } catch (e) {
      setRunErr(e)
    } finally {
      setRunning(false)
    }
  }

  return (
    <>
      <PageIntro icon="broccoli" eyebrow="Admin dashboard" title="The whole kitchen, at a glance">
        <p className="max-w-xs text-sm font-semibold text-muted-foreground">Last 7 days across 6 restaurants and 4 charities</p>
      </PageIntro>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatSticker icon="watermelon" label="Meals donated" value={week?.meals_donated ?? '–'} hint={`donation rate ${pct(week?.donation_rate)}`} tone="leaf" />
        <StatSticker icon="onigiri" label="Meals not rescued" value={week?.meals_wasted ?? '–'} hint={`${week?.ineligible_surplus ?? 0} failed safety rules`} delay={60} />
        <StatSticker icon="egg" label="Prediction MAE" value={accuracy?.mae_surplus?.toFixed(2) ?? '–'} hint={`meals · ${accuracy?.flagged_items ?? 0} flagged items`} tone="peel" delay={120} />
        <StatSticker icon="cherries" label="Matching success" value={pct(week?.matching_success_rate)} hint={`${week?.workflow_runs.failed ?? 0} failed workflow runs`} delay={180} />
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <Panel title="Daily impact" icon="watermelon" className="lg:col-span-3">
          {daily ? <ImpactChart days={daily} /> : <Skeleton className="h-72" />}
        </Panel>
        <Panel title="Expected surplus by restaurant" icon="pot" className="lg:col-span-2">
          {ranking ? (
            <ol className="flex flex-col gap-3">
              {ranking.map((r) => (
                <li key={r.restaurant_id} className="flex flex-col gap-1">
                  <div className="flex items-center justify-between text-sm font-bold">
                    <span>{r.name}</span>
                    <span className="tabular-nums">
                      {r.total_expected_surplus} <span className="text-muted-foreground">· {r.items.filter((i) => i.at_risk).length} at risk</span>
                    </span>
                  </div>
                  <div className="h-3 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-accent transition-[width] duration-700" style={{ width: `${(r.total_expected_surplus / max) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <Skeleton className="h-64" />
          )}
        </Panel>
      </div>

      <Panel
        title="Donation matching results (today)"
        icon="cherries"
        action={
          <button type="button" onClick={onRun} disabled={running} className="candy-btn bg-primary py-2 text-sm text-primary-foreground disabled:opacity-60">
            {running ? 'Matching…' : 'Run matching (WF4)'}
          </button>
        }
      >
        <ErrorNote error={runErr} />
        {runMsg && (
          <p role="status" className="rounded-2xl bg-leaf-soft px-4 py-2 text-sm font-bold">
            {runMsg}
          </p>
        )}
        {matches ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="text-xs uppercase tracking-wider text-muted-foreground">
                  <th scope="col" className="px-3 py-2 font-bold">Restaurant</th>
                  <th scope="col" className="px-3 py-2 font-bold">Food</th>
                  <th scope="col" className="px-3 py-2 font-bold">Charity</th>
                  <th scope="col" className="px-3 py-2 text-right font-bold">Rank</th>
                  <th scope="col" className="px-3 py-2 text-right font-bold">Score</th>
                  <th scope="col" className="px-3 py-2 text-right font-bold">Meals</th>
                  <th scope="col" className="px-3 py-2 font-bold">Status</th>
                </tr>
              </thead>
              <tbody>
                {matches.slice(0, 14).map((d) => (
                  <tr key={d.id} className="border-t-2 border-border">
                    <td className="px-3 py-2.5 font-semibold">{lk.restaurantName(d.restaurant_id)}</td>
                    <td className="px-3 py-2.5">{lk.foodName(d.food_id)}</td>
                    <td className="px-3 py-2.5">{d.charity_name ?? lk.charityName(d.charity_id)}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">#{d.match_rank ?? '–'}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{d.match_score?.toFixed(2) ?? '–'}</td>
                    <td className="px-3 py-2.5 text-right font-bold tabular-nums">
                      {d.accepted_quantity ?? d.offered_quantity}/{d.offered_quantity}
                    </td>
                    <td className="px-3 py-2.5">
                      <StatusPill status={d.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Skeleton className="h-48" />
        )}
      </Panel>

      <Panel title="Workflow monitor (n8n)" icon="broccoli">
        <WorkflowMonitor />
      </Panel>
    </>
  )
}
