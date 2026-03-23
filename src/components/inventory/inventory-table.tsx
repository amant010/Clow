"use client"

import { useState } from "react"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { StockLevelBadge } from "./stock-level-badge"
import { StockAdjustmentDialog } from "./stock-adjustment-dialog"
import { formatCurrency } from "@/lib/utils"
import { toast } from "sonner"
import { Pencil, Check, X, PlusCircle, History } from "lucide-react"

interface InventoryItem {
  productId: string
  productName: string
  sku: string
  category: string | null
  brand: string | null
  unitCost: number
  storeId: string
  storeName: string
  currentQuantity: number
  lowStockThreshold: number
  isLowStock: boolean
  isOutOfStock: boolean
}

interface InventoryTableProps {
  items: InventoryItem[]
  onRefresh: () => void
}

export function InventoryTable({ items, onRefresh }: InventoryTableProps) {
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editValue, setEditValue] = useState("")
  const [adjustingItem, setAdjustingItem] = useState<InventoryItem | null>(null)

  async function saveThreshold(productId: string) {
    const threshold = parseInt(editValue)
    if (isNaN(threshold) || threshold < 0) {
      toast.error("Invalid threshold value")
      return
    }

    const res = await fetch(`/api/inventory/${productId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lowStockThreshold: threshold }),
    })

    if (res.ok) {
      toast.success("Threshold updated")
      setEditingId(null)
      onRefresh()
    } else {
      toast.error("Failed to update threshold")
    }
  }

  if (items.length === 0) {
    return (
      <div className="text-center py-12 text-gray-500">
        <p>No inventory items found</p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {adjustingItem && (
        <StockAdjustmentDialog
          productId={adjustingItem.productId}
          productName={adjustingItem.productName}
          currentQuantity={adjustingItem.currentQuantity}
          onComplete={() => {
            setAdjustingItem(null)
            toast.success("Stock adjustment recorded")
            onRefresh()
          }}
          onCancel={() => setAdjustingItem(null)}
        />
      )}

      <div className="rounded-md border overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="hidden md:table-cell">SKU</TableHead>
              <TableHead>Product</TableHead>
              <TableHead className="hidden md:table-cell">Store</TableHead>
              <TableHead className="hidden lg:table-cell">Category</TableHead>
              <TableHead className="text-right">Qty</TableHead>
              <TableHead className="text-right">Threshold</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="hidden md:table-cell text-right">Unit Cost</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((item) => (
              <TableRow key={`${item.productId}-${item.storeId}`} className="group">
                <TableCell className="font-mono text-sm hidden md:table-cell">{item.sku}</TableCell>
                <TableCell className="font-medium">{item.productName}</TableCell>
                <TableCell className="hidden md:table-cell">{item.storeName}</TableCell>
                <TableCell className="hidden lg:table-cell">{item.category || "—"}</TableCell>
                <TableCell className="text-right font-medium">{item.currentQuantity}</TableCell>
                <TableCell className="text-right">
                  {editingId === item.productId ? (
                    <div className="flex items-center justify-end gap-1">
                      <Input
                        type="number"
                        value={editValue}
                        onChange={(e) => setEditValue(e.target.value)}
                        className="w-16 h-7 text-sm"
                        min={0}
                      />
                      <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => saveThreshold(item.productId)}>
                        <Check className="h-3 w-3" />
                      </Button>
                      <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setEditingId(null)}>
                        <X className="h-3 w-3" />
                      </Button>
                    </div>
                  ) : (
                    item.lowStockThreshold
                  )}
                </TableCell>
                <TableCell>
                  <StockLevelBadge quantity={item.currentQuantity} threshold={item.lowStockThreshold} />
                </TableCell>
                <TableCell className="text-right hidden md:table-cell">{formatCurrency(item.unitCost)}</TableCell>
                <TableCell>
                  <div className="flex items-center gap-1">
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7"
                      title="Adjust stock"
                      onClick={() => setAdjustingItem(item)}
                    >
                      <PlusCircle className="h-3.5 w-3.5" />
                    </Button>
                    {editingId !== item.productId && (
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7"
                        title="Edit threshold"
                        onClick={() => {
                          setEditingId(item.productId)
                          setEditValue(String(item.lowStockThreshold))
                        }}
                      >
                        <Pencil className="h-3 w-3" />
                      </Button>
                    )}
                    <a href={`/inventory/${item.productId}/history`}>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7"
                        title="View history"
                      >
                        <History className="h-3 w-3" />
                      </Button>
                    </a>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
