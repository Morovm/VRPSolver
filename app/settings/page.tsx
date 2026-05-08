'use client'

import { ModernLayout } from '@/components/layout/modern-layout'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Settings as SettingsIcon, Bell, Lock, Globe } from 'lucide-react'

export default function SettingsPage() {
  return (
    <ModernLayout>
      <div className="space-y-8 max-w-2xl">
        <div>
          <h1 className="text-3xl font-bold text-foreground mb-2">
            تنظیمات
          </h1>
          <p className="text-muted-foreground">
            تنظیمات سیستم و پروفایل کاربری را مدیریت کنید
          </p>
        </div>

        {/* Profile Section */}
        <Card className="p-6">
          <div className="flex items-center gap-3 mb-6">
            <SettingsIcon className="h-5 w-5 text-primary" />
            <h2 className="text-lg font-semibold text-foreground">
              پروفایل کاربری
            </h2>
          </div>

          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="firstName" className="text-sm font-medium">
                  نام
                </Label>
                <Input
                  id="firstName"
                  defaultValue="علی"
                  className="mt-2"
                />
              </div>
              <div>
                <Label htmlFor="lastName" className="text-sm font-medium">
                  نام خانوادگی
                </Label>
                <Input
                  id="lastName"
                  defaultValue="احمدی"
                  className="mt-2"
                />
              </div>
            </div>
            <div>
              <Label htmlFor="email" className="text-sm font-medium">
                ایمیل
              </Label>
              <Input
                id="email"
                type="email"
                defaultValue="ali@example.com"
                className="mt-2"
              />
            </div>
            <div className="flex justify-end pt-2">
              <Button className="bg-primary hover:bg-primary/90">
                ذخیره تغییرات
              </Button>
            </div>
          </div>
        </Card>

        {/* Notification Settings */}
        <Card className="p-6">
          <div className="flex items-center gap-3 mb-6">
            <Bell className="h-5 w-5 text-primary" />
            <h2 className="text-lg font-semibold text-foreground">
              اطلاعات‌رسانی
            </h2>
          </div>

          <div className="space-y-4">
            {[
              { label: 'اطلاعات سفارش‌های جدید', enabled: true },
              {
                label: 'اطلاعات تغییرات وضعیت',
                enabled: true,
              },
              {
                label: 'اطلاعات بهینه‌سازی مسیرها',
                enabled: false,
              },
              {
                label: 'اطلاعات تداخل‌های زمانی',
                enabled: true,
              },
            ].map((notification) => (
              <div
                key={notification.label}
                className="flex items-center justify-between p-3 rounded-lg hover:bg-muted"
              >
                <span className="text-sm font-medium text-foreground">
                  {notification.label}
                </span>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    defaultChecked={notification.enabled}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary/20 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary" />
                </label>
              </div>
            ))}
          </div>
        </Card>

        {/* System Settings */}
        <Card className="p-6">
          <div className="flex items-center gap-3 mb-6">
            <Globe className="h-5 w-5 text-primary" />
            <h2 className="text-lg font-semibold text-foreground">
              تنظیمات سیستم
            </h2>
          </div>

          <div className="space-y-4">
            <div>
              <Label htmlFor="warehouse" className="text-sm font-medium">
                موقعیت انبار اصلی
              </Label>
              <Input
                id="warehouse"
                defaultValue="تهران، خیابان انقلاب"
                className="mt-2"
              />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="maxWeight" className="text-sm font-medium">
                  حداکثر وزن معیاری (کیلوگرم)
                </Label>
                <Input
                  id="maxWeight"
                  type="number"
                  defaultValue="1000"
                  className="mt-2"
                />
              </div>
              <div>
                <Label htmlFor="maxVolume" className="text-sm font-medium">
                  حداکثر حجم معیاری (متر)
                </Label>
                <Input
                  id="maxVolume"
                  type="number"
                  defaultValue="20"
                  className="mt-2"
                />
              </div>
            </div>
            <div className="flex justify-end pt-2">
              <Button className="bg-primary hover:bg-primary/90">
                ذخیره تغییرات
              </Button>
            </div>
          </div>
        </Card>

        {/* Security */}
        <Card className="p-6">
          <div className="flex items-center gap-3 mb-6">
            <Lock className="h-5 w-5 text-primary" />
            <h2 className="text-lg font-semibold text-foreground">
              امنیت
            </h2>
          </div>

          <div className="space-y-4">
            <div>
              <Label htmlFor="currentPassword" className="text-sm font-medium">
                رمز عبور فعلی
              </Label>
              <Input
                id="currentPassword"
                type="password"
                placeholder="رمز عبور فعلی"
                className="mt-2"
              />
            </div>
            <div>
              <Label htmlFor="newPassword" className="text-sm font-medium">
                رمز عبور جدید
              </Label>
              <Input
                id="newPassword"
                type="password"
                placeholder="رمز عبور جدید"
                className="mt-2"
              />
            </div>
            <div>
              <Label htmlFor="confirmPassword" className="text-sm font-medium">
                ��ایید رمز عبور
              </Label>
              <Input
                id="confirmPassword"
                type="password"
                placeholder="تایید رمز عبور"
                className="mt-2"
              />
            </div>
            <div className="flex justify-end pt-2">
              <Button className="bg-primary hover:bg-primary/90">
                به‌روزرسانی رمز عبور
              </Button>
            </div>
          </div>
        </Card>
      </div>
    </ModernLayout>
  )
}
