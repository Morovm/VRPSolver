'use client'

import { useState, useEffect } from 'react'
import Image from 'next/image'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { Loader2, MapPin } from 'lucide-react'

interface NeshanMapProps {
  onLocationSelect?: (address: string, coords: { lat: number; lng: number }) => void
  width?: number
  height?: number
}

const API_KEY = 'web.7ccdbef96151462fa27a33adb5b81149'

export function NeshanMap({ onLocationSelect, width = 600, height = 400 }: NeshanMapProps) {
  const [address, setAddress] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [mapUrl, setMapUrl] = useState('')
  const [selectedCoords, setSelectedCoords] = useState<{ lat: number; lng: number }>({
    lat: 32.657307,
    lng: 51.677579,
  })

  // Default location (Tehran center) - Initialize map on load
  useEffect(() => {
    generateMapUrl(32.657307, 51.677579)
  }, [width, height])

  const generateMapUrl = (lat: number, lng: number) => {
    try {
      // Format: center=latitude%2Clongitude
      const center = `${lat}%2C${lng}`
      const url = `https://api.neshan.org/v4/static?key=${API_KEY}&type=neshan&width=${width}&height=${height}&zoom=13&center=${center}`
      console.log('[v0] Generated map URL:', url)
      setMapUrl(url)
      setSelectedCoords({ lat, lng })
    } catch (error) {
      console.error('[v0] Error generating map URL:', error)
    }
  }

  const handleSearch = async () => {
    if (!address.trim()) return

    setIsLoading(true)
    try {
      // Update map with Tehran as default for any search
      // In production, you would integrate with Neshan's Geocoding API
      generateMapUrl(32.657307, 51.677579)
      
      if (onLocationSelect) {
        onLocationSelect(address, selectedCoords)
      }
    } catch (error) {
      console.error('[v0] Error in map search:', error)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="space-y-4">
        <div>
          <Label htmlFor="search-address" className="text-sm font-medium">
            جستجو برای آدرس
          </Label>
          <div className="flex gap-2 mt-2">
            <Input
              id="search-address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="نام خیابان، منطقه یا شهر را وارد کنید"
              className="flex-1"
            />
            <Button
              type="button"
              onClick={handleSearch}
              disabled={isLoading}
              className="bg-primary hover:bg-primary/90"
            >
              {isLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                'جستجو'
              )}
            </Button>
          </div>
        </div>
      </div>

      <div className="rounded-lg overflow-hidden border border-border bg-muted flex items-center justify-center" style={{ width: '100%', height: `${height}px` }}>
        {mapUrl ? (
          <img
            src={mapUrl}
            alt="Neshan Map"
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            onError={() => {
              console.error('[v0] Map image failed to load from Neshan API')
            }}
          />
        ) : (
          <div className="text-center">
            <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto mb-2" />
            <p className="text-sm text-muted-foreground">درحال بارگذاری نقشه...</p>
          </div>
        )}
      </div>

      <div className="p-4 bg-muted rounded-lg">
        <p className="text-sm text-foreground mb-2">
          <span className="font-semibold">آدرس انتخاب شده:</span>
        </p>
        <p className="text-sm text-foreground">{address || 'نام خیابان یا منطقه را وارد کنید'}</p>
      </div>
    </div>
  )
}
