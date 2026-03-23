"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { StockLevelBadge } from "@/components/inventory/stock-level-badge"
import { formatCurrency } from "@/lib/utils"
import { toast } from "sonner"
import { ArrowLeft, ArrowRight, ShoppingCart, Loader2 } from "lucide-react"

interface Store {
  id: string
  name: string
}

interface InventoryItem {
  productId: string
  productName: string
  sku: string
  category: string | null
  unitCost: number
  currentQuantity: number
  lowStockThreshold: number
  isLowStock: boolean
}

interface LineItem {
  productId: string
  productName: string
  sku: string
  quantity: number
  unitCost: number
}

export default function NewOrderPage() {
  const router = useRouter()
  const [step, setStep] = useState(1)
  const [stores, setStores] = useState<Store[]>([])
  const [selectedStoreId, setSelectedStoreId] = useState("")
  const [inventory, setInventory] = useState<InventoryItem[]>([])
  const [lineItems, setLineItems] = useState<LineItem[]>([])
  const [notes, setNotes] = useState("")
  const [loading, setLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    fetch("/api/stores")
      .then((r) => r.json())
      .then(setStores)
  }, [])

  useEffect(() => {
    if (selectedStoreId) {
      setLoading(true)
      fetch(`/api/stores/${selectedStoreId}/inventory`)
        .then((r) => r.json())
        .then((data) => {
          setInventory(data.items)
          setLoading(false)
        })
    }
  }, [selectedStoreId])

  function toggleItem(item: InventoryItem) {
    const exists = lineItems.find((li) => li.productId === item.productId)
    if (exists) {
      setLineItems(lineItems.filter((li) => li.productId !== item.productId))
    } else {
      setLineItems([
        ...lineItems,
        {
          productId: item.productId,
          productName: item.productName,
          sku: item.sku,
          quantity: Math.max(item.lowStockThreshold - item.currentQuantity, 1),
          unitCost: item.unitCost,
        },
      ])
    }
  }

  function updateQuantity(productId: string, qty: number) {
    setLineItems(
      lineItems.map((li) =>
        li.productId === productId ? { ...li, quantity: Math.max(1, qty) } : li
      )
    )
  }

  const total = lineItems.reduce((sum, li) => sum + li.quantity * li.unitCost, 0)

  async function submitOrder() {
    setSubmitting(true)
    const res = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        storeId: selectedStoreId,
        notes: notes || undefined,
        lineItems: lineItems.map((li) => ({
          productId: li.productId,
          quantity: li.quantity,
        })),
      }),
    })

    if (res.ok) {
      const order = await res.json()
      toast.success("Order submitted!")
      router.push(`/orders/${order.id}`)
    } else {
      toast.error("Failed to submit order")
      setSubmitting(false)
    }
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h2 className="text-2xl font-bold">New Replenishment Order</h2>
        <p className="text-gray-500 text-sm mt-1">Step {step} of 3</p>
      </div>

      {/* Step indicators */}
      <div className="flex items-center gap-2">
        {[1, 2, 3].map((s) => (
          <div
            key={s}
            className={`h-2 flex-1 rounded-full ${
              s <= step ? "bg-gray-900" : "bg-gray-200"
            }`}
          />
        ))}
      </div>

      {/* Step 1: Select Store */}
      {step === 1 && (
        <Card>
          <CardHeader>
            <CardTitle>Select Store</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Select value={selectedStoreId} onValueChange={(v) => v && setSelectedStoreId(v)}>
              <SelectTrigger>
                <SelectValue placeholder="Choose a store" />
              </SelectTrigger>
              <SelectContent>
                {stores.map((store) => (
                  <SelectItem key={store.id} value={store.id}>
                    {store.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="flex justify-end">
              <Button
                onClick={() => setStep(2)}
                disabled={!selectedStoreId}
              >
                Next <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Step 2: Select Products */}
      {step === 2 && (
        <Card>
          <CardHeader>
            <CardTitle>Select Products ({lineItems.length} selected)</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="text-center py-8 text-gray-500">Loading inventory...</div>
            ) : (
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-8"></TableHead>
                      <TableHead>Product</TableHead>
                      <TableHead>SKU</TableHead>
                      <TableHead className="text-right">In Stock</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Order Qty</TableHead>
                      <TableHead className="text-right">Unit Cost</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {inventory.map((item) => {
                      const selected = lineItems.find((li) => li.productId === item.productId)
                      return (
                        <TableRow
                          key={item.productId}
                          className={selected ? "bg-blue-50" : ""}
                        >
                          <TableCell>
                            <input
                              type="checkbox"
                              checked={!!selected}
                              onChange={() => toggleItem(item)}
                              className="rounded"
                            />
                          </TableCell>
                          <TableCell className="font-medium">{item.productName}</TableCell>
                          <TableCell className="font-mono text-sm">{item.sku}</TableCell>
                          <TableCell className="text-right">{item.currentQuantity}</TableCell>
                          <TableCell>
                            <StockLevelBadge
                              quantity={item.currentQuantity}
                              threshold={item.lowStockThreshold}
                            />
                          </TableCell>
                          <TableCell className="text-right">
                            {selected ? (
                              <Input
                                type="number"
                                value={selected.quantity}
                                onChange={(e) =>
                                  updateQuantity(item.productId, parseInt(e.target.value) || 1)
                                }
                                className="w-20 h-8 text-sm ml-auto"
                                min={1}
                              />
                            ) : (
                              "—"
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            {formatCurrency(item.unitCost)}
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
            <div className="flex justify-between mt-4">
              <Button variant="outline" onClick={() => setStep(1)}>
                <ArrowLeft className="mr-2 h-4 w-4" /> Back
              </Button>
              <Button onClick={() => setStep(3)} disabled={lineItems.length === 0}>
                Review Order <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Step 3: Review & Submit */}
      {step === 3 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShoppingCart className="h-5 w-5" />
              Order Summary
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-gray-500">
              Store: <span className="font-medium text-gray-900">
                {stores.find((s) => s.id === selectedStoreId)?.name}
              </span>
            </p>

            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Product</TableHead>
                    <TableHead>SKU</TableHead>
                    <TableHead className="text-right">Qty</TableHead>
                    <TableHead className="text-right">Unit Cost</TableHead>
                    <TableHead className="text-right">Line Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {lineItems.map((li) => (
                    <TableRow key={li.productId}>
                      <TableCell className="font-medium">{li.productName}</TableCell>
                      <TableCell className="font-mono text-sm">{li.sku}</TableCell>
                      <TableCell className="text-right">{li.quantity}</TableCell>
                      <TableCell className="text-right">{formatCurrency(li.unitCost)}</TableCell>
                      <TableCell className="text-right font-medium">
                        {formatCurrency(li.quantity * li.unitCost)}
                      </TableCell>
                    </TableRow>
                  ))}
                  <TableRow>
                    <TableCell colSpan={4} className="text-right font-bold">
                      Total
                    </TableCell>
                    <TableCell className="text-right font-bold text-lg">
                      {formatCurrency(total)}
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </div>

            <div className="space-y-2">
              <Label htmlFor="notes">Notes (optional)</Label>
              <Input
                id="notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g., Please deliver by Friday"
              />
            </div>

            <div className="flex justify-between">
              <Button variant="outline" onClick={() => setStep(2)}>
                <ArrowLeft className="mr-2 h-4 w-4" /> Back
              </Button>
              <Button onClick={submitOrder} disabled={submitting}>
                {submitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Submitting...
                  </>
                ) : (
                  "Submit Order"
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
