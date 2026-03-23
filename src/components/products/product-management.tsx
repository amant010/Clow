"use client"

import { useState, useEffect, useCallback } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Plus, Search, Edit2, Trash2, Loader2, Package, X } from "lucide-react"

interface Product {
  id: string
  name: string
  sku: string
  category: string | null
  brand: string | null
  unitCost: number
  currentQuantity: number
  lowStockThreshold: number
  externalSync: boolean
  createdAt: string
}

interface ProductFormData {
  name: string
  sku: string
  category: string
  brand: string
  unitCost: string
  initialQuantity: string
  lowStockThreshold: string
}

const emptyForm: ProductFormData = {
  name: "",
  sku: "",
  category: "",
  brand: "",
  unitCost: "",
  initialQuantity: "0",
  lowStockThreshold: "10",
}

export function ProductManagement({ storeId }: { storeId: string }) {
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [formData, setFormData] = useState<ProductFormData>(emptyForm)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState<string | null>(null)
  const [error, setError] = useState("")
  const [hasMore, setHasMore] = useState(false)
  const [cursor, setCursor] = useState<string | null>(null)

  const fetchProducts = useCallback(
    async (append = false) => {
      try {
        const params = new URLSearchParams()
        if (search) params.set("search", search)
        if (append && cursor) params.set("cursor", cursor)
        params.set("limit", "50")

        const res = await fetch(`/api/stores/${storeId}/products?${params}`)
        if (res.ok) {
          const data = await res.json()
          if (append) {
            setProducts((prev) => [...prev, ...data.products])
          } else {
            setProducts(data.products)
          }
          setHasMore(data.hasMore)
          setCursor(data.nextCursor)
        }
      } catch {
        // silently fail
      } finally {
        setLoading(false)
      }
    },
    [storeId, search, cursor]
  )

  useEffect(() => {
    setLoading(true)
    setCursor(null)
    const timeout = setTimeout(() => fetchProducts(), 300)
    return () => clearTimeout(timeout)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storeId, search])

  const openCreateForm = () => {
    setFormData(emptyForm)
    setEditingId(null)
    setShowForm(true)
    setError("")
  }

  const openEditForm = (product: Product) => {
    setFormData({
      name: product.name,
      sku: product.sku,
      category: product.category || "",
      brand: product.brand || "",
      unitCost: product.unitCost.toString(),
      initialQuantity: "0",
      lowStockThreshold: product.lowStockThreshold.toString(),
    })
    setEditingId(product.id)
    setShowForm(true)
    setError("")
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setError("")

    try {
      if (editingId) {
        // Update
        const res = await fetch(`/api/products/${editingId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: formData.name,
            sku: formData.sku,
            category: formData.category || null,
            brand: formData.brand || null,
            unitCost: parseFloat(formData.unitCost),
            lowStockThreshold: parseInt(formData.lowStockThreshold),
          }),
        })
        if (!res.ok) {
          const data = await res.json()
          setError(typeof data.error === "string" ? data.error : "Failed to update product")
          return
        }
      } else {
        // Create
        const res = await fetch(`/api/stores/${storeId}/products`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: formData.name,
            sku: formData.sku,
            category: formData.category || undefined,
            brand: formData.brand || undefined,
            unitCost: parseFloat(formData.unitCost),
            initialQuantity: parseInt(formData.initialQuantity) || 0,
            lowStockThreshold: parseInt(formData.lowStockThreshold) || 10,
          }),
        })
        if (!res.ok) {
          const data = await res.json()
          setError(typeof data.error === "string" ? data.error : "Failed to create product")
          return
        }
      }

      setShowForm(false)
      setEditingId(null)
      setCursor(null)
      await fetchProducts()
    } catch {
      setError("An error occurred")
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (productId: string) => {
    if (!confirm("Are you sure you want to delete this product?")) return
    setDeleting(productId)
    setError("")

    try {
      const res = await fetch(`/api/products/${productId}`, { method: "DELETE" })
      if (res.ok) {
        setCursor(null)
        await fetchProducts()
      } else {
        const data = await res.json()
        setError(data.error || "Failed to delete product")
      }
    } catch {
      setError("Failed to delete product")
    } finally {
      setDeleting(null)
    }
  }

  const getStockBadge = (qty: number, threshold: number) => {
    if (qty === 0) return <Badge variant="destructive">Out of Stock</Badge>
    if (qty <= threshold) return <Badge variant="secondary" className="border-amber-300 bg-amber-50 text-amber-700">Low Stock</Badge>
    return <Badge variant="secondary" className="border-emerald-300 bg-emerald-50 text-emerald-700">In Stock</Badge>
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Products</h2>
          <p className="text-gray-500 text-sm mt-1">Manage your store product catalog</p>
        </div>
        <Button onClick={openCreateForm}>
          <Plus className="h-4 w-4 mr-2" /> Add Product
        </Button>
      </div>

      {error && (
        <div className="text-sm text-red-600 bg-red-50 rounded-md px-4 py-3">{error}</div>
      )}

      {showForm && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-4">
            <CardTitle className="text-lg">
              {editingId ? "Edit Product" : "New Product"}
            </CardTitle>
            <Button variant="ghost" size="sm" onClick={() => setShowForm(false)}>
              <X className="h-4 w-4" />
            </Button>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="name">Product Name *</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g., Cola Classic 12-pack"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="sku">SKU *</Label>
                <Input
                  id="sku"
                  value={formData.sku}
                  onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
                  placeholder="e.g., BEV-001"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="category">Category</Label>
                <Input
                  id="category"
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  placeholder="e.g., Beverages"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="brand">Brand</Label>
                <Input
                  id="brand"
                  value={formData.brand}
                  onChange={(e) => setFormData({ ...formData, brand: e.target.value })}
                  placeholder="e.g., BeverageCo"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="unitCost">Unit Cost ($) *</Label>
                <Input
                  id="unitCost"
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={formData.unitCost}
                  onChange={(e) => setFormData({ ...formData, unitCost: e.target.value })}
                  placeholder="0.00"
                  required
                />
              </div>
              {!editingId && (
                <div className="space-y-2">
                  <Label htmlFor="initialQuantity">Initial Quantity</Label>
                  <Input
                    id="initialQuantity"
                    type="number"
                    min="0"
                    value={formData.initialQuantity}
                    onChange={(e) => setFormData({ ...formData, initialQuantity: e.target.value })}
                  />
                </div>
              )}
              <div className="space-y-2">
                <Label htmlFor="lowStockThreshold">Low Stock Threshold</Label>
                <Input
                  id="lowStockThreshold"
                  type="number"
                  min="0"
                  value={formData.lowStockThreshold}
                  onChange={(e) => setFormData({ ...formData, lowStockThreshold: e.target.value })}
                />
              </div>
              <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setShowForm(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                  {editingId ? "Save Changes" : "Create Product"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
        <Input
          placeholder="Search products by name, SKU, or brand..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      {loading ? (
        <div className="animate-pulse space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-16 bg-gray-100 rounded" />
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="text-center py-12 text-gray-500">
          <Package className="h-12 w-12 mx-auto mb-3 text-gray-300" />
          <h3 className="font-medium text-gray-900 mb-1">No products yet</h3>
          <p className="text-sm">Add your first product to get started</p>
        </div>
      ) : (
        <>
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product</TableHead>
                  <TableHead>SKU</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead className="text-right">Cost</TableHead>
                  <TableHead className="text-right">Qty</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {products.map((p) => (
                  <TableRow key={p.id} className="group">
                    <TableCell>
                      <div>
                        <p className="font-medium">{p.name}</p>
                        {p.brand && <p className="text-xs text-gray-500">{p.brand}</p>}
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-sm">{p.sku}</TableCell>
                    <TableCell>{p.category || "—"}</TableCell>
                    <TableCell className="text-right">${p.unitCost.toFixed(2)}</TableCell>
                    <TableCell className="text-right font-medium">{p.currentQuantity}</TableCell>
                    <TableCell>{getStockBadge(p.currentQuantity, p.lowStockThreshold)}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => openEditForm(p)}
                        >
                          <Edit2 className="h-4 w-4" />
                        </Button>
                        {!p.externalSync && (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-red-500 hover:text-red-700"
                            onClick={() => handleDelete(p.id)}
                            disabled={deleting === p.id}
                          >
                            {deleting === p.id ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Trash2 className="h-4 w-4" />
                            )}
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>

          {hasMore && (
            <div className="text-center">
              <Button
                variant="outline"
                onClick={() => fetchProducts(true)}
              >
                Load More
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
