'use client'

import { Card } from '@/components/ui/card'
import { Truck, Navigation, Clock, Zap, AlertTriangle, TrendingUp } from 'lucide-react'

interface AnalysisSummaryProps {
  optimized: boolean
}

export function AnalysisSummary({ optimized }: AnalysisSummaryProps) {
  if (!optimized) {
    return (
      <Card className="p-8">
        <div className="text-center">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-muted mb-3">
            <Zap className="h-6 w-6 text-muted-foreground" />
          </div>
          <p className="text-lg font-semibold text-foreground mb-1">
            سفارش‌ها را انتخاب کنید
          </p>
          <p className="text-sm text-muted-foreground">
            نتایج بهینه‌سازی پس از اجرای الگوریتم نمایش داده خواهد شد
          </p>
        </div>
      </Card>
    )
  }

  const stats = [
    {
      title: 'تعداد وسایل استفاده شده',
      value: '3',
      icon: Truck,
      color: 'text-blue-600',
    },
    {
      title: 'مجموع مسافت (کیلومتر)',
      value: '145.8',
      icon: Navigation,
      color: 'text-emerald-600',
    },
    {
      title: 'مجموع زمان تخمینی',
      value: '3 ساعت 25 دقیقه',
      icon: Clock,
      color: 'text-amber-600',
    },
    {
      title: 'امتیاز بهینه‌سازی',
      value: '92%',
      icon: TrendingUp,
      color: 'text-green-600',
    },
  ]

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {stats.map((stat) => {
          const Icon = stat.icon
          return (
            <Card key={stat.title} className="p-4">
              <div className="flex items-start gap-3">
                <div className={`p-2 rounded-lg bg-gray-100`}>
                  <Icon className={`h-5 w-5 ${stat.color}`} />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">
                    {stat.title}
                  </p>
                  <p className="text-lg font-bold text-foreground mt-1">
                    {stat.value}
                  </p>
                </div>
              </div>
            </Card>
          )
        })}
      </div>

      <Card className="p-4 border-amber-200 bg-amber-50">
        <div className="flex gap-3">
          <AlertTriangle className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" />
          <div>
            <h3 className="font-semibold text-amber-900 mb-1">
              تداخل‌های زمانی
            </h3>
            <p className="text-sm text-amber-800">
              2 سفارش دارای تداخل زمانی محتمل هستند و نیاز به بررسی دارند
            </p>
          </div>
        </div>
      </Card>

      <Card className="p-4">
        <h3 className="font-semibold text-foreground mb-4">
          جزئیات مسیرها
        </h3>
        <div className="space-y-3">
          {[
            {
              vehicle: 'V-001',
              stops: 2,
              distance: '45.2 کیلومتر',
              time: '1 ساعت 15 دقیقه',
              capacity: '78%',
            },
            {
              vehicle: 'V-002',
              stops: 2,
              distance: '62.5 کیلومتر',
              time: '1 ساعت 50 دقیقه',
              capacity: '85%',
            },
            {
              vehicle: 'V-003',
              stops: 2,
              distance: '38.1 کیلومتر',
              time: '1 ساعت 20 دقیقه',
              capacity: '72%',
            },
          ].map((route) => (
            <div
              key={route.vehicle}
              className="p-3 border border-border rounded-lg"
            >
              <div className="flex items-start justify-between mb-2">
                <p className="font-medium text-foreground">{route.vehicle}</p>
                <span className="text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded">
                  {route.stops} ایستگاه
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-sm text-muted-foreground">
                <div>
                  <p className="text-xs mb-0.5">مسافت</p>
                  <p className="font-medium text-foreground">{route.distance}</p>
                </div>
                <div>
                  <p className="text-xs mb-0.5">زمان</p>
                  <p className="font-medium text-foreground">{route.time}</p>
                </div>
                <div>
                  <p className="text-xs mb-0.5">استفاده</p>
                  <p className="font-medium text-foreground">{route.capacity}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  )
}
