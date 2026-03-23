import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { getAuthSession } from "@/lib/auth-guard"
import { assignVendorSchema } from "@/lib/validators/vendor-assignment"

// GET /api/stores/[storeId]/vendors — List assigned vendors for a store
export async function GET(
  _request: NextRequest,
  { params }: { params: { storeId: string } }
) {
  const { session, error } = await getAuthSession()
  if (error) return error

  const { storeId } = params

  // Check access: store owner or assigned vendor
  if (session!.user.role === "STORE_OWNER") {
    const store = await prisma.store.findFirst({
      where: { id: storeId, ownerId: session!.user.id },
    })
    if (!store) {
      return NextResponse.json({ error: "Store not found" }, { status: 404 })
    }
  } else {
    const vendor = await prisma.vendor.findUnique({ where: { userId: session!.user.id } })
    if (!vendor) {
      return NextResponse.json({ error: "Vendor not found" }, { status: 404 })
    }
    const assignment = await prisma.vendorStoreAssignment.findFirst({
      where: { vendorId: vendor.id, storeId, status: "ACTIVE" },
    })
    if (!assignment) {
      return NextResponse.json({ error: "Not assigned to this store" }, { status: 403 })
    }
  }

  const assignments = await prisma.vendorStoreAssignment.findMany({
    where: { storeId, status: "ACTIVE" },
    include: {
      vendor: {
        select: {
          id: true,
          companyName: true,
          user: { select: { id: true, name: true, email: true } },
        },
      },
    },
    orderBy: { assignedAt: "desc" },
  })

  return NextResponse.json({
    vendors: assignments.map((a) => ({
      assignmentId: a.id,
      vendorId: a.vendor.id,
      companyName: a.vendor.companyName,
      userName: a.vendor.user.name,
      email: a.vendor.user.email,
      assignedAt: a.assignedAt,
      status: a.status,
    })),
  })
}

// POST /api/stores/[storeId]/vendors — Assign a vendor to a store
export async function POST(
  request: Request,
  { params }: { params: { storeId: string } }
) {
  const { session, error } = await getAuthSession()
  if (error) return error

  if (session!.user.role !== "STORE_OWNER") {
    return NextResponse.json({ error: "Only store owners can assign vendors" }, { status: 403 })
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
  const validated = assignVendorSchema.safeParse(body)
  if (!validated.success) {
    return NextResponse.json({ error: validated.error.flatten().fieldErrors }, { status: 400 })
  }

  const { vendorEmail } = validated.data

  // Prevent self-assignment
  if (vendorEmail === session!.user.email) {
    return NextResponse.json({ error: "Cannot assign yourself as a vendor" }, { status: 400 })
  }

  // Find the vendor by email
  const vendorUser = await prisma.user.findUnique({
    where: { email: vendorEmail },
    include: { vendor: true },
  })

  if (!vendorUser || !vendorUser.vendor || vendorUser.role !== "VENDOR") {
    return NextResponse.json({ error: "No vendor found with that email" }, { status: 404 })
  }

  // Check for existing assignment (including revoked)
  const existing = await prisma.vendorStoreAssignment.findUnique({
    where: {
      vendorId_storeId: {
        vendorId: vendorUser.vendor.id,
        storeId,
      },
    },
  })

  if (existing && existing.status === "ACTIVE") {
    return NextResponse.json({ error: "Vendor is already assigned to this store" }, { status: 409 })
  }

  let assignment
  if (existing && existing.status === "REVOKED") {
    // Re-activate revoked assignment
    assignment = await prisma.vendorStoreAssignment.update({
      where: { id: existing.id },
      data: { status: "ACTIVE", invitedBy: session!.user.id, assignedAt: new Date() },
    })
  } else {
    // Create new assignment
    assignment = await prisma.vendorStoreAssignment.create({
      data: {
        vendorId: vendorUser.vendor.id,
        storeId,
        status: "ACTIVE",
        invitedBy: session!.user.id,
      },
    })
  }

  // Notify vendor
  await prisma.notification.create({
    data: {
      userId: vendorUser.id,
      type: "VENDOR_ASSIGNED",
      title: "Assigned to a new store",
      message: `You've been assigned to ${store.name} by ${session!.user.name}`,
    },
  })

  return NextResponse.json(assignment, { status: 201 })
}
