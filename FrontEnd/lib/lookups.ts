'use client'

import { useMemo } from 'react'
import { useCharities, useFoodItems, useRestaurants } from './api'

export function useLookups() {
  const { data: restaurants } = useRestaurants()
  const { data: foods } = useFoodItems()
  const { data: charities } = useCharities()
  return useMemo(
    () => ({
      restaurants: restaurants ?? [],
      foods: foods ?? [],
      charities: charities ?? [],
      restaurantName: (id: string) => restaurants?.find((r) => r.restaurant_id === id)?.name ?? id,
      foodName: (id: string) => foods?.find((f) => f.food_id === id)?.food_item ?? id,
      food: (id: string) => foods?.find((f) => f.food_id === id),
      charityName: (id: string) => charities?.find((c) => c.charity_id === id)?.name ?? id,
    }),
    [restaurants, foods, charities],
  )
}
