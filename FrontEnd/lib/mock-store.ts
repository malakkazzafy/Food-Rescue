import 'server-only'
import { shiftDays, todayISO } from './date'
import type {
  ActualSubmission,
  ActualSurplus,
  Charity,
  CharityAvailability,
  Donation,
  FoodItem,
  Prediction,
  PredictionAccuracy,
  ReportSummary,
  RespondBody,
  Restaurant,
  Shift,
  SurplusSummary,
  WorkflowLog,
} from './types'

/*
 * In-memory mock of the FastAPI backend, used only when BACKEND_URL is not set.
 * Seeded from the same CSVs as backend/data so the demo looks like the real system.
 * Mirrors Team Rule #8: "use mock API responses when a component is not ready".
 */

const RESTAURANTS: Restaurant[] = [
  { restaurant_id: 'REST_01', name: 'Nile Bites', location: 'Nasr City', food_category: 'Egyptian', daily_production_target: 360 },
  { restaurant_id: 'REST_02', name: 'Cairo Grill', location: 'Maadi', food_category: 'Grill', daily_production_target: 300 },
  { restaurant_id: 'REST_03', name: 'Pasta & Co', location: 'Zamalek', food_category: 'Italian', daily_production_target: 240 },
  { restaurant_id: 'REST_04', name: 'Shawarma House', location: 'Dokki', food_category: 'Fast Food', daily_production_target: 420 },
  { restaurant_id: 'REST_05', name: 'Green Bowl', location: 'New Cairo', food_category: 'Healthy', daily_production_target: 210 },
  { restaurant_id: 'REST_06', name: 'Al-Sultan Kitchen', location: 'Heliopolis', food_category: 'Oriental', daily_production_target: 330 },
]

const HEATED = 'Heated Holding (60°C)'
const FRIDGE = 'Refrigerated (4°C)'

const FOOD_ITEMS: FoodItem[] = [
  { food_id: 'FOOD_01', restaurant_id: 'REST_01', food_item: 'Koshary', food_category: 'Egyptian', selling_price: 60, default_storage: HEATED },
  { food_id: 'FOOD_02', restaurant_id: 'REST_01', food_item: 'Molokhia & Rice', food_category: 'Egyptian', selling_price: 120, default_storage: HEATED },
  { food_id: 'FOOD_03', restaurant_id: 'REST_02', food_item: 'Mixed Grill', food_category: 'Grill', selling_price: 220, default_storage: HEATED },
  { food_id: 'FOOD_04', restaurant_id: 'REST_02', food_item: 'Grilled Chicken', food_category: 'Grill', selling_price: 160, default_storage: HEATED },
  { food_id: 'FOOD_05', restaurant_id: 'REST_03', food_item: 'Alfredo Pasta', food_category: 'Italian', selling_price: 150, default_storage: HEATED },
  { food_id: 'FOOD_06', restaurant_id: 'REST_03', food_item: 'Margherita Pizza', food_category: 'Italian', selling_price: 130, default_storage: HEATED },
  { food_id: 'FOOD_07', restaurant_id: 'REST_04', food_item: 'Chicken Shawarma', food_category: 'Fast Food', selling_price: 85, default_storage: HEATED },
  { food_id: 'FOOD_08', restaurant_id: 'REST_04', food_item: 'Beef Shawarma', food_category: 'Fast Food', selling_price: 95, default_storage: HEATED },
  { food_id: 'FOOD_09', restaurant_id: 'REST_05', food_item: 'Quinoa Salad', food_category: 'Healthy', selling_price: 110, default_storage: FRIDGE },
  { food_id: 'FOOD_10', restaurant_id: 'REST_05', food_item: 'Grilled Salmon Bowl', food_category: 'Healthy', selling_price: 210, default_storage: FRIDGE },
  { food_id: 'FOOD_11', restaurant_id: 'REST_06', food_item: 'Fattah', food_category: 'Oriental', selling_price: 170, default_storage: HEATED },
  { food_id: 'FOOD_12', restaurant_id: 'REST_06', food_item: 'Stuffed Vine Leaves', food_category: 'Oriental', selling_price: 130, default_storage: FRIDGE },
]

