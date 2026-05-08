'use client'

import { useEffect, useState } from 'react'
import { Card } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Button } from '@/components/ui/button'
import { Loader2 } from 'lucide-react'

interface Order {
  id: string
  customer_name: string
  delivery_address: string
  package_weight: number
  package_volume: number
  delivery_time_window_start: string
  delivery_time_window_end: string
}

interface OrdersSelectorProps {
  onSelectionChange: (orders: string[]) => void
  onOptimize: (orders: string[]) => void
}

export function OrdersSelector({ onSelectionChange, onOptimize }: OrdersSelectorProps) {
  const [orders, setOrders] = useState<Order[]>([])
  const [selectedOrders, setSelectedOrders] = useState<string[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    const fetchOrders = async () => {
      try {
        const response = await fetch('/api/orders')
        const data = await response.json()
        // Filter only pending orders
        const pendingOrders = data.filter((o: any) => o.status === 'pending')
        setOrders(pendingOrders)
      } catch (error) {
        console.error('Error fetching orders:', error)
      } finally {
        setIsLoading(false)
      }
    }

    fetchOrders()
  }, [])

  const handleSelectOrder = (orderId: string) => {
    const newSelected = selectedOrders.includes(orderId)
      ? selectedOrders.filter((id) => id !== orderId)
      : [...selectedOrders, orderId]
    setSelectedOrders(newSelected)
    onSelectionChange?.(newSelected)
  }

  const handleSelectAll = () => {
    const newSelected =
      selectedOrders.length === orders.length
        ? []
        : orders.map((order) => order.id)
    setSelectedOrders(newSelected)
    onSelectionChange?.(newSelected)
  }

  const totalWeight = orders
    .filter((o) => selectedOrders.includes(o.id))
    .reduce((sum, o) => sum + o.package_weight, 0)

  const totalVolume = orders
    .filter((o) => selectedOrders.includes(o.id))
    .reduce((sum, o) => sum + o.package_volume, 0)

  if (isLoading) {
    return (
      <Card className="p-6">
        <div className="flex items-center justify-center py-4">
          <Loader2 className="h-5 w-5 animate-spin text-primary" />
        </div>
      </Card>
    )
  }

  if (orders.length === 0) {
    return (
      <Card className="p-6">
        <p className="text-sm text-muted-foreground text-center py-4">
          هیچ سفارشی در انتظار تخصیص نیست
        </p>
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      <Card className="p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-foreground">
            سفارش‌های در انتظار تخصیص
          </h2>
          <Button
            variant="outline"
            size="sm"
            onClick={handleSelectAll}
          >
            {selectedOrders.length === orders.length
              ? 'لغو انتخاب همه'
              : 'انتخاب همه'}
          </Button>
        </div>

        <div className="space-y-2">
          {orders.map((order) => (
            <div
              key={order.id}
              className="flex items-start gap-3 p-3 rounded-lg border border-border hover:bg-muted cursor-pointer transition-colors"
              onClick={() => handleSelectOrder(order.id)}
            >
              <Checkbox
                checked={selectedOrders.includes(order.id)}
                onChange={() => handleSelectOrder(order.id)}
                className="mt-1"
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-baseline gap-2">
                  <p className="font-medium text-foreground text-sm">
                    {order.customer_name}
                  </p>
                  <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded">
                    {order.id.slice(0, 8)}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground truncate">
                  {order.delivery_address}
                </p>
                <div className="flex items-center gap-4 mt-1 text-xs text-muted-foreground">
                  <span>{order.package_weight} کیلو</span>
                  <span>{order.package_volume} متر</span>
                </div>
              </div>
            </div>
          ))}
        </div>

        {selectedOrders.length > 0 && (
          <div className="mt-4 p-4 bg-muted rounded-lg">
            <div className="grid grid-cols-2 gap-4 mb-4">
              <div>
                <p className="text-xs text-muted-foreground mb-1">
                  کل وزن انتخاب شده
                </p>
                <p className="font-semibold text-foreground">
                  {totalWeight.toFixed(2)} کیلو
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-1">
                  کل حجم انتخاب شده
                </p>
                <p className="font-semibold text-foreground">
                  {totalVolume.toFixed(2)} متر
                </p>
              </div>
            </div>
            <Button
              onClick={() => onOptimize?.(selectedOrders)}
              className="w-full bg-primary hover:bg-primary/90"
            >
              اجرای بهینه‌سازی ({selectedOrders.length})
            </Button>
          </div>
        )}
      </Card>
    </div>
  )
}
