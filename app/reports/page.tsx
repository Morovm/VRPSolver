'use client'

import { useEffect, useState } from 'react'
import { ModernLayout } from '@/components/layout/modern-layout'
import { Card } from '@/components/ui/card'
import { BarChart3, TrendingUp, Users, Truck, PackageCheck, Loader2 } from 'lucide-react'

interface ReportData {
  deliveredOrders: number
  totalOrders: number
  pendingOrders: number
  uniqueCustomers: number
}

export default function ReportsPage() {
  const [reportData, setReportData] = useState<ReportData>({
    deliveredOrders: 0,
    totalOrders: 0,
    pendingOrders: 0,
    uniqueCustomers: 0,
  })
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    const fetchReportData = async () => {
      try {
        const response = await fetch('/api/orders')
        const data = await response.json()
        const orders = Array.isArray(data) ? data : data.items || []

        const delivered = orders.filter((o: any) => o.status === 'delivered').length
        const pending = orders.filter((o: any) => o.status === 'pending').length
        const uniqueCustomers = new Set(orders.map((o: any) => o.customer_name)).size

        setReportData({
          deliveredOrders: delivered,
          totalOrders: orders.length,
          pendingOrders: pending,
          uniqueCustomers: uniqueCustomers,
        })
      } catch (error) {
        console.error('Error fetching report data:', error)
      } finally {
        setIsLoading(false)
      }
    }

    fetchReportData()
  }, [])

  const reportCards = [
    {
      title: 'کل سفارش‌های تحویل شده',
      value: reportData.deliveredOrders.toString(),
      change: '+0%',
      icon: PackageCheck,
      bgColor: 'bg-success/10',
      iconColor: 'text-success',
    },
    {
      title: 'سفارش‌های در انتظار',
      value: reportData.pendingOrders.toString(),
      change: reportData.pendingOrders > 0 ? `+${reportData.pendingOrders}` : '0',
      icon: TrendingUp,
      bgColor: 'bg-primary/10',
      iconColor: 'text-primary',
    },
    {
      title: 'تعداد مشتریان منحصر',
      value: reportData.uniqueCustomers.toString(),
      change: '+0%',
      icon: Users,
      bgColor: 'bg-accent/10',
      iconColor: 'text-accent',
    },
    {
      title: 'کل سفارش‌ها',
      value: reportData.totalOrders.toString(),
      change: reportData.totalOrders > 0 ? `+${reportData.totalOrders}` : '0',
      icon: Truck,
      bgColor: 'bg-warning/10',
      iconColor: 'text-warning',
    },
  ]

  return (
    <ModernLayout>
      <div className="space-y-8">
        <div>
          <h1 className="text-3xl font-bold text-foreground mb-2">
            گزارش‌ها و تحلیل‌ها
          </h1>
          <p className="text-muted-foreground">
            عملکرد سیستم و معیارهای کلیدی را بررسی کنید
          </p>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {reportCards.map((card) => {
              const Icon = card.icon
              return (
                <Card key={card.title} className="p-6 hover:shadow-lg transition-shadow duration-300">
                  <div className="flex items-start justify-between mb-3">
                    <div className={`p-3 rounded-lg ${card.bgColor}`}>
                      <Icon className={`h-5 w-5 ${card.iconColor}`} />
                    </div>
                    <span className="text-xs font-semibold text-success bg-success/10 px-2 py-1 rounded-full">
                      {card.change}
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground mb-2">
                    {card.title}
                  </p>
                  <p className="text-3xl font-bold text-foreground">
                    {card.value}
                  </p>
                </Card>
              )
            })}
          </div>
        )}
      </div>
    </ModernLayout>
  )
}