const CHARITIES: Charity[] = [
  { charity_id: 'CHAR_01', name: 'Resala Food Bank', location: 'Nasr City', max_capacity_meals: 150, pickup_start: '16:30', pickup_end: '23:00', priority_score: 0.92, accepted_categories: ['Egyptian', 'Oriental', 'Grill'] },
  { charity_id: 'CHAR_02', name: 'Maadi Care', location: 'Maadi', max_capacity_meals: 100, pickup_start: '17:00', pickup_end: '22:30', priority_score: 0.88, accepted_categories: ['Grill', 'Healthy', 'Italian'] },
  { charity_id: 'CHAR_03', name: 'Orman Relief', location: 'Dokki', max_capacity_meals: 200, pickup_start: '16:00', pickup_end: '23:30', priority_score: 0.95, accepted_categories: ['Egyptian', 'Fast Food', 'Oriental'] },
  { charity_id: 'CHAR_04', name: 'New Cairo Hope', location: 'New Cairo', max_capacity_meals: 120, pickup_start: '16:30', pickup_end: '22:00', priority_score: 0.85, accepted_categories: ['Healthy', 'Italian', 'Grill'] },
]

const SHIFTS: Shift[] = ['Morning', 'Afternoon', 'Evening']
const PREP_HOURS: Record<Shift, number> = { Morning: 11, Afternoon: 15, Evening: 19 }
const SAFE_HOURS: Record<string, number> = { [HEATED]: 4, [FRIDGE]: 24, 'Room Temperature': 2 }

interface Store {
  predictions: Prediction[]
  actual: ActualSurplus[]
  donations: Donation[]
  availability: CharityAvailability[]
  logs: WorkflowLog[]
  seq: number
  seededFor: string
}

function rng(seed: number) {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}

const g = globalThis as unknown as { __frStore?: Store }

function store(): Store {
  const today = todayISO()
  if (!g.__frStore || g.__frStore.seededFor !== today) g.__frStore = seed(today)
  return g.__frStore
}

function foodOf(id: string) {
  return FOOD_ITEMS.find((f) => f.food_id === id)!
}

function deadline(date: string, shift: Shift, storage: string) {
  const h = PREP_HOURS[shift] + (SAFE_HOURS[storage] ?? 2)
  const day = h >= 24 ? shiftDays(date, Math.floor(h / 24)) : date
  return `${day}T${String(h % 24).padStart(2, '0')}:00`
}

