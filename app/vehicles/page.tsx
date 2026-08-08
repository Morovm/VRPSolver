'use client'

import Link from 'next/link'
import { ModernLayout } from '@/components/layout/modern-layout'
import { VehicleCard } from '@/components/vehicles/vehicle-card'
import { Button } from '@/components/ui/button'
import { Plus, Loader2 } from 'lucide-react'
import { useVehicles } from '@/hooks/use-vehicles'
import { Card } from '@/components/ui/card'

export default function VehiclesPage() {
  const { vehicles, isLoading, error } = useVehicles()

  return (
    <ModernLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-foreground mb-2">
              وسایل نقلیه
            </h1>
            <p className="text-muted-foreground">
              مدیریت ناوگان و وسایل نقلیه (ساعات کاری: ۸ صبح تا ۴ عصر)
            </p>
          </div>
          <Link href="/vehicles/new">
            <Button className="bg-primary hover:bg-primary/90 gap-2">
              <Plus className="h-4 w-4" />
              افزودن وسیله
            </Button>
          </Link>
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
        ) : vehicles.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-muted-foreground mb-4">هیچ وسیله‌ای ثبت نشده است</p>
            <Link href="/vehicles/new">
              <Button className="bg-primary hover:bg-primary/90 gap-2">
                <Plus className="h-4 w-4" />
                افزودن اولین وسیله
              </Button>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {vehicles.map((vehicle) => (
              <VehicleCard
                key={vehicle.id}
                id={vehicle.name}
                databaseId={vehicle.id}
                name={vehicle.name}
                maxWeightKg={vehicle.max_weight_kg}
                maxVolumeM3={vehicle.max_volume_m3}
                isActive={vehicle.is_active ?? true}
                costPerKm={vehicle.cost_per_km}
              />
            ))}
          </div>
        )}
      </div>
    </ModernLayout>
  )
}
