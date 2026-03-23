import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { getAuthSession, checkStoreAccess } from "@/lib/auth-guard"
import { updateProductSchema } from "@/lib/validators/product"

// GET /api/products/[productId] — Get product details
export async function GET(
  _request: Request,
  { params }: { params: { productId: string } }
) {
  const { session, error } = await getAuthSession()
  if (error) return error

  const product = await prisma.product.findUnique({
    where: { id: params.productId },
    include: {
      store: { select: { id: true, name: true } },
    },
  })

  if (!product || product.deletedAt) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 })
  }

  const hasAccess = await checkStoreAccess(session!.user.id, session!.user.role, product.storeId)
  if (!hasAccess) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  return NextResponse.json(product)
}

// PATCH /api/products/[productId] — Update a product
export async function PATCH(
  request: Request,
  { params }: { params: { productId: string } }
) {
  const { session, error } = await getAuthSession()
  if (error) return error

  if (session!.user.role !== "STORE_OWNER") {
    return NextResponse.json({ error: "Only store owners can update products" }, { status: 403 })
  }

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
  const validated = updateProductSchema.safeParse(body)
  if (!validated.success) {
    return NextResponse.json({ error: validated.error.flatten().fieldErrors }, { status: 400 })
  }

  const data = validated.data

  // If SKU is being changed, check uniqueness
  if (data.sku && data.sku !== product.sku) {
    const existingSku = await prisma.product.findFirst({
      where: { sku: data.sku, storeId: product.storeId, deletedAt: null, NOT: { id: product.id } },
    })
    if (existingSku) {
      return NextResponse.json({ error: "A product with this SKU already exists in this store" }, { status: 409 })
    }
  }

  const updated = await prisma.product.update({
    where: { id: params.productId },
    data: {
      ...(data.name !== undefined && { name: data.name }),
      ...(data.sku !== undefined && { sku: data.sku }),
      ...(data.category !== undefined && { category: data.category }),
      ...(data.brand !== undefined && { brand: data.brand }),
      ...(data.unitCost !== undefined && { unitCost: data.unitCost }),
      ...(data.lowStockThreshold !== undefined && { lowStockThreshold: data.lowStockThreshold }),
    },
  })

  return NextResponse.json(updated)
}

// DELETE /api/products/[productId] — Soft delete a product
export async function DELETE(
  _request: Request,
  { params }: { params: { productId: string } }
) {
  const { session, error } = await getAuthSession()
  if (error) return error

  if (session!.user.role !== "STORE_OWNER") {
    return NextResponse.json({ error: "Only store owners can delete products" }, { status: 403 })
  }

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

  // Check for pending/approved orders referencing this product
  const activeOrderItems = await prisma.orderLineItem.count({
    where: {
      productId: product.id,
      order: { status: { in: ["PENDING", "APPROVED"] } },
    },
  })

  if (activeOrderItems > 0) {
    return NextResponse.json(
      { error: "Cannot delete product with active orders. Resolve pending/approved orders first." },
      { status: 400 }
    )
  }

  // Soft delete
  await prisma.product.update({
    where: { id: params.productId },
    data: { deletedAt: new Date() },
  })

  return NextResponse.json({ message: "Product deleted" })
}