function seed(today: string): Store {
  const s: Store = { predictions: [], actual: [], donations: [], availability: [], logs: [], seq: 1, seededFor: today }
  const r = rng(42)

  for (let back = 6; back >= 0; back--) {
    const date = shiftDays(today, -back)
    for (const f of FOOD_ITEMS) {
      for (const shift of SHIFTS) {
        const produced = 40 + Math.round(r() * 40)
        const predictedSales = produced - (3 + Math.round(r() * 12))
        if (back === 0) {
          s.predictions.push({
            id: s.seq++, restaurant_id: f.restaurant_id, food_id: f.food_id, date, shift,
            quantity_produced: produced, predicted_sales: predictedSales, expected_surplus: produced - predictedSales,
            model_name: 'LinearRegression', model_mae: 3.102,
          })
        }
        // Today only Morning + Afternoon shifts have been submitted; Evening is still pending.
        if (back === 0 && shift === 'Evening') continue
        const sold = Math.min(produced, predictedSales + Math.round((r() - 0.5) * 8))
        const actual = produced - sold
        const predicted = produced - predictedSales
        const storage = f.default_storage
        const ineligible = back === 0 && f.food_id === 'FOOD_08' && shift === 'Morning'
        s.actual.push({
          id: s.seq++, restaurant_id: f.restaurant_id, food_id: f.food_id, date, shift,
          quantity_produced: produced, quantity_sold: sold, actual_surplus: actual,
          storage_conditions: ineligible ? 'Room Temperature' : storage,
          safe_distribution_deadline: deadline(date, shift, ineligible ? 'Room Temperature' : storage),
          is_eligible: !ineligible, ineligible_reason: ineligible ? 'Exceeded max safe hours at room temperature' : null,
          predicted_surplus: predicted, prediction_error: actual - predicted, flagged: Math.abs(actual - predicted) >= 8,
        })
      }
    }
    matchDate(s, date)
    // Past days are fully resolved.
    if (back > 0) {
      for (const d of s.donations.filter((x) => x.date === date)) {
        const roll = r()
        if (roll < 0.1) Object.assign(d, { status: 'rejected', accepted_quantity: 0 })
        else if (roll < 0.25) {
          const q = Math.max(1, Math.round(d.offered_quantity * 0.6))
          Object.assign(d, { status: 'picked_up', accepted_quantity: q, picked_up_quantity: q })
        } else Object.assign(d, { status: 'picked_up', accepted_quantity: d.offered_quantity, picked_up_quantity: d.offered_quantity })
      }
    }
  }

  // Today: a realistic mix of states.
  const todays = s.donations.filter((d) => d.date === today)
  todays.forEach((d, i) => {
    if (i % 5 === 0) Object.assign(d, { status: 'picked_up', accepted_quantity: d.offered_quantity, picked_up_quantity: d.offered_quantity })
    else if (i % 5 === 1) Object.assign(d, { status: 'accepted', accepted_quantity: d.offered_quantity })
    else if (i % 7 === 3) Object.assign(d, { status: 'partially_accepted', accepted_quantity: Math.max(1, Math.floor(d.offered_quantity / 2)) })
  })

  s.availability = CHARITIES.slice(0, 3).map((c, i) => ({
    id: s.seq++, charity_id: c.charity_id, date: today, status: i === 1 ? 'unavailable' : 'available',
    available_capacity: i === 1 ? 0 : c.max_capacity_meals - 20, note: i === 1 ? 'Volunteers off tonight' : null,
  }))

  const wf: [string, WorkflowLog['status'], string][] = [
    ['WF1_prediction', 'success', '36 predictions saved, 9 items at risk'],
    ['WF2_morning_notification', 'success', 'Notified 4 charities via Telegram'],
    ['WF3_actual_surplus', 'success', 'Afternoon shift processed for 6 restaurants'],
    ['WF3_actual_surplus', 'warning', 'Beef Shawarma flagged: room-temperature storage'],
    ['WF4_matching', 'success', 'Ranked charities and created offers'],
    ['WF5_confirmation', 'failed', 'Telegram timeout for Maadi Care (retry scheduled)'],
    ['WF5_confirmation', 'success', 'Retry delivered offer to Maadi Care'],
    ['WF6_reporting', 'success', 'Yesterday report generated'],
  ]
  wf.forEach(([workflow, status, message], i) => {
    const t = new Date()
    t.setHours(8 + i, (i * 13) % 60, 0, 0)
    s.logs.push({ id: s.seq++, workflow, execution_id: `exec_${1000 + i}`, status, message, created_at: t.toISOString() })
  })
  s.logs.reverse()
  return s
}

function placed(s: Store, surplusId: number) {
  return s.donations
    .filter((d) => d.actual_surplus_id === surplusId)
    .reduce((n, d) => n + (d.status === 'offered' ? d.offered_quantity : d.status === 'rejected' ? 0 : d.accepted_quantity ?? 0), 0)
}

function committed(s: Store, date: string, charityId: string) {
  return s.donations
    .filter((d) => d.date === date && d.charity_id === charityId && d.status !== 'rejected')
    .reduce((n, d) => n + (d.status === 'offered' ? d.offered_quantity : d.accepted_quantity ?? 0), 0)
}

