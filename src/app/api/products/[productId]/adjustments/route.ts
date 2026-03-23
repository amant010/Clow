import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { getAuthSession, checkStoreAccess } from "@/lib/auth-guard"
import { stockAdjustmentSchema } from "@/lib/validators/inventory"

// POST /api/products/[productId]/adjustments — Record a stock adjustment
export async function POST(
  request: Request,
  { params }: { params: { productId: string } }
) {
  const { session, error } = await getAuthSession()
  if (error) return error

  const product = await prisma.product.findUnique({
    where: { id: params.productId },
    select: { id: true, storeId: true, currentQuantity: true, lowStockThreshold: true, name: true, deletedAt: true },
  })

  if (!product || product.deletedAt) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 })
  }

  const hasAccess = await checkStoreAccess(session!.user.id, session!.user.role, product.storeId)
  if (!hasAccess) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  const body = await request.json()
  const validated = stockAdjustmentSchema.safeParse(body)
  if (!validated.success) {
    return NextResponse.json({ error: validated.error.flatten().fieldErrors || validated.error.message }, { status: 400 })
  }

  const { quantity, quantityChange, reason, notes } = validated.data

  // Use transaction for atomic read-update
  const result = await prisma.$transaction(async (tx) => {
    // Re-read current quantity inside transaction for consistency
    const current = await tx.product.findUnique({
      where: { id: params.productId },
      select: { currentQuantity: true },
    })

    if (!current) throw new Error("Product not found")

    const quantityBefore = current.currentQuantity
    let quantityAfter: number
    let delta: number

    if (quantity !== undefined) {
      // Absolute count
      quantityAfter = quantity
      delta = quantity - quantityBefore
    } else {
      // Relative delta
      delta = quantityChange!
      quantityAfter = quantityBefore + delta
    }

    // Prevent negative stock
    if (quantityAfter < 0) {
      throw new Error(`Insufficient stock. Current: ${quantityBefore}, change: ${delta}`)
    }

    // Create audit snapshot
    const snapshot = await tx.inventorySnapshot.create({
      data: {
        productId: params.productId,
        quantityBefore,
        quantityAfter,
        quantityChange: delta,
        reason,
        notes: notes || null,
        createdBy: session!.user.id,
      },
    })

    // Update denormalized quantity on product
    const updatedProduct = await tx.product.update({
      where: { id: params.productId },
      data: { currentQuantity: quantityAfter },
    })

    return { snapshot, product: updatedProduct }
  })

  // Check if now below threshold → trigger low-stock notification (outside transaction)
  if (
    result.product.currentQuantity <= product.lowStockThreshold &&
    product.currentQuantity > product.lowStockThreshold
  ) {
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
            message: `${product.name} at ${store.name} is running low (${result.product.currentQuantity} remaining)`,
          },
        })
      }
    }
  }

  return NextResponse.json({
    product: {
      id: result.product.id,
      currentQuantity: result.product.currentQuantity,
      lowStockThreshold: result.product.lowStockThreshold,
    },
    adjustment: result.snapshot,
  }, { status: 201 })
}
