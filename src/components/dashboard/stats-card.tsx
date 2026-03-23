import { Card, CardContent } from "@/components/ui/card"
import { cn } from "@/lib/utils"

interface StatsCardProps {
  title: string
  value: string | number
  icon: React.ReactNode
  description?: string
  trend?: { value: number; label: string }
  accent?: "indigo" | "emerald" | "amber" | "rose" | "violet" | "sky"
}

const accentColors = {
  indigo: "bg-indigo-50 text-indigo-600",
  emerald: "bg-emerald-50 text-emerald-600",
  amber: "bg-amber-50 text-amber-600",
  rose: "bg-rose-50 text-rose-600",
  violet: "bg-violet-50 text-violet-600",
  sky: "bg-sky-50 text-sky-600",
}

export function StatsCard({ title, value, icon, description, trend, accent = "indigo" }: StatsCardProps) {
  return (
    <Card className="group hover:shadow-md transition-all duration-300 hover:-translate-y-0.5">
      <CardContent className="pt-4">
        <div className="flex items-start justify-between">
          <div className="space-y-2">
            <p className="text-sm font-medium text-gray-500">{title}</p>
            <p className="text-2xl font-bold tracking-tight text-gray-900">{value}</p>
            {description && (
              <p className="text-xs text-gray-400">{description}</p>
            )}
            {trend && (
              <div className="flex items-center gap-1">
                <span
                  className={cn(
                    "text-xs font-semibold",
                    trend.value >= 0 ? "text-emerald-600" : "text-rose-600"
                  )}
                >
                  {trend.value >= 0 ? "+" : ""}{trend.value}%
                </span>
                <span className="text-xs text-gray-400">{trend.label}</span>
              </div>
            )}
          </div>
          <div className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-xl", accentColors[accent])}>
            {icon}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
