'use client'

import { useState, useEffect, useCallback } from 'react'
import { ModernLayout } from '@/components/layout/modern-layout'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Loader2, Copy, MapPin, Truck, ChevronDown, ChevronUp, ExternalLink, BadgeCheck } from 'lucide-react'
import { JalaliDatePicker } from '@/components/ui/jalali-date-picker'
import { RouteMap } from '@/components/map/route-map'
import { routesApi, RoutesForDate, RouteDetail } from '@/lib/api-client'
import { getTomorrowGregorian } from '@/lib/date-utils'
import { generateGoogleMapsDirections, copyToClipboard } from '@/lib/geolink-utils'

function routePoints(route: RouteDetail) {
  return route.stops.map((stop) => ({
    latitude: stop.order.delivery_latitude,
    longitude: stop.order.delivery_longitude,
    name: stop.order.customer_name,
  }))
}

function formatTime(t: string) {
  return t?.slice(0, 5) ?? t
}

export default function RoutesPage() {
  const [selectedDate, setSelectedDate] = useState<string>(getTomorrowGregorian())
  const [data, setData] = useState<RoutesForDate | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [expandedRouteId, setExpandedRouteId] = useState<string | null>(null)

  const fetchRoutes = useCallback(async (date: string) => {
    try {
      setIsLoading(true)
      setError(null)
      const result = await routesApi.listByDate(date)
      setData(result)
      setExpandedRouteId(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در دریافت مسیرها')
      setData(null)
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchRoutes(selectedDate)
  }, [selectedDate, fetchRoutes])

  // Google Maps, not Neshan: Neshan has no multi-stop URL scheme, so a route
  // link with more than one stop cannot be expressed there. This builds the
  // URL client-side — no API key and no billed call.
  const handleCopyLink = async (route: RouteDetail) => {
    const link = generateGoogleMapsDirections(routePoints(route))
    if (await copyToClipboard(link)) {
      alert('لینک مسیر کپی شد!')
    }
  }

  const handleOpenMap = (route: RouteDetail) => {
    window.open(generateGoogleMapsDirections(routePoints(route)), '_blank')
  }

  return (
    <ModernLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-foreground mb-2">مسیرهای ذخیره‌شده</h1>
          <p className="text-muted-foreground">
            مشاهده مسیرهای بهینه‌سازی‌شده هر روز و ارسال لینک مسیر به راننده
          </p>
        </div>

        <Card className="p-6">
          <Label htmlFor="routes-date" className="text-sm font-medium">
            تاریخ تحویل
          </Label>
          {/* No `min` here: this is a viewing filter, and past delivery dates
              must stay reachable so already-optimized days can be reviewed. */}
          <div className="mt-2 max-w-xs">
            <JalaliDatePicker
              id="routes-date"
              value={selectedDate}
              onChange={setSelectedDate}
            />
          </div>
        </Card>

        {error && (
          <Card className="p-4 bg-destructive/10 border-destructive">
            <p className="text-sm text-destructive">{error}</p>
          </Card>
        )}

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : !data || !data.optimization_run_id ? (
          <Card className="p-8 text-center">
            <p className="text-muted-foreground">
              برای این تاریخ هنوز بهینه‌سازی انجام نشده است.
            </p>
          </Card>
        ) : (
          <>
            {/* Summary */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 rounded-lg bg-primary/10">
                <p className="text-sm text-muted-foreground">تعداد مسیرها</p>
                <p className="text-2xl font-bold text-primary">{data.routes.length}</p>
              </div>
              <div className="p-4 rounded-lg bg-accent/10">
                <p className="text-sm text-muted-foreground">کل مسافت</p>
                <p className="text-2xl font-bold text-accent">
                  {data.total_distance_km.toFixed(1)} کیلومتر
                </p>
              </div>
              <div className="p-4 rounded-lg bg-success/10">
                <p className="text-sm text-muted-foreground">کل هزینه تخمینی</p>
                <p className="text-2xl font-bold text-success">
                  {data.total_estimated_cost.toFixed(0)} تومان
                </p>
              </div>
            </div>

            {/* Results map */}
            <RouteMap
              routes={data.routes.map((route) => ({
                id: route.id,
                vehicleName: route.vehicle.name,
                stops: route.stops.map((stop) => ({
                  latitude: stop.order.delivery_latitude,
                  longitude: stop.order.delivery_longitude,
                  label: stop.order.customer_name,
                  sequence: stop.sequence_number,
                })),
              }))}
              unassigned={data.unassigned_orders.map((order) => ({
                id: order.id,
                latitude: order.delivery_latitude,
                longitude: order.delivery_longitude,
                label: order.customer_name,
              }))}
            />

            {/* Unassigned orders */}
            {data.unassigned_orders.length > 0 && (
              <Card className="p-4 bg-destructive/10 border-destructive/30">
                <p className="text-sm font-medium text-destructive mb-2">
                  {data.unassigned_orders.length} سفارش تخصیص داده نشده:
                </p>
                <div className="space-y-1">
                  {data.unassigned_orders.map((order) => (
                    <p key={order.id} className="text-xs text-muted-foreground">
                      {order.customer_name} — {order.delivery_address}
                    </p>
                  ))}
                </div>
              </Card>
            )}

            {/* Route cards */}
            <div className="space-y-4">
              {data.routes.map((route, idx) => {
                const expanded = expandedRouteId === route.id
                return (
                  <Card key={route.id} className="p-5">
                    <div className="flex items-start justify-between gap-3 flex-wrap">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                          <Truck className="h-5 w-5 text-primary" />
                        </div>
                        <div>
                          <h3 className="font-semibold text-foreground flex items-center gap-2">
                            مسیر {idx + 1} — {route.vehicle.name}
                            {route.vehicle.has_traffic_permit && (
                              <span className="inline-flex items-center gap-1 text-xs text-success bg-success/10 px-2 py-0.5 rounded-full">
                                <BadgeCheck className="h-3 w-3" />
                                مجوز طرح
                              </span>
                            )}
                          </h3>
                          <p className="text-sm text-muted-foreground">
                            {route.stops.length} توقف
                            {' · '}
                            {(route.total_distance_km ?? 0).toFixed(1)} کیلومتر
                            {' · '}
                            {(route.estimated_cost ?? 0).toFixed(0)} تومان
                          </p>
                        </div>
                      </div>

                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          className="gap-2"
                          onClick={() => handleOpenMap(route)}
                        >
                          <ExternalLink className="h-4 w-4" />
                          مسیر در Google Maps
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="gap-2"
                          onClick={() => handleCopyLink(route)}
                        >
                          <Copy className="h-4 w-4" />
                          کپی لینک مسیر
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="gap-1"
                          onClick={() => setExpandedRouteId(expanded ? null : route.id)}
                        >
                          {expanded ? (
                            <>
                              بستن <ChevronUp className="h-4 w-4" />
                            </>
                          ) : (
                            <>
                              جزئیات <ChevronDown className="h-4 w-4" />
                            </>
                          )}
                        </Button>
                      </div>
                    </div>

                    {expanded && (
                      <div className="mt-4 bg-muted/50 rounded-lg p-4 space-y-3">
                        {route.stops.map((stop) => (
                          <div key={stop.order.id} className="flex items-start gap-3">
                            <div className="h-6 w-6 rounded-full bg-primary text-primary-foreground text-xs flex items-center justify-center flex-shrink-0 mt-0.5">
                              {stop.sequence_number}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium text-foreground">
                                {stop.order.customer_name}
                                {stop.order.customer_phone && (
                                  <span className="text-xs text-muted-foreground mr-2">
                                    {stop.order.customer_phone}
                                  </span>
                                )}
                              </p>
                              <p className="text-xs text-muted-foreground truncate">
                                {stop.order.delivery_address}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                بازه تحویل: {formatTime(stop.order.delivery_time_window_start)} تا{' '}
                                {formatTime(stop.order.delivery_time_window_end)}
                                {stop.distance_to_next_km != null && (
                                  <span className="mr-2">
                                    · تا توقف بعد: {stop.distance_to_next_km.toFixed(1)} کیلومتر
                                  </span>
                                )}
                              </p>
                            </div>
                            <MapPin className="h-4 w-4 text-primary flex-shrink-0 mt-1" />
                          </div>
                        ))}
                      </div>
                    )}
                  </Card>
                )
              })}
            </div>
          </>
        )}
      </div>
    </ModernLayout>
  )
}
