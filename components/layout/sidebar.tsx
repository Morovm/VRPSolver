'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import {
  LayoutDashboard,
  Package,
  Truck,
  MapPin,
  BarChart3,
  Settings,
  Plus,
} from 'lucide-react'

const menuItems = [
  { label: 'داشبورد', href: '/', icon: LayoutDashboard },
  { label: 'ثبت سفارش', href: '/orders/new', icon: Plus },
  { label: 'لیست سفارش‌ها', href: '/orders', icon: Package },
  { label: 'وسایل نقلیه', href: '/vehicles', icon: Truck },
  { label: 'بهینه‌سازی مسیر', href: '/optimization', icon: MapPin },
  { label: 'گزارش‌ها', href: '/reports', icon: BarChart3 },
  { label: 'تنظیمات', href: '/settings', icon: Settings },
]

export function Sidebar() {
  const pathname = usePathname()

  return (
    <aside className="fixed right-0 top-16 h-[calc(100vh-4rem)] w-64 border-l border-border bg-background px-4 py-6 overflow-y-auto">
      <nav className="space-y-2">
        {menuItems.map((item) => {
          const Icon = item.icon
          const isActive = pathname === item.href
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex items-center gap-3 rounded-lg px-4 py-2.5 text-sm font-medium transition-colors',
                isActive
                  ? 'bg-primary text-primary-foreground'
                  : 'text-foreground hover:bg-muted'
              )}
            >
              <Icon className="h-5 w-5 flex-shrink-0" />
              <span>{item.label}</span>
            </Link>
          )
        })}
      </nav>
    </aside>
  )
}
