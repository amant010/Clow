import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { getAuthSession } from "@/lib/auth-guard"
import { createOrderSchema } from "@/lib/validators/order"
import { createOrderNotification } from "@/lib/notifications"

export async function GET(request: NextRequest) {
  const { session, error } = await getAuthSession()
  if (error) return error

  const searchParams = request.nextUrl.searchParams
  const status = searchParams.get("status")
  const storeId = searchParams.get("storeId")
  const cursor = searchParams.get("cursor")
  const limit = Math.min(parseInt(searchParams.get("limit") || "20"), 50)

  const where: Record<string, unknown> = {}

  if (session!.user.role === "VENDOR") {
    const vendor = await prisma.vendor.findUnique({ where: { userId: session!.user.id } })
    if (!vendor) return NextResponse.json({ orders: [], totalCount: 0, hasMore: false })
    where.vendorId = vendor.id
  } else {
    const stores = await prisma.store.findMany({
      where: { ownerId: session!.user.id },
      select: { id: true },
    })
    where.storeId = { in: stores.map((s) => s.id) }
  }

  if (status) where.status = status
  if (storeId) where.storeId = storeId

  const orders = await prisma.order.findMany({
    where,
    take: limit + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    include: {
      store: { select: { name: true } },
      vendor: { select: { companyName: true } },
      lineItems: { include: { product: { select: { name: true, sku: true } } } },
      _count: { select: { lineItems: true } },
    },
    orderBy: { createdAt: "desc" },
  })

  const hasMore = orders.length > limit
  if (hasMore) orders.pop()

  return NextResponse.json({
    orders,
    totalCount: orders.length,
    hasMore,
    nextCursor: orders.length > 0 ? orders[orders.length - 1].id : null,
  })
}

export async function POST(request: Request) {
  const { session, error } = await getAuthSession()
  if (error) return error

  if (session!.user.role !== "VENDOR") {
    return NextResponse.json({ error: "Only vendors can create orders" }, { status: 403 })
  }

  const body = await request.json()
  const validated = createOrderSchema.safeParse(body)

  if (!validated.success) {
    return NextResponse.json({ error: validated.error.flatten().fieldErrors }, { status: 400 })
  }

  const { storeId, notes, lineItems, idempotencyKey } = validated.data as {
    storeId: string
    notes?: string
    lineItems: { productId: string; quantity: number }[]
    idempotencyKey?: string
  }

  // Idempotency check
  if (idempotencyKey) {
    const existing = await prisma.order.findUnique({
      where: { idempotencyKey },
      include: {
        lineItems: { include: { product: { select: { name: true, sku: true } } } },
        store: { select: { name: true, ownerId: true } },
      },
    })
    if (existing) {
      return NextResponse.json(existing, { status: 200 })
    }
  }

  const vendor = await prisma.vendor.findUnique({ where: { userId: session!.user.id } })
  if (!vendor) {
    return NextResponse.json({ error: "Vendor not found" }, { status: 404 })
  }

  // Verify vendor is assigned to this store
  const assignment = await prisma.vendorStoreAssignment.findFirst({
    where: { vendorId: vendor.id, storeId, status: "ACTIVE" },
  })
  if (!assignment) {
    return NextResponse.json({ error: "Not assigned to this store" }, { status: 403 })
  }

  // Wrap product lookup + order creation in a transaction for pricing consistency
  const order = await prisma.$transaction(async (tx) => {
    const productIds = lineItems.map((li) => li.productId)
    const products = await tx.product.findMany({
      where: { id: { in: productIds }, storeId, deletedAt: null },
    })

    const productMap = new Map(products.map((p) => [p.id, p]))

    // Validate all products exist
    for (const li of lineItems) {
      if (!productMap.has(li.productId)) {
        throw new Error(`Product ${li.productId} not found in this store`)
      }
    }

    let totalAmount = 0
    const orderLineItems = lineItems.map((li) => {
      const product = productMap.get(li.productId)!
      const lineTotal = li.quantity * product.unitCost
      totalAmount += lineTotal
      return {
        productId: li.productId,
        quantity: li.quantity,
        unitCost: product.unitCost,
        lineTotal,
      }
    })

    return tx.order.create({
      data: {
        vendorId: vendor.id,
        storeId,
        status: "PENDING",
        totalAmount,
        notes: notes || null,
        idempotencyKey: idempotencyKey || null,
        lineItems: { create: orderLineItems },
      },
      include: {
        lineItems: { include: { product: { select: { name: true, sku: true } } } },
        store: { select: { name: true, ownerId: true } },
      },
    })
  })

  // Notify store owner
  await createOrderNotification(
    order.id,
    "ORDER_SUBMITTED",
    session!.user.id,
    order.store.ownerId,
    order.store.name,
    vendor.companyName
  )

  return NextResponse.json(order, { status: 201 })
}
