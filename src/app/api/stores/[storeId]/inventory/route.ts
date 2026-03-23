import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { getAuthSession, checkStoreAccess } from "@/lib/auth-guard"

export async function GET(
  _request: Request,
  { params }: { params: { storeId: string } }
) {
  const { session, error } = await getAuthSession()
  if (error) return error

  const hasAccess = await checkStoreAccess(session!.user.id, session!.user.role, params.storeId)
  if (!hasAccess) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  // Use denormalized fields on Product — no more snapshot join
  const products = await prisma.product.findMany({
    where: { storeId: params.storeId, deletedAt: null },
    include: {
      store: { select: { id: true, name: true } },
    },
    orderBy: { name: "asc" },
  })

  const items = products.map((p) => ({
    productId: p.id,
    productName: p.name,
    sku: p.sku,
    category: p.category,
    brand: p.brand,
    unitCost: p.unitCost,
    storeId: p.store.id,
    storeName: p.store.name,
    currentQuantity: p.currentQuantity,
    lowStockThreshold: p.lowStockThreshold,
    isLowStock: p.currentQuantity <= p.lowStockThreshold,
    isOutOfStock: p.currentQuantity === 0,
  }))

  return NextResponse.json({
    items,
    totalCount: items.length,
    lowStockCount: items.filter((i) => i.isLowStock).length,
  })
}
