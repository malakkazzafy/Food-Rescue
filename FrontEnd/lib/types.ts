// Field names mirror the FastAPI backend (backend/models/tables.py + schemas.py) exactly.

export type Shift = 'Morning' | 'Afternoon' | 'Evening'

export type DonationStatus = 'offered' | 'accepted' | 'partially_accepted' | 'rejected' | 'picked_up'

export interface Restaurant {
  restaurant_id: string
  name: string
  location: string
  food_category: string
  daily_production_target: number
}

export interface FoodItem {
  food_id: string
  restaurant_id: string
  food_item: string
  food_category: string
  selling_price: number
  default_storage: string
}

export interface Charity {
  charity_id: string
  name: string
  location: string
  max_capacity_meals: number
  pickup_start: string
  pickup_end: string
  priority_score: number
  accepted_categories: string[]
}

export interface Prediction {
  id: number
  restaurant_id: string
  food_id: string
  date: string
  shift: Shift
  quantity_produced: number
  predicted_sales: number
  expected_surplus: number
  model_name: string | null
  model_mae: number | null
}

export interface SurplusSummary {
  restaurant_id: string
  name: string
  total_expected_surplus: number
  items: { food_id: string; food_item: string; shift: Shift; expected_surplus: number; at_risk: boolean }[]
}

export interface ActualSurplus {
  id: number
  restaurant_id: string
  food_id: string
  date: string
  shift: Shift
  quantity_produced: number
  quantity_sold: number
  actual_surplus: number
  storage_conditions: string
  safe_distribution_deadline: string | null
  is_eligible: boolean
  ineligible_reason: string | null
  predicted_surplus: number | null
  prediction_error: number | null
  flagged: boolean
}

export interface Donation {
  id: number
  actual_surplus_id: number
  charity_id: string
  charity_name: string | null
  restaurant_id: string
  food_id: string
  date: string
  offered_quantity: number
  accepted_quantity: number | null
  picked_up_quantity: number | null
  status: DonationStatus
  match_score: number | null
  match_rank: number | null
  match_explanation: string | null
  created_at: string
}

export interface CharityAvailability {
  id: number
  charity_id: string
  date: string
  status: 'available' | 'unavailable'
  available_capacity: number | null
  note: string | null
}

export interface ReportSummary {
  date_from: string
  date_to: string
  total_actual_surplus: number
  eligible_surplus: number
  ineligible_surplus: number
  meals_offered: number
  meals_accepted: number
  meals_donated: number
  meals_wasted: number
  donation_rate: number | null
  matching_success_rate: number | null
  donations_by_status: Partial<Record<DonationStatus, number>>
  workflow_runs: { success: number; failed: number }
}

export interface PredictionAccuracy {
  compared_items: number
  mae_surplus: number | null
  flagged_items: number
  predicted_total: number
  actual_total: number
}

export interface WorkflowLog {
  id: number
  workflow: string
  execution_id: string | null
  status: 'success' | 'failed' | 'warning'
  message: string | null
  created_at: string
}

export interface ActualSubmission {
  restaurant_id: string
  date: string
  shift: Shift
  items: { food_id: string; quantity_produced: number; quantity_sold: number; storage_conditions?: string }[]
}

export interface RespondBody {
  response: 'accept' | 'reject' | 'partial'
  accepted_quantity?: number
  note?: string
}