function matchDate(s: Store, date: string, restaurantId?: string) {
  const created: Donation[] = []
  const unmatched: { actual_surplus_id: number; remaining: number }[] = []
  const unavailable = new Set(s.availability.filter((a) => a.date === date && a.status === 'unavailable').map((a) => a.charity_id))
  for (const a of s.actual.filter((x) => x.date === date && x.is_eligible && x.actual_surplus > 0)) {
    if (restaurantId && a.restaurant_id !== restaurantId) continue
    let remaining = a.actual_surplus - placed(s, a.id)
    if (remaining <= 0) continue
    const food = foodOf(a.food_id)
    const tried = new Set(s.donations.filter((d) => d.actual_surplus_id === a.id).map((d) => d.charity_id))
    const ranked = CHARITIES.filter((c) => c.accepted_categories.includes(food.food_category) && !unavailable.has(c.charity_id) && !tried.has(c.charity_id))
      .map((c) => ({ c, free: c.max_capacity_meals - committed(s, date, c.charity_id) }))
      .filter((x) => x.free > 0)
      .map((x) => ({ ...x, score: +(0.35 * (x.c.location === RESTAURANTS.find((r) => r.restaurant_id === a.restaurant_id)?.location ? 1 : 0.6) + 0.25 * Math.min(1, x.free / 100) + 0.25 * x.c.priority_score + 0.15 * 0.8).toFixed(3) }))
      .sort((p, q) => q.score - p.score)
    ranked.forEach((x, idx) => {
      if (remaining <= 0) return
      const qty = Math.min(remaining, x.free)
      const d: Donation = {
        id: s.seq++, actual_surplus_id: a.id, charity_id: x.c.charity_id, charity_name: x.c.name, restaurant_id: a.restaurant_id,
        food_id: a.food_id, date, offered_quantity: qty, accepted_quantity: null, picked_up_quantity: null, status: 'offered',
        match_score: x.score, match_rank: idx + 1,
        match_explanation: `${x.c.name} accepts ${food.food_category} food, has ${x.free} meals of free capacity and a pickup window (${x.c.pickup_start}-${x.c.pickup_end}) before the safe deadline.`,
        created_at: new Date().toISOString(),
      }
      s.donations.push(d)
      created.push(d)
      remaining -= qty
    })
    if (remaining > 0) unmatched.push({ actual_surplus_id: a.id, remaining })
  }
  return { created, unmatched }
}

function summarize(s: Store, from: string, to: string): ReportSummary {
  const sur = s.actual.filter((a) => a.date >= from && a.date <= to)
  const dons = s.donations.filter((d) => d.date >= from && d.date <= to)
  const total = sur.reduce((n, a) => n + a.actual_surplus, 0)
  const eligible = sur.filter((a) => a.is_eligible).reduce((n, a) => n + a.actual_surplus, 0)
  const picked = dons.reduce((n, d) => n + (d.picked_up_quantity ?? 0), 0)
  const eligRows = sur.filter((a) => a.is_eligible && a.actual_surplus > 0)
  const matched = new Set(dons.filter((d) => d.status !== 'rejected').map((d) => d.actual_surplus_id))
  const byStatus: ReportSummary['donations_by_status'] = {}
  for (const d of dons) byStatus[d.status] = (byStatus[d.status] ?? 0) + 1
  const logs = s.logs.filter((l) => l.created_at.slice(0, 10) >= from && l.created_at.slice(0, 10) <= to)
  return {
    date_from: from, date_to: to, total_actual_surplus: total, eligible_surplus: eligible, ineligible_surplus: total - eligible,
    meals_offered: dons.reduce((n, d) => n + d.offered_quantity, 0), meals_accepted: dons.reduce((n, d) => n + (d.accepted_quantity ?? 0), 0),
    meals_donated: picked, meals_wasted: total - picked,
    donation_rate: eligible ? +(picked / eligible).toFixed(3) : null,
    matching_success_rate: eligRows.length ? +(eligRows.filter((a) => matched.has(a.id)).length / eligRows.length).toFixed(3) : null,
    donations_by_status: byStatus,
    workflow_runs: { success: logs.filter((l) => l.status === 'success').length, failed: logs.filter((l) => l.status === 'failed').length },
  }
}

