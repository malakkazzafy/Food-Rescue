'use client'

import useSWR, { mutate } from 'swr'
import { todayISO, shiftDays } from './date'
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
  SurplusSummary,
  WorkflowLog,
} from './types'

const BASE = '/api/fr'

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message)
  }
}

async function handle<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    const detail = data?.detail
    throw new ApiError(res.status, typeof detail === 'string' ? detail : `Request failed (${res.status})`)
  }
  return data as T
}

export const fetcher = <T,>(path: string) => fetch(`${BASE}${path}`).then((r) => handle<T>(r))

export async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${BASE}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  const out = await handle<T>(res)
  // Any write can change donations, surplus and reports: revalidate everything we cache.
  await mutate(() => true)
  return out
}

const q = (params: Record<string, string | undefined>) => {
  const s = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) if (v) s.set(k, v)
  const str = s.toString()
  return str ? `?${str}` : ''
}

export const useRestaurants = () => useSWR<Restaurant[]>('/restaurants', fetcher)
export const useCharities = () => useSWR<Charity[]>('/charities', fetcher)
export const useFoodItems = (restaurantId?: string) => useSWR<FoodItem[]>(`/food-items${q({ restaurant_id: restaurantId })}`, fetcher)
export const usePredictions = (restaurantId?: string, date = todayISO()) =>
  useSWR<Prediction[]>(`/predictions${q({ date, restaurant_id: restaurantId })}`, fetcher)
export const useSurplusSummary = (date = todayISO()) => useSWR<SurplusSummary[]>(`/predictions/surplus-summary${q({ date })}`, fetcher)
export const useActual = (restaurantId?: string, date = todayISO()) =>
  useSWR<ActualSurplus[]>(`/sales/actual${q({ date, restaurant_id: restaurantId })}`, fetcher)
export const useDonations = (filters: { date?: string; restaurant_id?: string; charity_id?: string; status?: string } = {}) =>
  useSWR<Donation[]>(`/donations${q(filters)}`, fetcher)
export const useAvailability = (date = todayISO()) => useSWR<CharityAvailability[]>(`/charities/availability${q({ date })}`, fetcher)
export const useSummary = (days = 7, to = todayISO()) =>
  useSWR<ReportSummary>(`/reports/summary${q({ date_from: shiftDays(to, -(days - 1)), date_to: to })}`, fetcher)
export const useDaily = (days = 7, to = todayISO()) =>
  useSWR<ReportSummary[]>(`/reports/daily${q({ date_from: shiftDays(to, -(days - 1)), date_to: to })}`, fetcher)
export const useAccuracy = (days = 7, to = todayISO()) =>
  useSWR<PredictionAccuracy>(`/reports/prediction-accuracy${q({ date_from: shiftDays(to, -(days - 1)), date_to: to })}`, fetcher)
export const useLogs = (limit = 20) => useSWR<WorkflowLog[]>(`/logs${q({ limit: String(limit) })}`, fetcher)
export const useHealth = () => useSWR<{ status: string; mode?: string }>('/health', fetcher)

export const submitActual = (body: ActualSubmission) =>
  post<{ count: number; total_actual_surplus: number; total_eligible_surplus: number; items: ActualSurplus[] }>('/sales/actual', body)
export const respondToDonation = (id: number, body: RespondBody) => post<Donation & { remaining_to_reoffer?: number }>(`/donations/${id}/respond`, body)
export const confirmPickup = (id: number, picked_up_by?: string) => post<Donation>(`/donations/${id}/pickup`, { picked_up_by })
export const reofferDonation = (id: number) => post<unknown>(`/donations/${id}/reoffer`, {})
export const setAvailability = (charityId: string, body: { date: string; status: 'available' | 'unavailable'; available_capacity?: number; note?: string }) =>
  post<CharityAvailability>(`/charities/${charityId}/availability`, body)
export const runMatching = (date = todayISO()) => post<{ offers_created: number; needs_human_review?: boolean }>('/matching/run', { date })
