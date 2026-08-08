import useSWR from 'swr'
import { ordersApi, Order } from '@/lib/api-client'

export function useOrders(status?: string) {
  const { data, error, isLoading, mutate } = useSWR<Order[]>(
    ['orders', status],
    async () => ordersApi.listOrders(status),
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: true,
    }
  )

  return {
    orders: data ?? [],
    isLoading,
    error,
    mutate,
  }
}
