import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { getAuthSession } from "@/lib/auth-guard"

export async function GET() {
  const { session, error } = await getAuthSession()
  if (error) return error

  const user = session!.user

  if (user.role === "STORE_OWNER") {
    const stores = await prisma.store.findMany({
      where: { ownerId: user.id },
      include: {
        _count: { select: { products: true, orders: true } },
      },
      orderBy: { createdAt: "desc" },
    })
    return NextResponse.json(stores)
  }

  // VENDOR: return assigned stores
  const vendor = await prisma.vendor.findUnique({ where: { userId: user.id } })
  if (!vendor) return NextResponse.json([])

  const assignments = await prisma.vendorStoreAssignment.findMany({
    where: { vendorId: vendor.id },
    include: {
      store: {
        include: {
          _count: { select: { products: true, orders: true } },
          owner: { select: { name: true, company: true } },
        },
      },
    },
  })

  return NextResponse.json(assignments.map((a) => a.store))
}

export async function POST(request: Request) {
  const { session, error } = await getAuthSession()
  if (error) return error

  if (session!.user.role !== "STORE_OWNER") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  const body = await request.json()
  const { name, address } = body

  if (!name) {
    return NextResponse.json({ error: "Store name is required" }, { status: 400 })
  }

  const store = await prisma.store.create({
    data: {
      name,
      address: address || null,
      ownerId: session!.user.id,
    },
  })

  return NextResponse.json(store, { status: 201 })
}