export class MockError extends Error {
  constructor(public status: number, message: string) {
    super(message)
  }
}

const withName = (d: Donation) => ({ ...d, charity_name: CHARITIES.find((c) => c.charity_id === d.charity_id)?.name ?? null })

export function mockGet(path: string, q: URLSearchParams): unknown {
  const s = store()
  const date = q.get('date') ?? todayISO()
  const rid = q.get('restaurant_id')
  switch (path) {
    case '/health':
      return { status: 'ok', ml_mock: true, auth: false, mode: 'frontend-mock' }
    case '/restaurants':
      return RESTAURANTS
    case '/food-items':
      return FOOD_ITEMS.filter((f) => !rid || f.restaurant_id === rid)
    case '/charities':
      return CHARITIES
    case '/charities/availability':
      return s.availability.filter((a) => a.date === date)
    case '/predictions':
      return s.predictions.filter((p) => p.date === date && (!rid || p.restaurant_id === rid))
    case '/predictions/surplus-summary': {
      const agg = new Map<string, SurplusSummary>()
      for (const p of s.predictions.filter((x) => x.date === date)) {
        const r = RESTAURANTS.find((x) => x.restaurant_id === p.restaurant_id)!
        const a = agg.get(r.restaurant_id) ?? { restaurant_id: r.restaurant_id, name: r.name, total_expected_surplus: 0, items: [] }
        a.total_expected_surplus += p.expected_surplus
        a.items.push({ food_id: p.food_id, food_item: foodOf(p.food_id).food_item, shift: p.shift, expected_surplus: p.expected_surplus, at_risk: p.expected_surplus >= 5 })
        agg.set(r.restaurant_id, a)
      }
      return [...agg.values()].sort((a, b) => b.total_expected_surplus - a.total_expected_surplus)
    }
    case '/sales/actual':
      return s.actual.filter((a) => a.date === date && (!rid || a.restaurant_id === rid) && (q.get('eligible_only') !== 'true' || a.is_eligible))
    case '/donations':
      return s.donations
        .filter((d) => (!q.get('date') || d.date === date) && (!rid || d.restaurant_id === rid) && (!q.get('charity_id') || d.charity_id === q.get('charity_id')) && (!q.get('status') || d.status === q.get('status')))
        .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id)
        .map(withName)
    case '/reports/summary':
      return summarize(s, q.get('date_from') ?? date, q.get('date_to') ?? date)
    case '/reports/daily': {
      const from = q.get('date_from') ?? shiftDays(date, -6)
      const to = q.get('date_to') ?? date
      const out: ReportSummary[] = []
      for (let d = from; d <= to; d = shiftDays(d, 1)) out.push(summarize(s, d, d))
      return out
    }
    case '/reports/prediction-accuracy': {
      const rows = s.actual.filter((a) => a.date >= (q.get('date_from') ?? date) && a.date <= (q.get('date_to') ?? date) && a.predicted_surplus !== null)
      const errs = rows.map((r) => Math.abs(r.prediction_error ?? 0))
      const acc: PredictionAccuracy = {
        compared_items: rows.length, mae_surplus: errs.length ? +(errs.reduce((a, b) => a + b, 0) / errs.length).toFixed(3) : null,
        flagged_items: rows.filter((r) => r.flagged).length, predicted_total: rows.reduce((n, r) => n + (r.predicted_surplus ?? 0), 0),
        actual_total: rows.reduce((n, r) => n + r.actual_surplus, 0),
      }
      return acc
    }
    case '/logs':
      return s.logs.slice(0, Number(q.get('limit') ?? 100))
    case '/assistant/context':
      return assistantContext(date)
  }
  throw new MockError(404, `mock: no handler for GET ${path}`)
}

