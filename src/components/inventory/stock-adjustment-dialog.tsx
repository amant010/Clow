"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Loader2, Plus, Minus, RotateCcw, ArrowDown, ArrowUp, AlertTriangle } from "lucide-react"

const REASON_OPTIONS = [
  { value: "RECEIPT", label: "Stock Received", icon: ArrowDown, description: "New inventory shipment" },
  { value: "SALE", label: "Sale", icon: ArrowUp, description: "Sold to customer" },
  { value: "MANUAL_COUNT", label: "Physical Count", icon: RotateCcw, description: "Set exact quantity from count" },
  { value: "RETURN", label: "Customer Return", icon: ArrowDown, description: "Returned item" },
  { value: "DAMAGE", label: "Damaged/Expired", icon: AlertTriangle, description: "Write off stock" },
  { value: "ADJUSTMENT", label: "Manual Adjustment", icon: Plus, description: "Other correction" },
] as const

interface Props {
  productId: string
  productName: string
  currentQuantity: number
  onComplete: () => void
  onCancel: () => void
}

export function StockAdjustmentDialog({ productId, productName, currentQuantity, onComplete, onCancel }: Props) {
  const [reason, setReason] = useState<string>("RECEIPT")
  const [mode, setMode] = useState<"delta" | "absolute">("delta")
  const [value, setValue] = useState("")
  const [notes, setNotes] = useState("")
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setError("")

    const numValue = parseInt(value)
    if (isNaN(numValue)) {
      setError("Please enter a valid number")
      setSaving(false)
      return
    }

    try {
      const body: Record<string, unknown> = {
        reason,
        notes: notes || undefined,
      }

      if (mode === "absolute") {
        body.quantity = numValue
      } else {
        // For SALE and DAMAGE, make the value negative
        const isDeduction = reason === "SALE" || reason === "DAMAGE"
        body.quantityChange = isDeduction ? -Math.abs(numValue) : Math.abs(numValue)
      }

      const res = await fetch(`/api/products/${productId}/adjustments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      })

      if (res.ok) {
        onComplete()
      } else {
        const data = await res.json()
        setError(typeof data.error === "string" ? data.error : "Failed to record adjustment")
      }
    } catch {
      setError("An error occurred")
    } finally {
      setSaving(false)
    }
  }

  // Set mode based on reason
  const handleReasonChange = (newReason: string) => {
    setReason(newReason)
    if (newReason === "MANUAL_COUNT") {
      setMode("absolute")
    } else {
      setMode("delta")
    }
    setValue("")
  }

  const previewQuantity = () => {
    const numValue = parseInt(value)
    if (isNaN(numValue)) return currentQuantity
    if (mode === "absolute") return numValue
    const isDeduction = reason === "SALE" || reason === "DAMAGE"
    const delta = isDeduction ? -Math.abs(numValue) : Math.abs(numValue)
    return currentQuantity + delta
  }

  return (
    <div className="border rounded-lg p-5 bg-white shadow-sm space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-semibold">Adjust Stock</h3>
          <p className="text-sm text-gray-500">{productName} &middot; Current: {currentQuantity}</p>
        </div>
        <Button variant="ghost" size="sm" onClick={onCancel}>Cancel</Button>
      </div>

      {error && (
        <div className="text-sm text-red-600 bg-red-50 rounded-md px-3 py-2">{error}</div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label>Reason</Label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {REASON_OPTIONS.map((opt) => {
              const Icon = opt.icon
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => handleReasonChange(opt.value)}
                  className={`p-3 rounded-md border text-left text-sm transition-colors ${
                    reason === opt.value
                      ? "border-indigo-500 bg-indigo-50 text-indigo-700"
                      : "border-gray-200 hover:border-gray-300"
                  }`}
                >
                  <Icon className="h-4 w-4 mb-1" />
                  <p className="font-medium">{opt.label}</p>
                </button>
              )
            })}
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="qty">
            {mode === "absolute" ? "New Quantity" : "Quantity"}
          </Label>
          <Input
            id="qty"
            type="number"
            min="0"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder={mode === "absolute" ? "Enter exact count" : "Enter amount"}
            required
          />
          {value && (
            <p className="text-sm text-gray-500">
              Result: {currentQuantity} → <span className="font-medium">{previewQuantity()}</span>
            </p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="notes">Notes (optional)</Label>
          <Input
            id="notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g., Delivery from BeverageCo"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>
          <Button type="submit" disabled={saving || !value}>
            {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            Record Adjustment
          </Button>
        </div>
      </form>
    </div>
  )
}
