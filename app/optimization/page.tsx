'use client'

import { useState, useEffect } from 'react'
import { ModernLayout } from '@/components/layout/modern-layout'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Loader2, Copy, Share2, MapPin } from 'lucide-react'
import { JalaliDatePicker } from '@/components/ui/jalali-date-picker'
import { RouteMap, routeColor } from '@/components/map/route-map'
import { optimizationApi, ordersApi, vehiclesApi, OptimizeResult } from '@/lib/api-client'
import { getTomorrowGregorian } from '@/lib/date-utils'
import { generateGoogleMapsDirections, copyToClipboard } from '@/lib/geolink-utils'

export default function OptimizationPage() {
  const [selectedDate, setSelectedDate] = useState<string>(getTomorrowGregorian())
  const [isLoading, setIsLoading] = useState(false)
  const [isOptimizing, setIsOptimizing] = useState(false)
  const [pendingOrders, setPendingOrders] = useState<any[]>([])
  const [optimizationResult, setOptimizationResult] = useState<OptimizeResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  // Optimize returns vehicle_id only; names make the map legend and the route
  // cards readable. A failure here must not block optimizing.
  const [vehicleNames, setVehicleNames] = useState<Record<string, string>>({})

  useEffect(() => {
    vehiclesApi
      .listVehicles()
      .then((vehicles: any[]) =>
        setVehicleNames(
          Object.fromEntries(vehicles.map((v) => [v.id, v.name])),
        ),
      )
      .catch(() => setVehicleNames({}))
  }, [])

  const fetchPendingOrders = async (date: string) => {
    try {
      setIsLoading(true)
      setError(null)
      const response = await ordersApi.listOrders('pending')
      // Filter by date
      const ordersForDate = response.filter((ord: any) => ord.delivery_date === date)
      setPendingOrders(ordersForDate)
      setOptimizationResult(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در دریافت سفارش‌ها')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    fetchPendingOrders(selectedDate)
  }, [selectedDate])

  const handleOptimize = async () => {
    if (pendingOrders.length === 0) {
      alert('هیچ سفارش در انتظاری برای این تاریخ وجود ندارد')
      return
    }

    try {
      setIsOptimizing(true)
      setError(null)
      const result = await optimizationApi.optimize(selectedDate)
      setOptimizationResult(result)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در بهینه‌سازی')
    } finally {
      setIsOptimizing(false)
    }
  }

  const handleCopyGeolink = async (routeIndex: number) => {
    if (!optimizationResult) return
    const route = optimizationResult.routes[routeIndex]
    const points = route.orders.map(order => ({
      latitude: order.delivery_latitude,
      longitude: order.delivery_longitude,
      name: order.customer_name,
    }))
    // Google Maps, not Neshan: Neshan has no multi-stop URL scheme. Built
    // client-side — no API key and no billed call.
    const geolink = generateGoogleMapsDirections(points)
    const success = await copyToClipboard(geolink)
    if (success) {
      alert('لینک کپی شد!')
    }
  }

  return (
    <ModernLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-foreground mb-2">
            بهینه‌سازی مسیرها
          </h1>
          <p className="text-muted-foreground">
            استفاده از الگوریتم‌های بهینه‌سازی برای تعیین بهترین مسیرهای تحویل
          </p>
        </div>

        {error && (
          <Card className="p-4 bg-destructive/10 border-destructive">
            <p className="text-sm text-destructive">{error}</p>
          </Card>
        )}

        {/* Date and Control Section */}
        <Card className="p-6">
          <div className="space-y-4">
            <div>
              <Label htmlFor="delivery-date" className="text-sm font-medium">
                انتخاب تاریخ تحویل
              </Label>
              <div className="mt-2 max-w-xs">
                <JalaliDatePicker
                  id="delivery-date"
                  value={selectedDate}
                  onChange={setSelectedDate}
                  min={getTomorrowGregorian()}
                />
              </div>
            </div>

            <Button
              onClick={handleOptimize}
              disabled={isOptimizing || pendingOrders.length === 0}
              className="w-full bg-primary hover:bg-primary/90"
            >
              {isOptimizing ? (
                <>
                  <Loader2 className="h-4 w-4 ml-2 animate-spin" />
                  درحال بهینه‌سازی...
                </>
              ) : (
                'شروع بهینه‌سازی'
              )}
            </Button>
          </div>
        </Card>

        {/* Pending Orders Section */}
        <Card className="p-6">
          <h2 className="text-lg font-semibold text-foreground mb-4">
            سفارش‌های در انتظار ({pendingOrders.length})
          </h2>
          
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : pendingOrders.length === 0 ? (
            <p className="text-muted-foreground text-center py-4">
              هیچ سفارش در انتظاری برای این تاریخ وجود ندارد
            </p>
          ) : (
            <div className="space-y-2 max-h-[300px] overflow-y-auto">
              {pendingOrders.map((order) => (
                <div key={order.id} className="flex items-start gap-3 p-3 rounded-lg bg-muted/50">
                  <MapPin className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground">{order.customer_name}</p>
                    <p className="text-xs text-muted-foreground truncate">{order.delivery_address}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Optimization Results Section */}
        {optimizationResult && (
          <Card className="p-6">
            <h2 className="text-lg font-semibold text-foreground mb-4">
              نتایج بهینه‌سازی
            </h2>

            {optimizationResult.warnings && optimizationResult.warnings.length > 0 && (
              <div className="mb-4 p-3 rounded-lg bg-warning/10 border border-warning/30 space-y-1">
                {optimizationResult.warnings.map((w, i) => (
                  <p key={i} className="text-sm text-warning-foreground">{w}</p>
                ))}
              </div>
            )}

            {optimizationResult.unassigned_order_ids && optimizationResult.unassigned_order_ids.length > 0 && (
              <div className="mb-4 p-3 rounded-lg bg-destructive/10 border border-destructive/30">
                <p className="text-sm text-destructive">
                  {optimizationResult.unassigned_order_ids.length} سفارش تخصیص داده نشد (محدودیت ظرفیت، بازه زمانی یا طرح ترافیک)
                </p>
              </div>
            )}


            <div className="mb-6 -mx-6">
              <RouteMap
                routes={optimizationResult.routes.map((route, idx) => ({
                  id: `${route.vehicle_id}-${idx}`,
                  vehicleName:
                    vehicleNames[route.vehicle_id] ?? `مسیر ${idx + 1}`,
                  stops: route.orders.map((order, orderIdx) => ({
                    latitude: order.delivery_latitude,
                    longitude: order.delivery_longitude,
                    label: order.customer_name,
                    sequence: orderIdx + 1,
                  })),
                }))}
                unassigned={(optimizationResult.unassigned_order_ids ?? [])
                  .map((id) => pendingOrders.find((o: any) => o.id === id))
                  .filter(Boolean)
                  .map((order: any) => ({
                    id: order.id,
                    latitude: order.delivery_latitude,
                    longitude: order.delivery_longitude,
                    label: order.customer_name,
                  }))}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
              <div className="p-4 rounded-lg bg-primary/10">
                <p className="text-sm text-muted-foreground">کل مسافت</p>
                <p className="text-2xl font-bold text-primary">{optimizationResult.total_distance_km.toFixed(1)} کیلومتر</p>
              </div>
              <div className="p-4 rounded-lg bg-accent/10">
                <p className="text-sm text-muted-foreground">تعداد مسیرها</p>
                <p className="text-2xl font-bold text-accent">{optimizationResult.routes.length}</p>
              </div>
              <div className="p-4 rounded-lg bg-success/10">
                <p className="text-sm text-muted-foreground">کل هزینه تخمینی</p>
                <p className="text-2xl font-bold text-success">{optimizationResult.total_estimated_cost.toFixed(0)} تومان</p>
              </div>
            </div>

            {/* Routes */}
            <div className="space-y-4">
              {optimizationResult.routes.map((route, idx) => (
                <div key={idx} className="p-4 border border-border rounded-lg">
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <h3 className="font-semibold text-foreground flex items-center gap-2">
                        <span
                          className="inline-block h-3 w-3 rounded-full"
                          style={{ background: routeColor(idx) }}
                        />
                        مسیر {idx + 1}
                      </h3>
                      <p className="text-sm text-muted-foreground">
                        وسیله: {vehicleNames[route.vehicle_id] ?? route.vehicle_id}
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-2"
                      onClick={() => handleCopyGeolink(idx)}
                    >
                      <Copy className="h-4 w-4" />
                      کپی لینک مسیر
                    </Button>
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-3 text-sm">
                    <div>
                      <p className="text-muted-foreground">مسافت</p>
                      <p className="font-semibold text-foreground">{route.total_distance_km.toFixed(1)} کیلومتر</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">وزن</p>
                      <p className="font-semibold text-foreground">{route.total_weight_kg.toFixed(1)} کیلوگرم</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">حجم</p>
                      <p className="font-semibold text-foreground">{route.total_volume_m3.toFixed(2)} متر مکعب</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">هزینه</p>
                      <p className="font-semibold text-foreground">{route.estimated_cost.toFixed(0)} تومان</p>
                    </div>
                  </div>

                  {/* Orders in route */}
                  <div className="bg-muted/50 rounded-lg p-3">
                    <p className="text-sm font-medium text-foreground mb-2">سفارش‌های در این مسیر ({route.orders.length}):</p>
                    <div className="space-y-1">
                      {route.orders.map((order, orderIdx) => (
                        <p key={orderIdx} className="text-xs text-muted-foreground">
                          {orderIdx + 1}. {order.customer_name} - {order.delivery_address}
                        </p>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        )}
      </div>
    </ModernLayout>
  )
}
