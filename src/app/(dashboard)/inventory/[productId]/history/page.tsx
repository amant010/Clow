"use client"

import { useEffect, useState, useCallback } from "react"
import { useParams } from "next/navigation"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { ArrowLeft, ArrowDown, ArrowUp, RotateCcw, Clock } from "lucide-react"
import Link from "next/link"

interface HistoryEntry {
  id: string
  quantityBefore: number
  quantityAfter: number
  quantityChange: number
  reason: string
  notes: string | null
  createdBy: string | null
  snapshotAt: string
}

const REASON_LABELS: Record<string, { label: string; color: string }> = {
  INITIAL: { label: "Initial Stock", color: "bg-blue-50 text-blue-700 border-blue-200" },
  MANUAL_COUNT: { label: "Physical Count", color: "bg-purple-50 text-purple-700 border-purple-200" },
  RECEIPT: { label: "Stock Received", color: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  SALE: { label: "Sale", color: "bg-amber-50 text-amber-700 border-amber-200" },
  RETURN: { label: "Return", color: "bg-indigo-50 text-indigo-700 border-indigo-200" },
  DAMAGE: { label: "Damaged/Expired", color: "bg-red-50 text-red-700 border-red-200" },
  POS_SYNC: { label: "POS Sync", color: "bg-cyan-50 text-cyan-700 border-cyan-200" },
  ADJUSTMENT: { label: "Adjustment", color: "bg-gray-50 text-gray-700 border-gray-200" },
}

export default function InventoryHistoryPage() {
  const params = useParams()
  const productId = params.productId as string
  const [productName, setProductName] = useState("")
  const [history, setHistory] = useState<HistoryEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [hasMore, setHasMore] = useState(false)
  const [cursor, setCursor] = useState<string | null>(null)

  const fetchHistory = useCallback(
    async (append = false) => {
      try {
        const params = new URLSearchParams()
        if (append && cursor) params.set("cursor", cursor)
        params.set("limit", "20")

        const res = await fetch(`/api/products/${productId}/history?${params}`)
        if (res.ok) {
          const data = await res.json()
          setProductName(data.productName)
          if (append) {
            setHistory((prev) => [...prev, ...data.history])
          } else {
            setHistory(data.history)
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
    [productId, cursor]
  )

  useEffect(() => {
    fetchHistory()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productId])

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr)
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    })
  }

  return (
    <div className="space-y-6">
      <div>
        <Link href="/inventory" className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700 mb-3">
          <ArrowLeft className="h-4 w-4" /> Back to Inventory
        </Link>
        <h2 className="text-2xl font-bold tracking-tight text-gray-900">Stock History</h2>
        {productName && <p className="text-gray-500 text-sm mt-1">{productName}</p>}
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-20 bg-gray-100 rounded-lg animate-pulse" />
          ))}
        </div>
      ) : history.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Clock className="h-12 w-12 mx-auto mb-3 text-gray-300" />
            <h3 className="font-medium text-gray-900">No history yet</h3>
            <p className="text-sm text-gray-500">Stock adjustments will appear here</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {history.map((entry) => {
            const reasonInfo = REASON_LABELS[entry.reason] || REASON_LABELS.ADJUSTMENT
            const isIncrease = entry.quantityChange > 0
            const isDecrease = entry.quantityChange < 0

            return (
              <Card key={entry.id} className="hover:shadow-sm transition-shadow">
                <CardContent className="py-4 px-5">
                  <div className="flex items-start justify-between">
                    <div className="flex items-start gap-3">
                      <div className={`mt-0.5 h-8 w-8 rounded-full flex items-center justify-center ${
                        isIncrease ? "bg-emerald-100" : isDecrease ? "bg-red-100" : "bg-gray-100"
                      }`}>
                        {isIncrease ? (
                          <ArrowUp className="h-4 w-4 text-emerald-600" />
                        ) : isDecrease ? (
                          <ArrowDown className="h-4 w-4 text-red-600" />
                        ) : (
                          <RotateCcw className="h-4 w-4 text-gray-500" />
                        )}
                      </div>
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <Badge variant="outline" className={reasonInfo.color}>
                            {reasonInfo.label}
                          </Badge>
                          <span className={`text-sm font-medium ${
                            isIncrease ? "text-emerald-600" : isDecrease ? "text-red-600" : "text-gray-600"
                          }`}>
                            {isIncrease ? "+" : ""}{entry.quantityChange}
                          </span>
                        </div>
                        <p className="text-sm text-gray-500">
                          {entry.quantityBefore} → {entry.quantityAfter}
                        </p>
                        {entry.notes && (
                          <p className="text-sm text-gray-600 mt-1">{entry.notes}</p>
                        )}
                      </div>
                    </div>
                    <p className="text-xs text-gray-400">{formatDate(entry.snapshotAt)}</p>
                  </div>
                </CardContent>
              </Card>
            )
          })}

          {hasMore && (
            <div className="text-center pt-2">
              <Button variant="outline" onClick={() => fetchHistory(true)}>
                Load More
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
