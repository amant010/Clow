import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { redirect } from "next/navigation"
import { StatsCard } from "@/components/dashboard/stats-card"
import { DashboardCharts } from "@/components/dashboard/dashboard-charts"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { OrderStatusBadge } from "@/components/orders/order-status-badge"
import { StockLevelBadge } from "@/components/inventory/stock-level-badge"
import { formatCurrency, formatDate } from "@/lib/utils"
import {
  Store,
  ShoppingCart,
  AlertTriangle,
  Users,
  Wifi,
  DollarSign,
  ArrowRight,
  Package,
  Clock,
} from "lucide-react"
import Link from "next/link"
import { Button } from "@/components/ui/button"

export default async function DashboardPage() {
  const session = await auth()
  if (!session) redirect("/login")

  if (session.user.role === "VENDOR") {
    return <VendorDashboard userId={session.user.id} userName={session.user.name || "there"} />
  }

  return <OwnerDashboard userId={session.user.id} userName={session.user.name || "there"} />
}

async function VendorDashboard({ userId, userName }: { userId: string; userName: string }) {
  const vendor = await prisma.vendor.findUnique({ where: { userId } })
  if (!vendor) return <div>Vendor profile not found</div>

  const [storeCount, assignments] = await Promise.all([
    prisma.vendorStoreAssignment.count({ where: { vendorId: vendor.id } }),
    prisma.vendorStoreAssignment.findMany({
      where: { vendorId: vendor.id },
      select: { storeId: true },
    }),
  ])

  const storeIds = assignments.map((a) => a.storeId)

  const products = await prisma.product.findMany({
    where: { storeId: { in: storeIds } },
    include: {
      inventorySnapshots: { orderBy: { snapshotAt: "desc" }, take: 1 },
      store: { select: { name: true } },
    },
  })

  const lowStockItems = products
    .map((p) => {
      const snap = p.inventorySnapshots[0]
      return {
        id: p.id,
        name: p.name,
        sku: p.sku,
        storeName: p.store.name,
        quantity: snap?.quantity ?? 0,
        threshold: snap?.lowStockThreshold ?? 10,
      }
    })
    .filter((p) => p.quantity <= p.threshold)
    .sort((a, b) => a.quantity - b.quantity)
    .slice(0, 6)

  const pendingOrders = await prisma.order.count({
    where: { vendorId: vendor.id, status: "PENDING" },
  })

  const monthlyOrders = await prisma.order.findMany({
    where: {
      vendorId: vendor.id,
      createdAt: {
        gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
      },
    },
    select: { totalAmount: true },
  })

  const monthlyTotal = monthlyOrders.reduce((sum, o) => sum + o.totalAmount, 0)

  const greeting = getGreeting()

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-gray-900">
          {greeting}, {userName.split(" ")[0]}
        </h2>
        <p className="text-gray-500 text-sm mt-1">
          Here&apos;s what&apos;s happening across your stores today.
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatsCard
          title="Assigned Stores"
          value={storeCount}
          icon={<Store className="h-5 w-5" />}
          accent="indigo"
        />
        <StatsCard
          title="Low Stock Items"
          value={lowStockItems.length}
          icon={<AlertTriangle className="h-5 w-5" />}
          description="Items below threshold"
          accent="amber"
        />
        <StatsCard
          title="Pending Orders"
          value={pendingOrders}
          icon={<ShoppingCart className="h-5 w-5" />}
          accent="violet"
        />
        <StatsCard
          title="Monthly Revenue"
          value={formatCurrency(monthlyTotal)}
          icon={<DollarSign className="h-5 w-5" />}
          accent="emerald"
        />
      </div>

      {/* Charts Section */}
      <DashboardCharts role="VENDOR" />

      {/* Low Stock Items */}
      {lowStockItems.length > 0 && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50">
                <AlertTriangle className="h-5 w-5 text-amber-600" />
              </div>
              <div>
                <CardTitle className="text-base">Low Stock Alerts</CardTitle>
                <CardDescription>Items that need restocking soon</CardDescription>
              </div>
            </div>
            <Link href="/inventory?stockLevel=low">
              <Button variant="ghost" size="sm" className="gap-1">
                View all <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {lowStockItems.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between p-3 rounded-xl bg-gray-50/80 hover:bg-gray-100/80 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white shadow-sm">
                      <Package className="h-4 w-4 text-gray-400" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-900">{item.name}</p>
                      <p className="text-xs text-gray-500">
                        {item.storeName} &middot; {item.sku}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-mono font-medium text-gray-700">
                      {item.quantity} left
                    </span>
                    <StockLevelBadge quantity={item.quantity} threshold={item.threshold} />
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Quick Actions */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Link href="/orders/new" className="group">
          <Card className="hover:shadow-md transition-all duration-300 hover:-translate-y-0.5 h-full">
            <CardContent className="pt-5 flex items-center gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-indigo-50 group-hover:bg-indigo-100 transition-colors">
                <ShoppingCart className="h-6 w-6 text-indigo-600" />
              </div>
              <div>
                <p className="font-semibold text-gray-900">New Order</p>
                <p className="text-sm text-gray-500">Create a replenishment order</p>
              </div>
            </CardContent>
          </Card>
        </Link>
        <Link href="/inventory" className="group">
          <Card className="hover:shadow-md transition-all duration-300 hover:-translate-y-0.5 h-full">
            <CardContent className="pt-5 flex items-center gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-50 group-hover:bg-emerald-100 transition-colors">
                <Package className="h-6 w-6 text-emerald-600" />
              </div>
              <div>
                <p className="font-semibold text-gray-900">Inventory</p>
                <p className="text-sm text-gray-500">Check stock levels</p>
              </div>
            </CardContent>
          </Card>
        </Link>
        <Link href="/stores" className="group">
          <Card className="hover:shadow-md transition-all duration-300 hover:-translate-y-0.5 h-full">
            <CardContent className="pt-5 flex items-center gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-violet-50 group-hover:bg-violet-100 transition-colors">
                <Store className="h-6 w-6 text-violet-600" />
              </div>
              <div>
                <p className="font-semibold text-gray-900">Stores</p>
                <p className="text-sm text-gray-500">View assigned stores</p>
              </div>
            </CardContent>
          </Card>
        </Link>
      </div>
    </div>
  )
}

async function OwnerDashboard({ userId, userName }: { userId: string; userName: string }) {
  const stores = await prisma.store.findMany({
    where: { ownerId: userId },
    select: { id: true, posConnected: true, name: true },
  })

  const storeIds = stores.map((s) => s.id)
  const connectedCount = stores.filter((s) => s.posConnected).length

  const [pendingOrders, vendorCount, recentOrders, totalProducts] = await Promise.all([
    prisma.order.count({
      where: { storeId: { in: storeIds }, status: "PENDING" },
    }),
    prisma.vendorStoreAssignment.findMany({
      where: { storeId: { in: storeIds } },
      select: { vendorId: true },
      distinct: ["vendorId"],
    }),
    prisma.order.findMany({
      where: { storeId: { in: storeIds } },
      include: {
        store: { select: { name: true } },
        vendor: { select: { companyName: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
    prisma.product.count({
      where: { storeId: { in: storeIds } },
    }),
  ])

  const greeting = getGreeting()

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-gray-900">
          {greeting}, {userName.split(" ")[0]}
        </h2>
        <p className="text-gray-500 text-sm mt-1">
          Here&apos;s what&apos;s happening across your stores today.
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatsCard
          title="My Stores"
          value={stores.length}
          icon={<Store className="h-5 w-5" />}
          accent="indigo"
        />
        <StatsCard
          title="Pending Orders"
          value={pendingOrders}
          icon={<ShoppingCart className="h-5 w-5" />}
          description="Orders awaiting review"
          accent="amber"
        />
        <StatsCard
          title="POS Connected"
          value={`${connectedCount}/${stores.length}`}
          icon={<Wifi className="h-5 w-5" />}
          accent="emerald"
        />
        <StatsCard
          title="Active Vendors"
          value={vendorCount.length}
          icon={<Users className="h-5 w-5" />}
          accent="violet"
        />
      </div>

      {/* Charts Section */}
      <DashboardCharts role="STORE_OWNER" />

      {/* Recent Orders */}
      {recentOrders.length > 0 && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50">
                <Clock className="h-5 w-5 text-violet-600" />
              </div>
              <div>
                <CardTitle className="text-base">Recent Orders</CardTitle>
                <CardDescription>Latest activity across your stores</CardDescription>
              </div>
            </div>
            <Link href="/orders">
              <Button variant="ghost" size="sm" className="gap-1">
                View all <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {recentOrders.map((order) => (
                <Link
                  key={order.id}
                  href={`/orders/${order.id}`}
                  className="flex items-center justify-between p-3 rounded-xl hover:bg-gray-50 transition-colors group"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gray-100 group-hover:bg-white group-hover:shadow-sm transition-all">
                      <ShoppingCart className="h-4 w-4 text-gray-500" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-900">
                        {order.vendor.companyName}
                      </p>
                      <p className="text-xs text-gray-500">
                        {order.store.name} &middot; {formatDate(order.createdAt)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-medium text-gray-900">
                      {formatCurrency(order.totalAmount)}
                    </span>
                    <OrderStatusBadge status={order.status} />
                  </div>
                </Link>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Quick Actions */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Link href="/stores" className="group">
          <Card className="hover:shadow-md transition-all duration-300 hover:-translate-y-0.5 h-full">
            <CardContent className="pt-5 flex items-center gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-indigo-50 group-hover:bg-indigo-100 transition-colors">
                <Store className="h-6 w-6 text-indigo-600" />
              </div>
              <div>
                <p className="font-semibold text-gray-900">Manage Stores</p>
                <p className="text-sm text-gray-500">View and manage locations</p>
              </div>
            </CardContent>
          </Card>
        </Link>
        <Link href="/inventory" className="group">
          <Card className="hover:shadow-md transition-all duration-300 hover:-translate-y-0.5 h-full">
            <CardContent className="pt-5 flex items-center gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-50 group-hover:bg-emerald-100 transition-colors">
                <Package className="h-6 w-6 text-emerald-600" />
              </div>
              <div>
                <p className="font-semibold text-gray-900">Inventory</p>
                <p className="text-sm text-gray-500">Monitor stock levels</p>
              </div>
            </CardContent>
          </Card>
        </Link>
        <Link href="/orders?status=PENDING" className="group">
          <Card className="hover:shadow-md transition-all duration-300 hover:-translate-y-0.5 h-full">
            <CardContent className="pt-5 flex items-center gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-amber-50 group-hover:bg-amber-100 transition-colors">
                <ShoppingCart className="h-6 w-6 text-amber-600" />
              </div>
              <div>
                <p className="font-semibold text-gray-900">Review Orders</p>
                <p className="text-sm text-gray-500">{pendingOrders} orders pending</p>
              </div>
            </CardContent>
          </Card>
        </Link>
      </div>
    </div>
  )
}

function getGreeting() {
  const hour = new Date().getHours()
  if (hour < 12) return "Good morning"
  if (hour < 17) return "Good afternoon"
  return "Good evening"
}
