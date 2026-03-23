import { Badge } from "@/components/ui/badge"

interface StockLevelBadgeProps {
  quantity: number
  threshold: number
}

export function StockLevelBadge({ quantity, threshold }: StockLevelBadgeProps) {
  if (quantity === 0) {
    return (
      <Badge variant="outline" className="gap-1.5 font-medium bg-rose-50 text-rose-700 border-rose-200">
        <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
        Out of Stock
      </Badge>
    )
  }
  if (quantity <= threshold) {
    return (
      <Badge variant="outline" className="gap-1.5 font-medium bg-amber-50 text-amber-700 border-amber-200">
        <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
        Low Stock
      </Badge>
    )
  }
  return (
    <Badge variant="outline" className="gap-1.5 font-medium bg-emerald-50 text-emerald-700 border-emerald-200">
      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
      In Stock
    </Badge>
  )
}
