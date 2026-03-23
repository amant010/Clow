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

  const store = await prisma.store.findUnique({
    where: { id: params.storeId },
    include: {
      owner: { select: { name: true, company: true, email: true } },
      _count: { select: { products: true, orders: true } },
      vendorAssignments: {
        include: { vendor: { select: { companyName: true } } },
      },
    },
  })

  if (!store) {
    return NextResponse.json({ error: "Store not found" }, { status: 404 })
  }

  return NextResponse.json(store)
}

export async function PATCH(
  request: Request,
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

  const body = await request.json()
  const updated = await prisma.store.update({
    where: { id: params.storeId },
    data: {
      name: body.name ?? store.name,
      address: body.address ?? store.address,
    },
  })

  return NextResponse.json(updated)
}
