"use client"

import { useEffect, useState } from "react"
import { useParams } from "next/navigation"
import { useSession } from "next-auth/react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { OrderStatusBadge } from "@/components/orders/order-status-badge"
import { formatCurrency, formatDate } from "@/lib/utils"
import { toast } from "sonner"
import { ArrowLeft, CheckCircle, XCircle, Truck, Loader2 } from "lucide-react"
import Link from "next/link"

interface LineItem {
  id: string
  quantity: number
  unitCost: number
  lineTotal: number
  product: { name: string; sku: string; category: string | null }
}

interface Order {
  id: string
  status: string
  totalAmount: number
  notes: string | null
  createdAt: string
  updatedAt: string
  store: { id: string; name: string; ownerId: string }
  vendor: { companyName: string; user: { name: string; email: string; id: string } }
  lineItems: LineItem[]
}

export default function OrderDetailPage() {
  const params = useParams()
  const { data: session } = useSession()
  const [order, setOrder] = useState<Order | null>(null)
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState("")

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    fetchOrder()
  }, [params.orderId])

  async function fetchOrder() {
    const res = await fetch(`/api/orders/${params.orderId}`)
    if (res.ok) {
      setOrder(await res.json())
    }
    setLoading(false)
  }

  async function updateStatus(status: string) {
    setActionLoading(status)
    const res = await fetch(`/api/orders/${params.orderId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    })

    if (res.ok) {
      toast.success(`Order ${status.toLowerCase()}`)
      fetchOrder()
    } else {
      const data = await res.json()
      toast.error(data.error || "Action failed")
    }
    setActionLoading("")
  }

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="h-4 w-32 animate-pulse rounded bg-gray-100" />
        <div className="h-8 w-48 animate-pulse rounded bg-gray-100" />
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="h-24 animate-pulse rounded-lg border bg-gray-50" />
          <div className="h-24 animate-pulse rounded-lg border bg-gray-50" />
        </div>
        <div className="rounded-lg border p-6 space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-10 w-full animate-pulse rounded bg-gray-100" />
          ))}
        </div>
      </div>
    )
  }

  if (!order) {
    return <div className="text-center py-12 text-gray-500">Order not found</div>
  }

  const isOwner = session?.user?.role === "STORE_OWNER"

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <Link href="/orders" className="inline-flex items-center text-sm text-gray-500 hover:text-gray-900">
        <ArrowLeft className="mr-1 h-4 w-4" /> Back to Orders
      </Link>

      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Order Details</h2>
          <p className="text-sm text-gray-500 font-mono mt-1">ID: {order.id}</p>
        </div>
        <OrderStatusBadge status={order.status} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-gray-500">Store</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-medium">{order.store.name}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-gray-500">Vendor</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-medium">{order.vendor.companyName}</p>
            <p className="text-sm text-gray-500">{order.vendor.user.name}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Line Items</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product</TableHead>
                  <TableHead className="hidden md:table-cell">SKU</TableHead>
                  <TableHead className="text-right">Qty</TableHead>
                  <TableHead className="text-right">Unit Cost</TableHead>
                  <TableHead className="text-right">Line Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {order.lineItems.map((li) => (
                  <TableRow key={li.id}>
                    <TableCell className="font-medium">{li.product.name}</TableCell>
                    <TableCell className="font-mono text-sm hidden md:table-cell">{li.product.sku}</TableCell>
                    <TableCell className="text-right">{li.quantity}</TableCell>
                    <TableCell className="text-right">{formatCurrency(li.unitCost)}</TableCell>
                    <TableCell className="text-right font-medium">
                      {formatCurrency(li.lineTotal)}
                    </TableCell>
                  </TableRow>
                ))}
                <TableRow>
                  <TableCell colSpan={4} className="text-right font-bold">
                    Total
                  </TableCell>
                  <TableCell className="text-right font-bold text-lg">
                    {formatCurrency(order.totalAmount)}
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {order.notes && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-gray-500">Notes</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm">{order.notes}</p>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm text-gray-500">Timeline</CardTitle>
        </CardHeader>
        <CardContent className="text-sm space-y-1">
          <p>Created: {formatDate(order.createdAt)}</p>
          <p>Last Updated: {formatDate(order.updatedAt)}</p>
        </CardContent>
      </Card>

      {/* Actions */}
      {isOwner && order.status === "PENDING" && (
        <div className="flex gap-3">
          <Button
            onClick={() => updateStatus("APPROVED")}
            disabled={!!actionLoading}
            className="bg-green-600 hover:bg-green-700"
          >
            {actionLoading === "APPROVED" ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <CheckCircle className="mr-2 h-4 w-4" />
            )}
            Approve
          </Button>
          <Button
            variant="destructive"
            onClick={() => updateStatus("REJECTED")}
            disabled={!!actionLoading}
          >
            {actionLoading === "REJECTED" ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <XCircle className="mr-2 h-4 w-4" />
            )}
            Reject
          </Button>
        </div>
      )}

      {order.status === "APPROVED" && (
        <Button
          onClick={() => updateStatus("DELIVERED")}
          disabled={!!actionLoading}
        >
          {actionLoading === "DELIVERED" ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Truck className="mr-2 h-4 w-4" />
          )}
          Mark as Delivered
        </Button>
      )}
    </div>
  )
}
