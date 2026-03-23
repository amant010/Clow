"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useSession } from "next-auth/react"
import { cn } from "@/lib/utils"
import { VENDOR_NAV_ITEMS, OWNER_NAV_ITEMS } from "@/lib/constants"
import {
  LayoutDashboard,
  Package,
  Store,
  ShoppingCart,
  Bell,
  Settings,
  Boxes,
} from "lucide-react"

const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  LayoutDashboard,
  Package,
  Store,
  ShoppingCart,
  Bell,
  Settings,
}

export function Sidebar() {
  const pathname = usePathname()
  const { data: session } = useSession()

  const navItems =
    session?.user?.role === "VENDOR" ? VENDOR_NAV_ITEMS : OWNER_NAV_ITEMS

  return (
    <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-gradient-to-b from-gray-900 via-gray-900 to-gray-950">
      <div className="flex-1 flex flex-col min-h-0">
        {/* Logo / Branding */}
        <div className="flex items-center h-16 px-6 border-b border-white/5">
          <Link href="/dashboard" className="flex items-center gap-2.5 group">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 shadow-lg shadow-indigo-600/30 group-hover:shadow-indigo-600/50 transition-shadow">
              <Boxes className="h-4.5 w-4.5 text-white" />
            </div>
            <span className="text-lg font-bold text-white tracking-tight">
              ShelfLink
            </span>
          </Link>
        </div>

        {/* Role indicator */}
        <div className="px-5 py-3">
          <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white/5">
            <div className={cn(
              "w-2 h-2 rounded-full",
              session?.user?.role === "VENDOR" ? "bg-indigo-400" : "bg-emerald-400"
            )} />
            <span className="text-xs font-medium text-gray-400">
              {session?.user?.role === "VENDOR" ? "Vendor" : "Store Owner"}
            </span>
          </div>
        </div>

        {/* Navigation */}
        <nav className="mt-1 flex-1 px-3 space-y-1">
          <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-gray-500">
            Menu
          </p>
          {navItems.map((item) => {
            const Icon = iconMap[item.icon]
            const isActive = pathname === item.href || pathname.startsWith(item.href + "/")
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 relative group",
                  isActive
                    ? "bg-white/10 text-white shadow-sm"
                    : "text-gray-400 hover:bg-white/5 hover:text-gray-200"
                )}
              >
                {isActive && (
                  <div className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 bg-indigo-500 rounded-r-full" />
                )}
                {Icon && (
                  <Icon
                    className={cn(
                      "h-[18px] w-[18px] transition-colors",
                      isActive ? "text-indigo-400" : "text-gray-500 group-hover:text-gray-400"
                    )}
                  />
                )}
                {item.label}
              </Link>
            )
          })}
        </nav>

        {/* Footer */}
        <div className="p-4 border-t border-white/5">
          <div className="flex items-center gap-3 px-3 py-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-500 text-white text-xs font-bold">
              {session?.user?.name?.charAt(0)?.toUpperCase() || "U"}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-gray-200 truncate">
                {session?.user?.name || "User"}
              </p>
              <p className="text-xs text-gray-500 truncate">
                {session?.user?.company || ""}
              </p>
            </div>
          </div>
        </div>
      </div>
    </aside>
  )
}
