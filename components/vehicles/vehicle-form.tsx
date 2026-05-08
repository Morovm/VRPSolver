'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Loader2 } from 'lucide-react'

interface VehicleFormData {
  vehicle_id: string
  vehicle_type: string
  capacity_weight: string
  capacity_volume: string
  driver_name: string
  driver_phone: string
}

interface VehicleFormProps {
  onSuccess?: () => void
}

export function VehicleForm({ onSuccess }: VehicleFormProps) {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [formData, setFormData] = useState<VehicleFormData>({
    vehicle_id: '',
    vehicle_type: '',
    capacity_weight: '',
    capacity_volume: '',
    driver_name: '',
    driver_phone: '',
  })

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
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
      const response = await fetch('/api/vehicles', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          vehicle_id: formData.vehicle_id,
          vehicle_type: formData.vehicle_type,
          capacity_weight: parseFloat(formData.capacity_weight),
          capacity_volume: parseFloat(formData.capacity_volume),
          driver_name: formData.driver_name,
          driver_phone: formData.driver_phone,
          status: 'inactive',
          current_weight: 0,
          current_volume: 0,
        }),
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'خطا در افزودن وسیله')
      }

      // Reset form
      setFormData({
        vehicle_id: '',
        vehicle_type: '',
        capacity_weight: '',
        capacity_volume: '',
        driver_name: '',
        driver_phone: '',
      })

      if (onSuccess) {
        onSuccess()
      }

      // Redirect after success
      router.push('/vehicles')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطای نامشخص')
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
            <Label htmlFor="vehicle_id" className="text-sm font-medium">
              شناسه وسیله
            </Label>
            <Input
              id="vehicle_id"
              name="vehicle_id"
              value={formData.vehicle_id}
              onChange={handleChange}
              placeholder="V-001"
              required
              className="mt-2"
            />
          </div>
          <div>
            <Label htmlFor="vehicle_type" className="text-sm font-medium">
              نوع وسیله
            </Label>
            <Input
              id="vehicle_type"
              name="vehicle_type"
              value={formData.vehicle_type}
              onChange={handleChange}
              placeholder="وانت، تریلی، سواری..."
              required
              className="mt-2"
            />
          </div>
          <div>
            <Label htmlFor="capacity_weight" className="text-sm font-medium">
              ظرفیت وزن (کیلوگرم)
            </Label>
            <Input
              id="capacity_weight"
              name="capacity_weight"
              type="number"
              value={formData.capacity_weight}
              onChange={handleChange}
              placeholder="1000"
              step="1"
              required
              className="mt-2"
            />
          </div>
          <div>
            <Label htmlFor="capacity_volume" className="text-sm font-medium">
              ظرفیت حجم (متر مکعب)
            </Label>
            <Input
              id="capacity_volume"
              name="capacity_volume"
              type="number"
              value={formData.capacity_volume}
              onChange={handleChange}
              placeholder="20"
              step="0.1"
              required
              className="mt-2"
            />
          </div>
        </div>
      </Card>

      <Card className="p-6">
        <h2 className="text-lg font-semibold text-foreground mb-4">
          اطلاعات راننده
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="driver_name" className="text-sm font-medium">
              نام راننده
            </Label>
            <Input
              id="driver_name"
              name="driver_name"
              value={formData.driver_name}
              onChange={handleChange}
              placeholder="نام و نام خانوادگی راننده"
              required
              className="mt-2"
            />
          </div>
          <div>
            <Label htmlFor="driver_phone" className="text-sm font-medium">
              شماره تماس راننده
            </Label>
            <Input
              id="driver_phone"
              name="driver_phone"
              type="tel"
              value={formData.driver_phone}
              onChange={handleChange}
              placeholder="09xxxxxxxxx"
              required
              className="mt-2"
            />
          </div>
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
