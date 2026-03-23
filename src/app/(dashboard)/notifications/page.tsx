"use client"

import { useEffect, useState } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { formatDate } from "@/lib/utils"
import {
  AlertTriangle,
  ShoppingCart,
  CheckCircle,
  XCircle,
  Truck,
  Wifi,
  Bell,
  CheckCheck,
  Inbox,
} from "lucide-react"

interface Notification {
  id: string
  type: string
  title: string
  message: string
  read: boolean
  createdAt: string
}

const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  LOW_STOCK: AlertTriangle,
  ORDER_SUBMITTED: ShoppingCart,
  ORDER_APPROVED: CheckCircle,
  ORDER_REJECTED: XCircle,
  ORDER_DELIVERED: Truck,
  POS_CONNECTED: Wifi,
}

const iconColorMap: Record<string, string> = {
  LOW_STOCK: "bg-amber-50 text-amber-600",
  ORDER_SUBMITTED: "bg-indigo-50 text-indigo-600",
  ORDER_APPROVED: "bg-emerald-50 text-emerald-600",
  ORDER_REJECTED: "bg-rose-50 text-rose-600",
  ORDER_DELIVERED: "bg-violet-50 text-violet-600",
  POS_CONNECTED: "bg-sky-50 text-sky-600",
}

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchNotifications()
  }, [])

  async function fetchNotifications() {
    const res = await fetch("/api/notifications?limit=50")
    if (res.ok) {
      const data = await res.json()
      setNotifications(data.notifications)
    }
    setLoading(false)
  }

  async function markAsRead(id: string) {
    await fetch(`/api/notifications/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ read: true }),
    })
    fetchNotifications()
  }

  async function markAllAsRead() {
    const unread = notifications.filter((n) => !n.read)
    await Promise.all(
      unread.map((n) =>
        fetch(`/api/notifications/${n.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ read: true }),
        })
      )
    )
    fetchNotifications()
  }

  const unreadCount = notifications.filter((n) => !n.read).length

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-40 animate-pulse rounded bg-gray-100" />
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <Card key={i} className="animate-pulse">
              <CardContent className="flex items-center gap-4 py-4">
                <div className="h-10 w-10 rounded-xl bg-gray-100" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-40 bg-gray-100 rounded" />
                  <div className="h-3 w-64 bg-gray-50 rounded" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-gray-900">Notifications</h2>
          {unreadCount > 0 && (
            <p className="text-sm text-gray-500 mt-1">
              {unreadCount} unread notification{unreadCount !== 1 ? "s" : ""}
            </p>
          )}
        </div>
        {unreadCount > 0 && (
          <Button variant="outline" size="sm" onClick={markAllAsRead} className="gap-2">
            <CheckCheck className="h-4 w-4" />
            Mark all as read
          </Button>
        )}
      </div>

      {notifications.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <div className="flex justify-center mb-4">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gray-100">
                <Inbox className="h-8 w-8 text-gray-400" />
              </div>
            </div>
            <h3 className="text-lg font-semibold text-gray-900 mb-1">All caught up!</h3>
            <p className="text-sm text-gray-500">No notifications yet. We&apos;ll let you know when something happens.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {notifications.map((n) => {
            const Icon = iconMap[n.type] || Bell
            const colorClass = iconColorMap[n.type] || "bg-gray-50 text-gray-600"
            return (
              <Card
                key={n.id}
                className={`cursor-pointer transition-all duration-200 hover:shadow-sm ${
                  !n.read ? "bg-indigo-50/30 border-indigo-200/50 hover:bg-indigo-50/50" : "hover:bg-gray-50"
                }`}
                onClick={() => !n.read && markAsRead(n.id)}
              >
                <CardContent className="flex items-start gap-3 py-3.5 px-4">
                  <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${colorClass}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-sm text-gray-900">{n.title}</span>
                      {!n.read && (
                        <span className="flex h-2 w-2 rounded-full bg-indigo-500" />
                      )}
                    </div>
                    <p className="text-sm text-gray-600 mt-0.5">{n.message}</p>
                    <p className="text-xs text-gray-400 mt-1.5">{formatDate(n.createdAt)}</p>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
