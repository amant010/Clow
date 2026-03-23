import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { getAuthSession } from "@/lib/auth-guard"

const MOCK_PRODUCTS = [
  { name: "Cola Classic 12-pack", sku: "BEV-001", category: "Beverages", brand: "BeverageCo", unitCost: 4.99 },
  { name: "Sparkling Water 6-pack", sku: "BEV-002", category: "Beverages", brand: "BeverageCo", unitCost: 3.49 },
  { name: "Orange Juice 64oz", sku: "BEV-003", category: "Beverages", brand: "BeverageCo", unitCost: 3.99 },
  { name: "Energy Drink 4-pack", sku: "BEV-004", category: "Beverages", brand: "BeverageCo", unitCost: 6.99 },
  { name: "Iced Tea 12-pack", sku: "BEV-005", category: "Beverages", brand: "BeverageCo", unitCost: 5.49 },
  { name: "Potato Chips Family Size", sku: "SNK-001", category: "Snacks", brand: "SnackWorks", unitCost: 3.99 },
  { name: "Pretzels 16oz", sku: "SNK-002", category: "Snacks", brand: "SnackWorks", unitCost: 2.99 },
  { name: "Trail Mix 12oz", sku: "SNK-003", category: "Snacks", brand: "SnackWorks", unitCost: 4.49 },
  { name: "Granola Bars 8-pack", sku: "SNK-004", category: "Snacks", brand: "SnackWorks", unitCost: 3.79 },
  { name: "Popcorn 3-pack", sku: "SNK-005", category: "Snacks", brand: "SnackWorks", unitCost: 4.29 },
]

export async function POST(
  _request: Request,
  { params }: { params: { storeId: string } }
) {
  const { session, error } = await getAuthSession()
  if (error) return error

  if (session!.user.role !== "STORE_OWNER") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  const store = await prisma.store.findFirst({
    where: { id: params.storeId, ownerId: session!.user.id },
  })

  if (!store) {
    return NextResponse.json({ error: "Store not found" }, { status: 404 })
  }

  if (store.posConnected) {
    return NextResponse.json({ error: "POS already connected" }, { status: 400 })
  }

  // Mark store as connected
  await prisma.store.update({
    where: { id: params.storeId },
    data: { posConnected: true, posType: "square" },
  })

  // Generate mock products and inventory using new schema
  const quantities = [3, 25, 0, 42, 8, 15, 2, 35, 7, 20]

  for (let i = 0; i < MOCK_PRODUCTS.length; i++) {
    const p = MOCK_PRODUCTS[i]
    const existing = await prisma.product.findFirst({
      where: { sku: p.sku, storeId: params.storeId, deletedAt: null },
    })

    if (!existing) {
      const product = await prisma.product.create({
        data: {
          ...p,
          storeId: params.storeId,
          currentQuantity: quantities[i],
          lowStockThreshold: 10,
          externalSync: true,
          externalId: `mock-${p.sku}`,
        },
      })
      await prisma.inventorySnapshot.create({
        data: {
          productId: product.id,
          quantityBefore: 0,
          quantityAfter: quantities[i],
          quantityChange: quantities[i],
          reason: "INITIAL",
          notes: "Mock POS initial sync",
          createdBy: session!.user.id,
        },
      })
    }
  }

  // Create notification
  await prisma.notification.create({
    data: {
      userId: session!.user.id,
      type: "POS_CONNECTED",
      title: "POS Connected",
      message: `Square POS has been connected to ${store.name}`,
    },
  })

  return NextResponse.json({ message: "POS connected successfully" })
}
