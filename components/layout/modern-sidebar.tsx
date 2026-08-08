'use client'

import { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  LayoutDashboard,
  Package,
  Truck,
  Route,
  Map,
  FileText,
  Settings,
  ChevronDown,
  Menu,
  X,
} from 'lucide-react'

const navigation = [
  {
    name: 'داشبورد',
    href: '/',
    icon: LayoutDashboard,
  },
  {
    name: 'سفارش‌ها',
    href: '/orders',
    icon: Package,
  },
  {
    name: 'وسایل نقلیه',
    href: '/vehicles',
    icon: Truck,
  },
  {
    name: 'بهینه‌سازی مسیرها',
    href: '/optimization',
    icon: Route,
  },
  {
    name: 'مسیرها',
    href: '/routes',
    icon: Map,
  },
  {
    name: 'گزارش‌ها',
    href: '/reports',
    icon: FileText,
  },
  {
    name: 'تنظیمات',
    href: '/settings',
    icon: Settings,
  },
]

export function ModernSidebar() {
  const [isOpen, setIsOpen] = useState(false)
  const pathname = usePathname()

  const isActive = (href: string) => {
    if (href === '/') {
      return pathname === '/'
    }
    return pathname.startsWith(href)
  }

  return (
    <>
      {/* Toggle Button - RTL positioned on right */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="fixed top-4 right-4 z-50 p-2 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors lg:hidden"
        aria-label="Toggle menu"
      >
        {isOpen ? (
          <X className="h-6 w-6" />
        ) : (
          <Menu className="h-6 w-6" />
        )}
      </button>

      {/* Overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-30 lg:hidden"
          onClick={() => setIsOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed top-0 right-0 h-screen w-64 bg-sidebar text-sidebar-foreground border-l border-sidebar-border shadow-lg transition-transform duration-300 ease-out z-40 ${
          isOpen ? 'translate-x-0' : 'translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Logo Section */}
        <div className="p-6 border-b border-sidebar-border">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-gradient-to-br from-primary to-accent flex items-center justify-center">
              <Truck className="h-6 w-6 text-white" />
            </div>
            <div>
              <h1 className="font-bold text-lg text-sidebar-foreground">
                لجستیک
              </h1>
              <p className="text-xs text-sidebar-foreground/60">
                بهینه‌سازی مسیرها
              </p>
            </div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="p-4 space-y-2 flex-1 overflow-y-auto">
          {navigation.map((item) => {
            const Icon = item.icon
            const active = isActive(item.href)

            return (
              <Link
                key={item.name}
                href={item.href}
                onClick={() => setIsOpen(false)}
                className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200 group ${
                  active
                    ? 'bg-sidebar-primary text-sidebar-primary-foreground shadow-md'
                    : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
                }`}
              >
                <Icon
                  className={`h-5 w-5 flex-shrink-0 ${
                    active ? '' : 'group-hover:scale-110 transition-transform'
                  }`}
                />
                <span className="text-sm font-medium">{item.name}</span>
              </Link>
            )
          })}
        </nav>

        {/* Footer */}
        <div className="p-4 border-t border-sidebar-border">
          <div className="bg-sidebar-accent/10 rounded-lg p-3 border border-sidebar-accent/20">
            <p className="text-xs text-sidebar-foreground/70 mb-2">
              نسخه سیستم
            </p>
            <p className="font-semibold text-sm text-sidebar-foreground">
              v1.0.0
            </p>
          </div>
        </div>
      </aside>


    </>
  )
}
