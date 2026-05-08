'use client'

import { ModernLayout } from '@/components/layout/modern-layout'
import { OrderTable } from '@/components/orders/order-table'
import { Button } from '@/components/ui/button'
import { Plus } from 'lucide-react'
import Link from 'next/link'

export default function OrdersPage() {
  return (
    <ModernLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-foreground mb-2">
              لیست سفارش‌ها
            </h1>
            <p className="text-muted-foreground">
              مدیریت و مراقبت از تمام سفارش‌های ثبت شده
            </p>
          </div>
          <Link href="/orders/new">
            <Button className="bg-primary hover:bg-primary/90 gap-2">
              <Plus className="h-4 w-4" />
              سفارش جدید
            </Button>
          </Link>
        </div>

        <OrderTable />
      </div>
    </ModernLayout>
  )
}
