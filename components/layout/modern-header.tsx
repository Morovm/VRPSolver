'use client'

import { Bell, User, Settings } from 'lucide-react'
import { Card } from '@/components/ui/card'

export function ModernHeader() {
  return (
    <header className="sticky top-0 z-20 bg-background/95 backdrop-blur-sm border-b border-border">
      <div className="px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between">
        {/* Title area - will be pushed by sidebar on desktop */}
        <div className="flex-1 hidden sm:block">
          <p className="text-sm text-muted-foreground font-medium">
            سیستم بهینه‌سازی لجستیک
          </p>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 sm:gap-4">
          {/* Notification Bell */}
          <button className="p-2 hover:bg-muted rounded-lg transition-colors relative group">
            <Bell className="h-5 w-5 text-foreground" />
            <span className="absolute top-1 right-1 h-2 w-2 bg-primary rounded-full" />
            <div className="absolute bottom-full right-0 mb-2 hidden group-hover:block bg-card border border-border rounded-lg shadow-lg p-3 w-80">
              <p className="text-sm font-semibold text-foreground mb-2">
                اطلاعات جدید
              </p>
              <div className="space-y-2 text-xs text-muted-foreground">
                <p>سفارش جدید اضافه شد</p>
                <p>وسیله نقلیه آماده است</p>
              </div>
            </div>
          </button>

          {/* User Profile */}
          <button className="flex items-center gap-2 p-2 hover:bg-muted rounded-lg transition-colors">
            <div className="h-8 w-8 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center text-primary-foreground text-sm font-semibold">
              م
            </div>
            <div className="hidden sm:block text-right">
              <p className="text-sm font-medium text-foreground">مدیر سیستم</p>
              <p className="text-xs text-muted-foreground">admin@logistics.ir</p>
            </div>
          </button>
        </div>
      </div>
    </header>
  )
}
