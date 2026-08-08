'use client'

import { useEffect, useState } from 'react'
import { ModernLayout } from '@/components/layout/modern-layout'
import { Card } from '@/components/ui/card'
import { Package, Truck, MapPin, AlertCircle, Loader2 } from 'lucide-react'
import { dashboardApi, DashboardSummary } from '@/lib/api-client'
import { formatPersianDateFull } from '@/lib/date-utils'

interface StatsData {
  pendingOrders: number
  activeVehicles: number
  deliveredOrders: number
  totalOrders: number
}

export default function Page() {
  const [stats, setStats] = useState<StatsData>({
    pendingOrders: 0,
    activeVehicles: 0,
    deliveredOrders: 0,
    totalOrders: 0,
  })
  const [dashboardData, setDashboardData] = useState<DashboardSummary | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const fetchData = async () => {
      try {
        setIsLoading(true)
        const data = await dashboardApi.getSummary()
        setDashboardData(data)

        // Extract stats from dashboard data
        setStats({
          pendingOrders: data.order_stats.pending,
          activeVehicles: data.vehicle_stats.active,
          deliveredOrders: data.order_stats.delivered,
          totalOrders: data.order_stats.total,
        })
        setError(null)
      } catch (err) {
        console.error('خطا در دریافت اطلاعات:', err)
        setError(err instanceof Error ? err.message : 'خطای نامشخص')
      } finally {
        setIsLoading(false)
      }
    }

    fetchData()
    // Refresh data every 10 seconds
    const interval = setInterval(fetchData, 10000)
    return () => clearInterval(interval)
  }, [])

  const statsCards = [
    {
      title: 'سفارش‌های در انتظار',
      value: stats.pendingOrders,
      icon: Package,
      bgColor: 'bg-primary/10',
      iconColor: 'text-primary',
      trend: stats.pendingOrders > 0 ? `+${stats.pendingOrders}` : '0',
    },
    {
      title: 'وسایل نقلیه فعال',
      value: stats.activeVehicles,
      icon: Truck,
      bgColor: 'bg-accent/10',
      iconColor: 'text-accent',
      trend: stats.activeVehicles > 0 ? `+${stats.activeVehicles}` : '0',
    },
    {
      title: 'سفارش‌های تحویل شده',
      value: stats.deliveredOrders,
      icon: MapPin,
      bgColor: 'bg-success/10',
      iconColor: 'text-success',
      trend: stats.deliveredOrders > 0 ? `+${stats.deliveredOrders}` : '0',
    },
    {
      title: 'کل سفارش‌ها',
      value: stats.totalOrders,
      icon: AlertCircle,
      bgColor: 'bg-warning/10',
      iconColor: 'text-warning',
      trend: stats.totalOrders > 0 ? `+${stats.totalOrders}` : '0',
    },
  ]

  return (
    <ModernLayout>
      <div className="space-y-8">
        <div>
          <h1 className="text-3xl font-bold text-foreground mb-2">
            داشبورد
          </h1>
          <p className="text-muted-foreground">
            خلاصه‌ای از وضعیت سیستم و فعالیت‌های اخیر
          </p>
        </div>

        {error && (
          <Card className="p-4 bg-destructive/10 border-destructive">
            <p className="text-sm text-destructive">{error}</p>
          </Card>
        )}

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {statsCards.map((stat) => {
              const Icon = stat.icon
              return (
                <Card key={stat.title} className="p-6 hover:shadow-lg transition-shadow duration-300">
                  <div className="flex items-start justify-between mb-4">
                    <div className={`p-3 rounded-lg ${stat.bgColor}`}>
                      <Icon className={`h-6 w-6 ${stat.iconColor}`} />
                    </div>
                    <span className="text-xs font-semibold text-success bg-success/10 px-2 py-1 rounded-full">
                      {stat.trend}
                    </span>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground mb-2">
                      {stat.title}
                    </p>
                    <p className="text-3xl font-bold text-foreground">
                      {stat.value}
                    </p>
                  </div>
                </Card>
              )
            })}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="p-6 hover:shadow-lg transition-shadow duration-300">
            <h2 className="text-lg font-semibold text-foreground mb-6">
              فعالیت‌های اخیر
            </h2>
            {isLoading ? (
              <div className="flex items-center justify-center py-4">
                <Loader2 className="h-5 w-5 animate-spin text-primary" />
              </div>
            ) : !dashboardData || dashboardData.recent_activities.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">
                هیچ فعالیتی موجود نیست
              </p>
            ) : (
              <div className="space-y-4">
                {dashboardData.recent_activities.map((activity) => {
                  // Map icon_type to color
                  const iconTypeMap: Record<string, string> = {
                    'primary': 'primary',
                    'success': 'success',
                    'warning': 'warning',
                    'destructive': 'destructive',
                  }
                  const colorType = iconTypeMap[activity.icon_type] || 'primary'
                  const bgColor = colorType === 'primary' ? 'bg-primary/5' : colorType === 'success' ? 'bg-success/5' : 'bg-warning/5'
                  const iconColor = colorType === 'primary' ? 'bg-primary' : colorType === 'success' ? 'bg-success' : 'bg-warning'

                  return (
                    <div
                      key={activity.id}
                      className={`flex items-start gap-3 p-3 rounded-lg ${bgColor} hover:shadow-sm transition-all`}
                    >
                      <div className={`h-3 w-3 rounded-full ${iconColor} flex-shrink-0 mt-1`} />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground">
                          {activity.message}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                          {formatPersianDateFull(new Date(activity.timestamp))}
                          {' — '}
                          {new Date(activity.timestamp).toLocaleTimeString('fa-IR')}
                        </p>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </Card>

          <Card className="p-6 hover:shadow-lg transition-shadow duration-300">
            <h2 className="text-lg font-semibold text-foreground mb-6">
              خلاصه
            </h2>
            {isLoading ? (
              <div className="flex items-center justify-center py-4">
                <Loader2 className="h-5 w-5 animate-spin text-primary" />
              </div>
            ) : !dashboardData ? (
              <p className="text-sm text-muted-foreground text-center py-4">
                اطلاعات موجود نیست
              </p>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50 hover:shadow-sm transition-all">
                  <p className="text-sm font-medium text-foreground">
                    کل مسافت امروز
                  </p>
                  <p className="text-sm font-semibold text-primary">
                    {dashboardData.total_distance_today.toFixed(1)} کیلومتر
                  </p>
                </div>
                <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50 hover:shadow-sm transition-all">
                  <p className="text-sm font-medium text-foreground">
                    تعداد مسیرها
                  </p>
                  <p className="text-sm font-semibold text-accent">
                    {dashboardData.total_routes_today}
                  </p>
                </div>
                <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50 hover:shadow-sm transition-all">
                  <p className="text-sm font-medium text-foreground">
                    کل وسایل
                  </p>
                  <p className="text-sm font-semibold text-warning">
                    {dashboardData.vehicle_stats.total}
                  </p>
                </div>
              </div>
            )}
          </Card>
        </div>
      </div>
    </ModernLayout>
  )
}
