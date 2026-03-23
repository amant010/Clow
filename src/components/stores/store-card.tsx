"use client"

import Link from "next/link"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { MapPin, Package, ShoppingCart } from "lucide-react"

interface StoreCardProps {
  store: {
    id: string
    name: string
    address: string | null
    posConnected: boolean
    posType: string | null
    _count: { products: number; orders: number }
  }
}

export function StoreCard({ store }: StoreCardProps) {
  return (
    <Link href={`/stores/${store.id}`}>
      <Card className="hover:shadow-md transition-shadow cursor-pointer">
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-lg">{store.name}</CardTitle>
          <Badge variant={store.posConnected ? "default" : "secondary"}>
            {store.posConnected ? `${store.posType?.toUpperCase()} Connected` : "Not Connected"}
          </Badge>
        </CardHeader>
        <CardContent>
          {store.address && (
            <div className="flex items-center gap-2 text-sm text-gray-500 mb-3">
              <MapPin className="h-4 w-4" />
              {store.address}
            </div>
          )}
          <div className="flex gap-4 text-sm text-gray-600">
            <div className="flex items-center gap-1">
              <Package className="h-4 w-4" />
              {store._count.products} products
            </div>
            <div className="flex items-center gap-1">
              <ShoppingCart className="h-4 w-4" />
              {store._count.orders} orders
            </div>
          </div>
        </CardContent>
      </Card>
    </Link>
  )
}
