'use client'

import { useState } from 'react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Truck, Edit2, Trash2, Loader2 } from 'lucide-react'
import { vehiclesApi } from '@/lib/api-client'

interface VehicleCardProps {
  id: string
  databaseId: string
  name: string
  maxWeightKg: number
  maxVolumeM3: number
  isActive: boolean
  costPerKm: number
}

const statusConfig = {
  active: { label: 'فعال', color: 'bg-success text-success-foreground', bgLight: 'bg-success/10' },
  inactive: { label: 'غیرفعال', color: 'bg-muted text-muted-foreground', bgLight: 'bg-muted/50' },
}

export function VehicleCard({ id, databaseId, name, maxWeightKg, maxVolumeM3, isActive, costPerKm }: VehicleCardProps) {
  const [currentStatus, setCurrentStatus] = useState(isActive)
  const [isUpdating, setIsUpdating] = useState(false)

  const handleStatusChange = async () => {
    setIsUpdating(true)
    try {
      await vehiclesApi.toggleVehicleStatus(databaseId)
      setCurrentStatus(!currentStatus)
    } catch (error) {
      console.error('خطا در بروز رسانی وضعیت:', error)
      alert('خطا در تغییر وضعیت')
    } finally {
      setIsUpdating(false)
    }
  }

  const handleDelete = async () => {
    if (!confirm('آیا مطمئن هستید که می‌خواهید این وسیله را حذف کنید؟')) {
      return
    }
    try {
      await vehiclesApi.deleteVehicle(databaseId)
      // Refresh page
      window.location.reload()
    } catch (error) {
      console.error('خطا در حذف:', error)
      alert('خطا در حذف وسیله')
    }
  }

  return (
    <Card className="p-6 hover:shadow-lg transition-all duration-300">
      <div className={`flex items-start justify-between mb-4 pb-4 border-b border-border ${statusConfig[currentStatus ? 'active' : 'inactive'].bgLight} -m-6 mb-4 p-6`}>
        <div className="flex items-center gap-3 flex-1">
          <div className={`p-3 rounded-lg ${statusConfig[currentStatus ? 'active' : 'inactive'].bgLight}`}>
            <Truck className="h-5 w-5 text-primary" />
          </div>
          <div className="flex-1">
            <h3 className="font-semibold text-foreground text-base">{name}</h3>
            <p className="text-xs text-muted-foreground mt-0.5">{id}</p>
          </div>
        </div>
        <button
          onClick={handleStatusChange}
          disabled={isUpdating}
          className={`text-xs font-semibold px-3 py-1 rounded-full whitespace-nowrap ml-2 transition-all ${
            statusConfig[currentStatus ? 'active' : 'inactive'].color
          } ${isUpdating ? 'opacity-50 cursor-not-allowed' : 'hover:opacity-80 cursor-pointer'}`}
        >
          {isUpdating ? (
            <Loader2 className="h-3 w-3 inline animate-spin ml-1" />
          ) : null}
          {statusConfig[currentStatus ? 'active' : 'inactive'].label}
        </button>
      </div>

      <div className="space-y-3 mb-4">
        <div>
          <p className="text-sm font-medium text-foreground mb-1">ظرفیت وزن</p>
          <p className="text-sm text-muted-foreground">
            حداکثر {maxWeightKg} کیلوگرم
          </p>
        </div>

        <div>
          <p className="text-sm font-medium text-foreground mb-1">ظرفیت حجم</p>
          <p className="text-sm text-muted-foreground">
            حداکثر {maxVolumeM3} متر مکعب
          </p>
        </div>

        <div>
          <p className="text-sm font-medium text-foreground mb-1">هزینه</p>
          <p className="text-sm text-muted-foreground">
            {costPerKm} تومان به ازای هر کیلومتر
          </p>
        </div>
      </div>

      <div className="flex gap-2">
        <Button variant="outline" size="sm" className="flex-1 gap-2">
          <Edit2 className="h-4 w-4" />
          ویرایش
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="text-destructive hover:text-destructive"
          onClick={handleDelete}
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
    </Card>
  )
}
