'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { Loader2 } from 'lucide-react'
import { vehiclesApi } from '@/lib/api-client'

interface VehicleFormData {
  name: string
  max_weight_kg: string
  max_volume_m3: string
  cost_per_km: string
  has_traffic_permit: boolean
}

interface VehicleFormProps {
  onSuccess?: () => void
}

export function VehicleForm({ onSuccess }: VehicleFormProps) {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [formData, setFormData] = useState<VehicleFormData>({
    name: '',
    max_weight_kg: '',
    max_volume_m3: '',
    cost_per_km: '',
    has_traffic_permit: false,
  })

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setIsLoading(true)

    try {
      await vehiclesApi.createVehicle({
        name: formData.name,
        max_weight_kg: parseFloat(formData.max_weight_kg),
        max_volume_m3: parseFloat(formData.max_volume_m3),
        cost_per_km: parseFloat(formData.cost_per_km),
        has_traffic_permit: formData.has_traffic_permit,
        is_active: true,
      })

      setFormData({
        name: '',
        max_weight_kg: '',
        max_volume_m3: '',
        cost_per_km: '',
        has_traffic_permit: false,
      })

      if (onSuccess) {
        onSuccess()
      }

      router.push('/vehicles')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در افزودن وسیله')
    } finally {
      setIsLoading(false)
    }
  }

  const handleCancel = () => {
    router.back()
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error && (
        <Card className="p-4 bg-destructive/10 border-destructive">
          <p className="text-sm text-destructive">{error}</p>
        </Card>
      )}

      <Card className="p-6">
        <h2 className="text-lg font-semibold text-foreground mb-4">
          اطلاعات وسیله
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="name" className="text-sm font-medium">
              نام وسیله
            </Label>
            <Input
              id="name"
              name="name"
              value={formData.name}
              onChange={handleChange}
              placeholder="مثلاً وانت آبی، موتور ۱"
              required
              className="mt-2"
            />
          </div>
          <div>
            <Label htmlFor="cost_per_km" className="text-sm font-medium">
              هزینه هر کیلومتر (تومان)
            </Label>
            <Input
              id="cost_per_km"
              name="cost_per_km"
              type="number"
              value={formData.cost_per_km}
              onChange={handleChange}
              placeholder="5000"
              min="0"
              step="any"
              required
              className="mt-2"
            />
          </div>
          <div>
            <Label htmlFor="max_weight_kg" className="text-sm font-medium">
              ظرفیت وزن (کیلوگرم)
            </Label>
            <Input
              id="max_weight_kg"
              name="max_weight_kg"
              type="number"
              value={formData.max_weight_kg}
              onChange={handleChange}
              placeholder="1000"
              min="0.01"
              step="any"
              required
              className="mt-2"
            />
          </div>
          <div>
            <Label htmlFor="max_volume_m3" className="text-sm font-medium">
              ظرفیت حجم (متر مکعب)
            </Label>
            <Input
              id="max_volume_m3"
              name="max_volume_m3"
              type="number"
              value={formData.max_volume_m3}
              onChange={handleChange}
              placeholder="20"
              min="0.01"
              step="any"
              required
              className="mt-2"
            />
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2">
          <Checkbox
            id="has_traffic_permit"
            checked={formData.has_traffic_permit}
            onCheckedChange={(checked) =>
              setFormData((prev) => ({ ...prev, has_traffic_permit: checked === true }))
            }
          />
          <Label htmlFor="has_traffic_permit" className="text-sm font-medium cursor-pointer">
            دارای مجوز طرح ترافیک (امکان تحویل در محدوده طرح ترافیک تهران)
          </Label>
        </div>
      </Card>

      <div className="flex gap-3 justify-end">
        <Button
          variant="outline"
          type="button"
          onClick={handleCancel}
          disabled={isLoading}
        >
          انصراف
        </Button>
        <Button
          type="submit"
          className="bg-primary hover:bg-primary/90"
          disabled={isLoading}
        >
          {isLoading ? (
            <>
              <Loader2 className="h-4 w-4 ml-2 animate-spin" />
              درحال ثبت...
            </>
          ) : (
            'ثبت وسیله'
          )}
        </Button>
      </div>
    </form>
  )
}
