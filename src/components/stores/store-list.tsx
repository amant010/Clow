"use client"

import { StoreCard } from "./store-card"

interface Store {
  id: string
  name: string
  address: string | null
  posConnected: boolean
  posType: string | null
  _count: { products: number; orders: number }
}

export function StoreList({ stores }: { stores: Store[] }) {
  if (stores.length === 0) {
    return (
      <div className="text-center py-12 text-gray-500">
        <p className="text-lg">No stores found</p>
        <p className="text-sm mt-1">Create your first store to get started</p>
      </div>
    )
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {stores.map((store) => (
        <StoreCard key={store.id} store={store} />
      ))}
    </div>
  )
}
