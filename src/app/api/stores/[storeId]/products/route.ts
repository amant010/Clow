import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { getAuthSession, checkStoreAccess } from "@/lib/auth-guard"
import { createProductSchema } from "@/lib/validators/product"

// GET /api/stores/[storeId]/products — List products for a store (with pagination)
export async function GET(
  request: NextRequest,
  { params }: { params: { storeId: string } }
) {
  const { session, error } = await getAuthSession()
  if (error) return error

  const { storeId } = params
  const hasAccess = await checkStoreAccess(session!.user.id, session!.user.role, storeId)
  if (!hasAccess) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  const searchParams = request.nextUrl.searchParams
  const search = searchParams.get("search")
  const category = searchParams.get("category")
  const cursor = searchParams.get("cursor")
  const limit = Math.min(parseInt(searchParams.get("limit") || "50"), 100)

  const where: Record<string, unknown> = {
    storeId,
    deletedAt: null, // exclude soft-deleted
  }

  if (search) {
    where.OR = [
      { name: { contains: search, mode: "insensitive" } },
      { sku: { contains: search, mode: "insensitive" } },
      { brand: { contains: search, mode: "insensitive" } },
    ]
  }

  if (category) {
    where.category = category
  }

  const products = await prisma.product.findMany({
    where,
    take: limit + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      sku: true,
      category: true,
      brand: true,
      unitCost: true,
      currentQuantity: true,
      lowStockThreshold: true,
      externalSync: true,
      createdAt: true,
      updatedAt: true,
    },
  })

  const hasMore = products.length > limit
  if (hasMore) products.pop()

  return NextResponse.json({
    products,
    hasMore,
    nextCursor: products.length > 0 ? products[products.length - 1].id : null,
  })
}

// POST /api/stores/[storeId]/products — Create a new product
export async function POST(
  request: Request,
  { params }: { params: { storeId: string } }
) {
  const { session, error } = await getAuthSession()
  if (error) return error

  if (session!.user.role !== "STORE_OWNER") {
    return NextResponse.json({ error: "Only store owners can create products" }, { status: 403 })
  }

  const { storeId } = params

  // Verify store ownership
  const store = await prisma.store.findFirst({
    where: { id: storeId, ownerId: session!.user.id },
  })
  if (!store) {
    return NextResponse.json({ error: "Store not found" }, { status: 404 })
  }

  const body = await request.json()
  const validated = createProductSchema.safeParse(body)
  if (!validated.success) {
    return NextResponse.json({ error: validated.error.flatten().fieldErrors }, { status: 400 })
  }

  const { name, sku, category, brand, unitCost, initialQuantity, lowStockThreshold } = validated.data

  // Check SKU uniqueness within store
  const existingSku = await prisma.product.findFirst({
    where: { sku, storeId, deletedAt: null },
  })
  if (existingSku) {
    return NextResponse.json({ error: "A product with this SKU already exists in this store" }, { status: 409 })
  }

  // Create product + initial inventory snapshot in transaction
  const product = await prisma.$transaction(async (tx) => {
    const newProduct = await tx.product.create({
      data: {
        name,
        sku,
        category: category || null,
        brand: brand || null,
        unitCost,
        storeId,
        currentQuantity: initialQuantity,
        lowStockThreshold,
      },
    })

    // Create initial inventory snapshot
    await tx.inventorySnapshot.create({
      data: {
        productId: newProduct.id,
        quantityBefore: 0,
        quantityAfter: initialQuantity,
        quantityChange: initialQuantity,
        reason: "INITIAL",
        notes: "Product created with initial stock",
        createdBy: session!.user.id,
      },
    })

    return newProduct
  })

  return NextResponse.json(product, { status: 201 })
}
