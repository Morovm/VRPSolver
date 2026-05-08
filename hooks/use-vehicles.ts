import useSWR from 'swr'
import { vehiclesApi, Vehicle } from '@/lib/api-client'

export function useVehicles(isActive?: boolean) {
  const { data, error, isLoading, mutate } = useSWR<Vehicle[]>(
    ['vehicles', isActive],
    async () => {
      const response = await vehiclesApi.listVehicles(isActive)
      return response
    },
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: true,
    }
  )

  return {
    vehicles: data ?? [],
    isLoading,
    error: error?.message || null,
    mutate,
  }
}
