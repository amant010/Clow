import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { getAuthSession } from "@/lib/auth-guard"

export async function GET(request: NextRequest) {
  const { session, error } = await getAuthSession()
  if (error) return error

  const searchParams = request.nextUrl.searchParams
  const storeId = searchParams.get("storeId")
  const category = searchParams.get("category")
  const stockLevel = searchParams.get("stockLevel") // "low" | "out" | "all"
  const search = searchParams.get("search")
  const limit = parseInt(searchParams.get("limit") || "100")

  // Determine which stores the user can access
  let storeIds: string[] = []

  if (session!.user.role === "STORE_OWNER") {
    const stores = await prisma.store.findMany({
      where: { ownerId: session!.user.id },
      select: { id: true },
    })
    storeIds = stores.map((s) => s.id)
  } else {
    const vendor = await prisma.vendor.findUnique({ where: { userId: session!.user.id } })
    if (!vendor) return NextResponse.json({ items: [], totalCount: 0, lowStockCount: 0 })

    const assignments = await prisma.vendorStoreAssignment.findMany({
      where: { vendorId: vendor.id, status: "ACTIVE" },
      select: { storeId: true },
    })
    storeIds = assignments.map((a) => a.storeId)
  }

  if (storeId && storeIds.includes(storeId)) {
    storeIds = [storeId]
  }

  // Get products with denormalized quantity (no more snapshot join needed)
  const products = await prisma.product.findMany({
    where: {
      storeId: { in: storeIds },
      deletedAt: null,
      ...(category ? { category } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" as const } },
              { sku: { contains: search, mode: "insensitive" as const } },
              { brand: { contains: search, mode: "insensitive" as const } },
            ],
          }
        : {}),
    },
    include: {
      store: { select: { id: true, name: true } },
    },
    take: limit,
    orderBy: { name: "asc" },
  })

  const items = products.map((p) => {
    const isLowStock = p.currentQuantity <= p.lowStockThreshold
    const isOutOfStock = p.currentQuantity === 0

    return {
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
      isLowStock,
      isOutOfStock,
    }
  })

  // Filter by stock level
  let filtered = items
  if (stockLevel === "low") {
    filtered = items.filter((i) => i.isLowStock && !i.isOutOfStock)
  } else if (stockLevel === "out") {
    filtered = items.filter((i) => i.isOutOfStock)
  }

  const lowStockCount = items.filter((i) => i.isLowStock).length

  return NextResponse.json({
    items: filtered,
    totalCount: items.length,
    lowStockCount,
  })
}
