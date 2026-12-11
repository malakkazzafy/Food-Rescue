'use client'

import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { shortDay } from '@/lib/date'
import type { ReportSummary } from '@/lib/types'

export function ImpactChart({ days }: { days: ReportSummary[] }) {
  const data = days.map((d) => ({
    day: shortDay(d.date_from),
    Donated: d.meals_donated,
    'Waiting / wasted': Math.max(0, d.meals_wasted - d.ineligible_surplus),
    Ineligible: d.ineligible_surplus,
  }))
  return (
    <div className="h-72 w-full" role="img" aria-label="Meals donated, waiting or wasted, and ineligible per day over the last week">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ left: -18, right: 4, top: 8 }}>
          <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="4 6" />
          <XAxis dataKey="day" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: 'var(--muted-foreground)', fontWeight: 700 }} />
          <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: 'var(--muted-foreground)' }} allowDecimals={false} />
          <Tooltip cursor={{ fill: 'var(--muted)', radius: 12 }} contentStyle={{ borderRadius: 16, border: '2px solid var(--border)', fontWeight: 700 }} />
          <Legend iconType="circle" wrapperStyle={{ fontSize: 13, fontWeight: 700 }} />
          <Bar dataKey="Donated" stackId="a" fill="var(--chart-1)" />
          <Bar dataKey="Waiting / wasted" stackId="a" fill="var(--chart-2)" />
          <Bar dataKey="Ineligible" stackId="a" fill="var(--chart-5)" radius={[10, 10, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