export function mockPost(path: string, body: Record<string, unknown>): unknown {
  const s = store()
  if (path === '/sales/actual') {
    const sub = body as unknown as ActualSubmission
    const out: ActualSurplus[] = []
    for (const it of sub.items) {
      const food = foodOf(it.food_id)
      if (!food || food.restaurant_id !== sub.restaurant_id) throw new MockError(422, `${it.food_id} does not belong to ${sub.restaurant_id}`)
      if (it.quantity_sold > it.quantity_produced) throw new MockError(422, 'quantity_sold cannot exceed quantity_produced')
      const storage = it.storage_conditions ?? food.default_storage
      const pred = s.predictions.find((p) => p.date === sub.date && p.food_id === it.food_id && p.shift === sub.shift)
      const actual = it.quantity_produced - it.quantity_sold
      const eligible = (SAFE_HOURS[storage] ?? 0) >= 3
      const existing = s.actual.find((a) => a.date === sub.date && a.food_id === it.food_id && a.shift === sub.shift)
      const vals = {
        quantity_produced: it.quantity_produced, quantity_sold: it.quantity_sold, actual_surplus: actual, storage_conditions: storage,
        safe_distribution_deadline: deadline(sub.date, sub.shift, storage), is_eligible: eligible,
        ineligible_reason: eligible ? null : 'Storage does not meet verified safety rules',
        predicted_surplus: pred?.expected_surplus ?? null, prediction_error: pred ? actual - pred.expected_surplus : null,
        flagged: pred ? Math.abs(actual - pred.expected_surplus) >= 8 : false,
      }
      if (existing) {
        if (s.donations.some((d) => d.actual_surplus_id === existing.id) && existing.actual_surplus !== actual)
          throw new MockError(409, `${it.food_id}: donations already exist for this shift; cannot change its surplus`)
        Object.assign(existing, vals)
        out.push(existing)
      } else {
        const row: ActualSurplus = { id: s.seq++, restaurant_id: sub.restaurant_id, food_id: it.food_id, date: sub.date, shift: sub.shift, ...vals }
        s.actual.push(row)
        out.push(row)
      }
    }
    // Emulates n8n WF3 -> WF4 chaining so offers appear immediately in the demo.
    matchDate(s, sub.date, sub.restaurant_id)
    s.logs.unshift({ id: s.seq++, workflow: 'WF3_actual_surplus', execution_id: `exec_${s.seq}`, status: 'success', message: `${sub.shift} shift submitted for ${sub.restaurant_id}`, created_at: new Date().toISOString() })
    return {
      count: out.length, total_actual_surplus: out.reduce((n, x) => n + x.actual_surplus, 0),
      total_eligible_surplus: out.filter((x) => x.is_eligible).reduce((n, x) => n + x.actual_surplus, 0), items: out,
    }
  }
  if (path === '/matching/run') {
    const date = String(body.date ?? todayISO())
    const { created, unmatched } = matchDate(s, date, body.restaurant_id as string | undefined)
    s.logs.unshift({ id: s.seq++, workflow: 'WF4_matching', execution_id: `exec_${s.seq}`, status: 'success', message: `${created.length} offers created`, created_at: new Date().toISOString() })
    return { date, offers_created: created.length, offers: created.map(withName), unmatched, needs_human_review: unmatched.length > 0 }
  }
  let m = path.match(/^\/donations\/(\d+)\/respond$/)
  if (m) {
    const d = s.donations.find((x) => x.id === Number(m![1]))
    if (!d) throw new MockError(404, 'donation not found')
    const b = body as unknown as RespondBody
    let qty: number, status: Donation['status']
    if (b.response === 'accept') [qty, status] = [d.offered_quantity, 'accepted']
    else if (b.response === 'reject') [qty, status] = [0, 'rejected']
    else {
      if (!b.accepted_quantity || b.accepted_quantity <= 0 || b.accepted_quantity >= d.offered_quantity)
        throw new MockError(422, 'partial needs 0 < accepted_quantity < offered_quantity')
      ;[qty, status] = [b.accepted_quantity, 'partially_accepted']
    }
    if (d.status !== 'offered') {
      if (d.status === status && d.accepted_quantity === qty) return { ...withName(d), idempotent: true }
      throw new MockError(409, `donation already '${d.status}'`)
    }
    Object.assign(d, { status, accepted_quantity: qty })
    const a = s.actual.find((x) => x.id === d.actual_surplus_id)!
    return { ...withName(d), remaining_to_reoffer: a.actual_surplus - placed(s, a.id) }
  }
  m = path.match(/^\/donations\/(\d+)\/reoffer$/)
  if (m) {
    const d = s.donations.find((x) => x.id === Number(m![1]))
    if (!d) throw new MockError(404, 'donation not found')
    const { created, unmatched } = matchDate(s, d.date, d.restaurant_id)
    const left = unmatched.find((u) => u.actual_surplus_id === d.actual_surplus_id)?.remaining ?? 0
    return { actual_surplus_id: d.actual_surplus_id, new_offers: created.filter((x) => x.actual_surplus_id === d.actual_surplus_id).map(withName), still_unplaced: left, needs_human_review: left > 0 }
  }
  m = path.match(/^\/donations\/(\d+)\/pickup$/)
  if (m) {
    const d = s.donations.find((x) => x.id === Number(m![1]))
    if (!d) throw new MockError(404, 'donation not found')
    if (d.status === 'picked_up') return { ...withName(d), idempotent: true }
    if (d.status !== 'accepted' && d.status !== 'partially_accepted') throw new MockError(409, `cannot pick up a '${d.status}' donation`)
    const qty = Number(body.picked_up_quantity ?? d.accepted_quantity)
    if (qty > (d.accepted_quantity ?? 0)) throw new MockError(422, 'picked_up_quantity exceeds accepted_quantity')
    Object.assign(d, { status: 'picked_up', picked_up_quantity: qty })
    return withName(d)
  }
  m = path.match(/^\/charities\/(CHAR_\d+)\/availability$/)
  if (m) {
    const date = String(body.date ?? todayISO())
    const existing = s.availability.find((a) => a.charity_id === m![1] && a.date === date)
    const vals = { status: body.status as CharityAvailability['status'], available_capacity: (body.available_capacity as number) ?? null, note: (body.note as string) ?? null }
    if (existing) Object.assign(existing, vals)
    else s.availability.push({ id: s.seq++, charity_id: m[1], date, ...vals })
    return s.availability.find((a) => a.charity_id === m![1] && a.date === date)
  }
  throw new MockError(404, `mock: no handler for POST ${path}`)
}

