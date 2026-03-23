"use client"

import { useEffect, useState } from "react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { RevenueChart } from "./charts/revenue-chart"
import { OrderStatusChart } from "./charts/order-status-chart"
import { WeeklyVolumeChart } from "./charts/weekly-volume-chart"
import { InventoryHealthChart } from "./charts/inventory-health-chart"
import { TrendingUp, PieChart, BarChart3, Activity } from "lucide-react"

interface AnalyticsData {
  monthlyRevenue?: { month: string; revenue: number; orders: number }[]
  orderStatusDistribution?: { name: string; value: number; color: string }[]
  weeklyVolume?: { week: string; orders: number; revenue: number }[]
  inventoryByCategory?: { name: string; total: number; lowStock: number }[]
  storeRevenue?: { name: string; revenue: number }[]
  inventoryHealth?: { name: string; inStock: number; low: number; out: number }[]
}

export function DashboardCharts({ role }: { role: string }) {
  const [data, setData] = useState<AnalyticsData | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch("/api/dashboard/analytics")
      .then((res) => res.json())
      .then(setData)
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [])

  if (loading) {
    return (
      <div className="grid gap-6 md:grid-cols-2">
        {[1, 2, 3, 4].map((i) => (
          <Card key={i} className="animate-pulse">
            <CardHeader>
              <div className="h-4 w-32 bg-gray-200 rounded" />
              <div className="h-3 w-48 bg-gray-100 rounded mt-1" />
            </CardHeader>
            <CardContent>
              <div className="h-[280px] bg-gray-50 rounded-lg" />
            </CardContent>
          </Card>
        ))}
      </div>
    )
  }

  if (!data) return null

  return (
    <div className="grid gap-6 md:grid-cols-2">
      {/* Revenue Trend */}
      {data.monthlyRevenue && (
        <Card className="md:col-span-2">
          <CardHeader className="flex flex-row items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50">
              <TrendingUp className="h-5 w-5 text-indigo-600" />
            </div>
            <div>
              <CardTitle className="text-base">Revenue Trend</CardTitle>
              <CardDescription>Monthly order revenue over the last 6 months</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <RevenueChart data={data.monthlyRevenue} />
          </CardContent>
        </Card>
      )}

      {/* Order Status Distribution */}
      {data.orderStatusDistribution && (
        <Card>
          <CardHeader className="flex flex-row items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50">
              <PieChart className="h-5 w-5 text-amber-600" />
            </div>
            <div>
              <CardTitle className="text-base">Order Status</CardTitle>
              <CardDescription>Distribution across all statuses</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <OrderStatusChart data={data.orderStatusDistribution} />
          </CardContent>
        </Card>
      )}

      {/* Weekly Order Volume */}
      {data.weeklyVolume && (
        <Card>
          <CardHeader className="flex flex-row items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50">
              <BarChart3 className="h-5 w-5 text-violet-600" />
            </div>
            <div>
              <CardTitle className="text-base">Weekly Volume</CardTitle>
              <CardDescription>Order count over the last 4 weeks</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <WeeklyVolumeChart data={data.weeklyVolume} />
          </CardContent>
        </Card>
      )}

      {/* Inventory Health (Owner) or Inventory by Category (Vendor) */}
      {role === "STORE_OWNER" && data.inventoryHealth && data.inventoryHealth.length > 0 && (
        <Card className="md:col-span-2">
          <CardHeader className="flex flex-row items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50">
              <Activity className="h-5 w-5 text-emerald-600" />
            </div>
            <div>
              <CardTitle className="text-base">Inventory Health</CardTitle>
              <CardDescription>Stock status across your stores</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <InventoryHealthChart data={data.inventoryHealth} />
          </CardContent>
        </Card>
      )}

      {role === "VENDOR" && data.inventoryByCategory && data.inventoryByCategory.length > 0 && (
        <Card className="md:col-span-2">
          <CardHeader className="flex flex-row items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50">
              <Activity className="h-5 w-5 text-emerald-600" />
            </div>
            <div>
              <CardTitle className="text-base">Inventory by Category</CardTitle>
              <CardDescription>Stock distribution across product categories</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {data.inventoryByCategory.map((cat) => (
                <div key={cat.name} className="flex items-center gap-3">
                  <span className="text-sm text-gray-600 w-28 truncate">{cat.name}</span>
                  <div className="flex-1 h-6 bg-gray-100 rounded-full overflow-hidden relative">
                    <div
                      className="h-full bg-gradient-to-r from-indigo-500 to-violet-500 rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.min(100, (cat.total / Math.max(...data.inventoryByCategory!.map((c) => c.total))) * 100)}%`,
                      }}
                    />
                    <span className="absolute inset-0 flex items-center justify-center text-xs font-medium text-gray-700">
                      {cat.total} units {cat.lowStock > 0 ? `(${cat.lowStock} low)` : ""}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
