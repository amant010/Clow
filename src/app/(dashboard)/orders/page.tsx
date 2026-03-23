"use client"

import { Suspense, useEffect, useState } from "react"
import { useSession } from "next-auth/react"
import { useSearchParams } from "next/navigation"
import Link from "next/link"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { OrderStatusBadge } from "@/components/orders/order-status-badge"
import { formatCurrency, formatDate } from "@/lib/utils"
import { Plus, ShoppingCart, ArrowRight } from "lucide-react"

interface Order {
  id: string
  status: string
  totalAmount: number
  notes: string | null
  createdAt: string
  store: { name: string }
  vendor: { companyName: string }
  _count: { lineItems: number }
}

export default function OrdersPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <div className="h-8 w-48 bg-gray-100 rounded animate-pulse" />
          <div className="h-10 w-96 bg-gray-100 rounded animate-pulse" />
          <Card>
            <CardContent className="p-0">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="flex items-center gap-4 p-4 border-b last:border-0">
                  <div className="flex-1 space-y-2">
                    <div className="h-4 w-32 bg-gray-100 rounded animate-pulse" />
                    <div className="h-3 w-24 bg-gray-50 rounded animate-pulse" />
                  </div>
                  <div className="h-6 w-20 bg-gray-100 rounded-full animate-pulse" />
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      }
    >
      <OrdersContent />
    </Suspense>
  )
}

function OrdersContent() {
  const { data: session } = useSession()
  const searchParams = useSearchParams()
  const [orders, setOrders] = useState<Order[]>([])
  const [statusFilter, setStatusFilter] = useState(
    searchParams.get("status") || "all"
  )
  const [loading, setLoading] = useState(true)

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    fetchOrders()
  }, [statusFilter])

  async function fetchOrders() {
    setLoading(true)
    const params = new URLSearchParams()
    if (statusFilter !== "all") params.set("status", statusFilter)
    const storeId = searchParams.get("storeId")
    if (storeId) params.set("storeId", storeId)

    const res = await fetch(`/api/orders?${params}`)
    if (res.ok) {
      const data = await res.json()
      setOrders(data.orders)
    }
    setLoading(false)
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-gray-900">Orders</h2>
          <p className="text-gray-500 text-sm mt-1">
            {session?.user?.role === "VENDOR"
              ? "Manage your replenishment orders"
              : "Review and manage vendor orders"}
          </p>
        </div>
        {session?.user?.role === "VENDOR" && (
          <Link href="/orders/new">
            <Button className="gap-2 bg-indigo-600 hover:bg-indigo-700">
              <Plus className="h-4 w-4" /> New Order
            </Button>
          </Link>
        )}
      </div>

      <Tabs value={statusFilter} onValueChange={(v) => setStatusFilter(v)}>
        <TabsList className="bg-white border">
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="PENDING">Pending</TabsTrigger>
          <TabsTrigger value="APPROVED">Approved</TabsTrigger>
          <TabsTrigger value="REJECTED">Rejected</TabsTrigger>
          <TabsTrigger value="DELIVERED">Delivered</TabsTrigger>
        </TabsList>
      </Tabs>

      {loading ? (
        <Card>
          <CardContent className="p-0">
            <div className="space-y-0 divide-y">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="flex items-center gap-4 p-4">
                  <div className="flex-1 space-y-2">
                    <div className="h-4 w-36 bg-gray-100 rounded animate-pulse" />
                    <div className="h-3 w-24 bg-gray-50 rounded animate-pulse" />
                  </div>
                  <div className="h-6 w-16 bg-gray-100 rounded animate-pulse" />
                  <div className="h-6 w-20 bg-gray-100 rounded-full animate-pulse" />
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      ) : orders.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <div className="flex justify-center mb-4">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gray-100">
                <ShoppingCart className="h-8 w-8 text-gray-400" />
              </div>
            </div>
            <h3 className="text-lg font-semibold text-gray-900 mb-1">No orders found</h3>
            <p className="text-sm text-gray-500 max-w-sm mx-auto mb-4">
              {statusFilter !== "all"
                ? `No ${statusFilter.toLowerCase()} orders yet.`
                : "You haven't created any orders yet. Get started by creating your first order."}
            </p>
            {session?.user?.role === "VENDOR" && (
              <Link href="/orders/new">
                <Button className="gap-2 bg-indigo-600 hover:bg-indigo-700">
                  <Plus className="h-4 w-4" /> Create First Order
                </Button>
              </Link>
            )}
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-gray-50/50">
                    <TableHead className="hidden md:table-cell font-semibold">Order ID</TableHead>
                    <TableHead className="font-semibold">Store</TableHead>
                    {session?.user?.role === "STORE_OWNER" && (
                      <TableHead className="font-semibold">Vendor</TableHead>
                    )}
                    <TableHead className="hidden md:table-cell text-right font-semibold">Items</TableHead>
                    <TableHead className="text-right font-semibold">Total</TableHead>
                    <TableHead className="font-semibold">Status</TableHead>
                    <TableHead className="hidden md:table-cell font-semibold">Date</TableHead>
                    <TableHead></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {orders.map((order) => (
                    <TableRow key={order.id} className="group hover:bg-gray-50/80 transition-colors">
                      <TableCell className="font-mono text-sm text-gray-500 hidden md:table-cell">
                        {order.id.slice(0, 8)}...
                      </TableCell>
                      <TableCell className="font-medium">{order.store.name}</TableCell>
                      {session?.user?.role === "STORE_OWNER" && (
                        <TableCell>{order.vendor.companyName}</TableCell>
                      )}
                      <TableCell className="text-right hidden md:table-cell text-gray-600">
                        {order._count.lineItems}
                      </TableCell>
                      <TableCell className="text-right font-semibold">
                        {formatCurrency(order.totalAmount)}
                      </TableCell>
                      <TableCell>
                        <OrderStatusBadge status={order.status} />
                      </TableCell>
                      <TableCell className="text-sm text-gray-500 hidden md:table-cell">
                        {formatDate(order.createdAt)}
                      </TableCell>
                      <TableCell>
                        <Link href={`/orders/${order.id}`}>
                          <Button variant="ghost" size="sm" className="gap-1 opacity-60 group-hover:opacity-100 transition-opacity">
                            View <ArrowRight className="h-3.5 w-3.5" />
                          </Button>
                        </Link>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
