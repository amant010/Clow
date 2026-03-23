import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { getAuthSession, checkStoreAccess } from "@/lib/auth-guard"

export async function PATCH(
  request: Request,
  { params }: { params: { productId: string } }
) {
  const { session, error } = await getAuthSession()
  if (error) return error

  const product = await prisma.product.findUnique({
    where: { id: params.productId },
  })

  if (!product || product.deletedAt) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 })
  }

  const hasAccess = await checkStoreAccess(session!.user.id, session!.user.role, product.storeId)
  if (!hasAccess) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  const body = await request.json()
  const { lowStockThreshold } = body

  if (typeof lowStockThreshold !== "number" || lowStockThreshold < 0) {
    return NextResponse.json({ error: "Invalid threshold" }, { status: 400 })
  }

  // Update threshold directly on Product (no more snapshot-level threshold)
  await prisma.product.update({
    where: { id: params.productId },
    data: { lowStockThreshold },
  })

  // Create immediate low stock notification if product is now below threshold
  if (product.currentQuantity <= lowStockThreshold) {
    const store = await prisma.store.findUnique({
      where: { id: product.storeId },
      select: { name: true, ownerId: true },
    })

    if (store) {
      const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000)
      const recent = await prisma.notification.findFirst({
        where: {
          userId: store.ownerId,
          type: "LOW_STOCK",
          createdAt: { gte: oneDayAgo },
        },
      })

      if (!recent) {
        await prisma.notification.create({
          data: {
            userId: store.ownerId,
            type: "LOW_STOCK",
            title: "Low stock alert",
            message: `${product.name} at ${store.name} is below the new threshold (${product.currentQuantity} remaining)`,
          },
        })
      }
    }
  }

  return NextResponse.json({ message: "Threshold updated" })
}
