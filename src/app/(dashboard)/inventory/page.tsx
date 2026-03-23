"use client"

import { useEffect, useState, useCallback } from "react"
import { InventoryTable } from "@/components/inventory/inventory-table"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { Search, AlertTriangle, Package, BoxIcon } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"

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

export default function InventoryPage() {
  const [items, setItems] = useState<InventoryItem[]>([])
  const [totalCount, setTotalCount] = useState(0)
  const [lowStockCount, setLowStockCount] = useState(0)
  const [stockFilter, setStockFilter] = useState("all")
  const [search, setSearch] = useState("")
  const [loading, setLoading] = useState(true)

  const fetchInventory = useCallback(async () => {
    setLoading(true)
    const params = new URLSearchParams()
    if (stockFilter !== "all") params.set("stockLevel", stockFilter)
    if (search) params.set("search", search)

    const res = await fetch(`/api/inventory?${params}`)
    if (res.ok) {
      const data = await res.json()
      setItems(data.items)
      setTotalCount(data.totalCount)
      setLowStockCount(data.lowStockCount)
    }
    setLoading(false)
  }, [stockFilter, search])

  useEffect(() => {
    fetchInventory()
  }, [fetchInventory])

  useEffect(() => {
    const timer = setTimeout(fetchInventory, 300)
    return () => clearTimeout(timer)
  }, [search, fetchInventory])

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-gray-900">Inventory</h2>
        <p className="text-gray-500 text-sm mt-1">Monitor stock levels across all your stores</p>
      </div>

      {/* Stats pills */}
      <div className="flex flex-wrap gap-3">
        <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-white shadow-soft border border-gray-100">
          <Package className="h-4 w-4 text-indigo-500" />
          <span className="text-sm font-medium text-gray-700">{totalCount} total items</span>
        </div>
        {lowStockCount > 0 && (
          <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-amber-50 border border-amber-200">
            <AlertTriangle className="h-4 w-4 text-amber-600" />
            <span className="text-sm font-medium text-amber-700">{lowStockCount} low stock</span>
          </div>
        )}
      </div>

      {/* Search and filter */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input
            placeholder="Search by name, SKU, or brand..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 bg-white"
          />
        </div>
        <Select value={stockFilter} onValueChange={(v) => v && setStockFilter(v)}>
          <SelectTrigger className="w-[160px] bg-white">
            <SelectValue placeholder="Stock level" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Items</SelectItem>
            <SelectItem value="low">Low Stock</SelectItem>
            <SelectItem value="out">Out of Stock</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {loading ? (
        <Card>
          <CardContent className="p-0">
            <div className="space-y-0 divide-y">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="flex items-center gap-4 p-4">
                  <div className="h-10 w-10 rounded-lg bg-gray-100 animate-pulse" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 w-36 bg-gray-100 rounded animate-pulse" />
                    <div className="h-3 w-24 bg-gray-50 rounded animate-pulse" />
                  </div>
                  <div className="h-6 w-20 bg-gray-100 rounded-full animate-pulse" />
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      ) : items.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <div className="flex justify-center mb-4">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gray-100">
                <BoxIcon className="h-8 w-8 text-gray-400" />
              </div>
            </div>
            <h3 className="text-lg font-semibold text-gray-900 mb-1">No items found</h3>
            <p className="text-sm text-gray-500 max-w-sm mx-auto">
              {search
                ? `No inventory items match "${search}". Try adjusting your search or filters.`
                : "Your inventory is empty. Add products to your stores to see them here."}
            </p>
          </CardContent>
        </Card>
      ) : (
        <InventoryTable items={items} onRefresh={fetchInventory} />
      )}
    </div>
  )
}