export function assistantContext(date: string) {
  const s = store()
  const rest = (id: string) => RESTAURANTS.find((r) => r.restaurant_id === id)!.name
  const avail = new Map(s.availability.filter((a) => a.date === date).map((a) => [a.charity_id, a.status]))
  return {
    date,
    expected_surplus_by_restaurant: (mockGet('/predictions/surplus-summary', new URLSearchParams({ date })) as SurplusSummary[]).map((a) => ({ restaurant: a.name, total_expected_surplus: a.total_expected_surplus })),
    actual_surplus: s.actual.filter((a) => a.date === date).map((a) => ({ restaurant: rest(a.restaurant_id), food: foodOf(a.food_id).food_item, shift: a.shift, actual_surplus: a.actual_surplus, eligible: a.is_eligible, reason: a.ineligible_reason })),
    charities: CHARITIES.map((c) => ({ name: c.name, max_capacity: c.max_capacity_meals, committed_today: committed(s, date, c.charity_id), morning_answer: avail.get(c.charity_id) ?? null })),
    donations: s.donations.filter((d) => d.date === date).map((d) => ({ id: d.id, restaurant: rest(d.restaurant_id), food: foodOf(d.food_id).food_item, charity: withName(d).charity_name, offered: d.offered_quantity, accepted: d.accepted_quantity, picked_up: d.picked_up_quantity, status: d.status, why_selected: d.match_explanation })),
    last_7_days: summarize(s, shiftDays(date, -6), date),
  }
}
