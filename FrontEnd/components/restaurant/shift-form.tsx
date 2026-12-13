'use client'

import { useEffect, useState } from 'react'
import { submitActual } from '@/lib/api'
import { todayISO } from '@/lib/date'
import type { ActualSurplus, FoodItem, Prediction, Shift } from '@/lib/types'
import { FoodIcon } from '../food-icon'
import { ErrorNote, Segmented } from '../kit'

type Row = { produced: string; sold: string }

export function ShiftForm({ restaurantId, foods, predictions, actual }: { restaurantId: string; foods: FoodItem[]; predictions: Prediction[]; actual: ActualSurplus[] }) {
  const pending = (['Morning', 'Afternoon', 'Evening'] as Shift[]).find((s) => !actual.some((a) => a.shift === s)) ?? 'Evening'
  const [shift, setShift] = useState<Shift>(pending)
  const [rows, setRows] = useState<Record<string, Row>>({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const [done, setDone] = useState<string | null>(null)

  useEffect(() => {
    const next: Record<string, Row> = {}
    for (const f of foods) {
      const a = actual.find((x) => x.food_id === f.food_id && x.shift === shift)
      const p = predictions.find((x) => x.food_id === f.food_id && x.shift === shift)
      next[f.food_id] = { produced: String(a?.quantity_produced ?? p?.quantity_produced ?? ''), sold: a ? String(a.quantity_sold) : '' }
    }
    setRows(next)
    setDone(null)
    setError(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restaurantId, shift, foods.length])

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setDone(null)
    try {
      const items = foods.map((f) => ({ food_id: f.food_id, quantity_produced: Number(rows[f.food_id]?.produced), quantity_sold: Number(rows[f.food_id]?.sold) }))
      if (items.some((i) => !Number.isInteger(i.quantity_produced) || i.quantity_produced <= 0 || !Number.isInteger(i.quantity_sold) || i.quantity_sold < 0))
        throw new Error('Please enter whole numbers: produced must be above 0, sold 0 or more.')
      if (items.some((i) => i.quantity_sold > i.quantity_produced)) throw new Error('Sold cannot be more than produced.')
      const res = await submitActual({ restaurant_id: restaurantId, date: todayISO(), shift, items })
      setDone(`${res.total_actual_surplus} meals left over, ${res.total_eligible_surplus} eligible for donation. Charities are being matched now.`)
    } catch (err) {
      setError(err)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <Segmented label="Shift" value={shift} onChange={setShift} options={['Morning', 'Afternoon', 'Evening'].map((s) => ({ value: s as Shift, label: s }))} />
      <div className="flex flex-col gap-3">
        {foods.map((f) => {
          const r = rows[f.food_id] ?? { produced: '', sold: '' }
          const left = Number(r.produced) - Number(r.sold)
          return (
            <fieldset key={f.food_id} className="grid grid-cols-2 items-end gap-3 rounded-2xl bg-muted p-3 sm:grid-cols-[1fr_6rem_6rem_5rem]">
              <legend className="sr-only">{f.food_item}</legend>
              <div className="col-span-2 flex flex-col sm:col-span-1">
                <span className="font-display font-semibold">{f.food_item}</span>
                <span className="text-xs text-muted-foreground">{f.default_storage}</span>
              </div>
              {(['produced', 'sold'] as const).map((k) => (
                <label key={k} className="flex flex-col gap-1 text-xs font-bold capitalize text-muted-foreground">
                  {k}
                  <input
                    type="number"
                    inputMode="numeric"
                    min={k === 'produced' ? 1 : 0}
                    required
                    value={r[k]}
                    onChange={(e) => setRows((prev) => ({ ...prev, [f.food_id]: { ...r, [k]: e.target.value } }))}
                    className="h-10 rounded-xl border-2 border-input bg-card px-3 text-base font-bold text-foreground outline-none focus:border-primary"
                  />
                </label>
              ))}
              <div className="col-span-2 flex flex-col items-start sm:col-span-1 sm:items-end">
                <span className="text-xs font-bold text-muted-foreground">Left over</span>
                <span className="font-display text-2xl font-semibold tabular-nums text-primary">{r.produced && r.sold && left >= 0 ? left : '–'}</span>
              </div>
            </fieldset>
          )
        })}
      </div>
      <ErrorNote error={error} />
      {done && (
        <p role="status" className="flex items-center gap-3 rounded-2xl bg-leaf-soft px-4 py-3 text-sm font-bold">
          <FoodIcon name="cherries" size={36} motion="bob" />
          {done}
        </p>
      )}
      <button type="submit" disabled={busy || !foods.length} className="candy-btn w-full bg-primary text-primary-foreground disabled:opacity-60 sm:w-fit">
        {busy ? 'Sending…' : `Submit ${shift.toLowerCase()} shift`}
      </button>
    </form>
  )
}
