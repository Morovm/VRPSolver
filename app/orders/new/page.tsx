'use client'

import { ModernLayout } from '@/components/layout/modern-layout'
import { OrderForm } from '@/components/orders/order-form'

export default function NewOrderPage() {
  return (
    <ModernLayout>
      <div className="space-y-8">
        <div>
          <h1 className="text-3xl font-bold text-foreground mb-2">
            ثبت سفارش جدید
          </h1>
          <p className="text-muted-foreground">
            اطلاعات سفارش و مقصد تحویل را وارد کنید
          </p>
        </div>

        <div className="max-w-3xl">
          <OrderForm />
        </div>
      </div>
    </ModernLayout>
  )
}
