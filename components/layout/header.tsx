'use client'

import { Search, Bell, User } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

export function Header() {
  return (
    <header className="fixed right-0 left-0 top-0 z-50 h-16 border-b border-border bg-white shadow-sm">
      <div className="flex h-full items-center justify-between px-6">
        <div className="flex items-center gap-4">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-9 w-9 rounded-lg"
              >
                <User className="h-5 w-5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuItem>پروفایل</DropdownMenuItem>
              <DropdownMenuItem>خروج</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <Button
            variant="ghost"
            size="icon"
            className="h-9 w-9 rounded-lg"
          >
            <Bell className="h-5 w-5" />
          </Button>
        </div>

        <div className="flex items-center gap-2 flex-1 me-6">
          <Search className="h-5 w-5 text-muted-foreground" />
          <input
            type="text"
            placeholder="جستجو..."
            className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
        </div>

        <h1 className="text-xl font-bold text-foreground">پنل اپراتور</h1>
      </div>
    </header>
  )
}
