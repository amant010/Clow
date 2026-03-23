import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { getAuthSession, checkStoreAccess } from "@/lib/auth-guard"

// GET /api/products/[productId]/history — View stock adjustment history
export async function GET(
  request: NextRequest,
  { params }: { params: { productId: string } }
) {
  const { session, error } = await getAuthSession()
  if (error) return error

  const product = await prisma.product.findUnique({
    where: { id: params.productId },
    select: { id: true, storeId: true, name: true, deletedAt: true },
  })

  if (!product || product.deletedAt) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 })
  }

  const hasAccess = await checkStoreAccess(session!.user.id, session!.user.role, product.storeId)
  if (!hasAccess) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  const searchParams = request.nextUrl.searchParams
  const cursor = searchParams.get("cursor")
  const limit = Math.min(parseInt(searchParams.get("limit") || "20"), 50)

  const snapshots = await prisma.inventorySnapshot.findMany({
    where: { productId: params.productId },
    take: limit + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    orderBy: { snapshotAt: "desc" },
  })

  const hasMore = snapshots.length > limit
  if (hasMore) snapshots.pop()

  return NextResponse.json({
    productName: product.name,
    history: snapshots,
    hasMore,
    nextCursor: snapshots.length > 0 ? snapshots[snapshots.length - 1].id : null,
  })
}
