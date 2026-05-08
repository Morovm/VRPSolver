'use client'

import { Card } from '@/components/ui/card'
import { MapPin, Warehouse } from 'lucide-react'

interface RouteMapProps {
  optimized: boolean
}

export function RouteMap({ optimized }: RouteMapProps) {
  return (
    <Card className="overflow-hidden h-screen sticky top-16">
      <div className="w-full h-full bg-gradient-to-br from-muted to-muted/50 flex items-center justify-center relative">
        {/* Warehouse marker */}
        <div className="absolute top-1/4 right-1/4">
          <div className="flex flex-col items-center gap-2">
            <div className="p-2 bg-primary rounded-lg shadow-lg">
              <Warehouse className="h-6 w-6 text-white" />
            </div>
            <span className="text-xs font-medium text-foreground bg-white px-2 py-1 rounded shadow">
              انبار مرکزی
            </span>
          </div>
        </div>

        {/* Route visualization placeholder */}
        {optimized && (
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <div className="flex gap-6 mb-8">
              {['V-001', 'V-002', 'V-003'].map((vehicle, idx) => (
                <div
                  key={vehicle}
                  className="flex flex-col items-center gap-2"
                >
                  <div
                    className={`w-3 h-3 rounded-full`}
                    style={{
                      backgroundColor: ['#1E3A8A', '#059669', '#D97706'][idx],
                    }}
                  />
                  <span className="text-xs text-muted-foreground">{vehicle}</span>
                </div>
              ))}
            </div>
            <p className="text-center text-sm text-muted-foreground">
              <MapPin className="h-4 w-4 inline me-1" />
              نقشه مسیرها
            </p>
          </div>
        )}

        {!optimized && (
          <div className="text-center">
            <MapPin className="h-12 w-12 text-muted-foreground mx-auto mb-3 opacity-50" />
            <p className="text-foreground font-medium">نقشه مسیرها</p>
            <p className="text-sm text-muted-foreground">
              پس از بهینه‌سازی مسیرها نمایش داده خواهند شد
            </p>
          </div>
        )}
      </div>
    </Card>
  )
}
