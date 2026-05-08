'use client'

import { ModernLayout } from '@/components/layout/modern-layout'
import { VehicleForm } from '@/components/vehicles/vehicle-form'

export default function NewVehiclePage() {
  return (
    <ModernLayout>
      <div className="max-w-2xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-foreground mb-2">
            افزودن وسیله نقلیه
          </h1>
          <p className="text-muted-foreground">
            فرم زیر را برای ثبت یک وسیله نقلیه جدید پر کنید
          </p>
        </div>

        <VehicleForm />
      </div>
    </ModernLayout>
  )
}
