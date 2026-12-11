'use client'

import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { ActualSurplus, Prediction } from '@/lib/types'

const SHIFTS = ['Morning', 'Afternoon', 'Evening'] as const

export function SurplusChart({ predictions, actual, foodName }: { predictions: Prediction[]; actual: ActualSurplus[]; foodName: (id: string) => string }) {
  const foods = [...new Set(predictions.map((p) => p.food_id))]
  const data = foods.flatMap((f) =>
    SHIFTS.map((s) => ({
      name: `${foodName(f).split(' ')[0]} · ${s.slice(0, 3)}`,
      Predicted: predictions.find((p) => p.food_id === f && p.shift === s)?.expected_surplus ?? 0,
      Actual: actual.find((a) => a.food_id === f && a.shift === s)?.actual_surplus ?? null,
    })),
  )
  return (
    <div className="h-72 w-full" role="img" aria-label="Predicted versus actual surplus per food item and shift">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} barGap={4} margin={{ left: -18, right: 4, top: 8 }}>
          <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="4 6" />
          <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} interval={0} angle={-18} dy={8} height={48} />
          <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: 'var(--muted-foreground)' }} allowDecimals={false} />
          <Tooltip
            cursor={{ fill: 'var(--muted)', radius: 12 }}
            contentStyle={{ borderRadius: 16, border: '2px solid var(--border)', fontFamily: 'var(--font-nunito)', fontWeight: 700 }}
          />
          <Legend iconType="circle" wrapperStyle={{ fontSize: 13, fontWeight: 700 }} />
          <Bar dataKey="Predicted" fill="var(--chart-4)" radius={[10, 10, 4, 4]} />
          <Bar dataKey="Actual" fill="var(--chart-1)" radius={[10, 10, 4, 4]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
