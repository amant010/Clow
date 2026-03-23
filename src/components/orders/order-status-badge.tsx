import { Badge } from "@/components/ui/badge"

const statusConfig: Record<string, { label: string; className: string; dot: string }> = {
  PENDING: {
    label: "Pending",
    className: "bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100",
    dot: "bg-amber-500",
  },
  APPROVED: {
    label: "Approved",
    className: "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100",
    dot: "bg-emerald-500",
  },
  REJECTED: {
    label: "Rejected",
    className: "bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100",
    dot: "bg-rose-500",
  },
  DELIVERED: {
    label: "Delivered",
    className: "bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100",
    dot: "bg-indigo-500",
  },
  CANCELLED: {
    label: "Cancelled",
    className: "bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100",
    dot: "bg-gray-400",
  },
}

export function OrderStatusBadge({ status }: { status: string }) {
  const config = statusConfig[status] || { label: status, className: "", dot: "bg-gray-500" }
  return (
    <Badge variant="outline" className={`gap-1.5 font-medium ${config.className}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${config.dot}`} />
      {config.label}
    </Badge>
  )
}
