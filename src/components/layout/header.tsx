"use client"

import { usePathname } from "next/navigation"
import { UserMenu } from "./user-menu"
import { MobileNav } from "./mobile-nav"
import { NotificationBell } from "@/components/notifications/notification-bell"

const pageTitles: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/inventory": "Inventory",
  "/stores": "Stores",
  "/orders": "Orders",
  "/orders/new": "New Order",
  "/notifications": "Notifications",
  "/settings": "Settings",
}

export function Header() {
  const pathname = usePathname()
  const title = pageTitles[pathname] || ""

  return (
    <header className="sticky top-0 z-40 bg-white/80 backdrop-blur-xl border-b border-gray-100">
      <div className="flex items-center justify-between h-16 px-4 md:px-6">
        <div className="flex items-center gap-4">
          <MobileNav />
          {title && (
            <h1 className="text-lg font-semibold text-gray-900 hidden md:block">{title}</h1>
          )}
        </div>
        <div className="flex items-center gap-2">
          <NotificationBell />
          <div className="w-px h-6 bg-gray-200 mx-1" />
          <UserMenu />
        </div>
      </div>
    </header>
  )
}
