import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { getAuthSession } from "@/lib/auth-guard"

// DELETE /api/stores/[storeId]/vendors/[vendorId] — Remove vendor from store (soft revoke)
export async function DELETE(
  _request: Request,
  { params }: { params: { storeId: string; vendorId: string } }
) {
  const { session, error } = await getAuthSession()
  if (error) return error

  if (session!.user.role !== "STORE_OWNER") {
    return NextResponse.json({ error: "Only store owners can remove vendors" }, { status: 403 })
  }

  const { storeId, vendorId } = params

  // Verify store ownership
  const store = await prisma.store.findFirst({
    where: { id: storeId, ownerId: session!.user.id },
  })
  if (!store) {
    return NextResponse.json({ error: "Store not found" }, { status: 404 })
  }

  // Find the assignment
  const assignment = await prisma.vendorStoreAssignment.findFirst({
    where: { vendorId, storeId, status: "ACTIVE" },
    include: { vendor: { select: { userId: true, companyName: true } } },
  })

  if (!assignment) {
    return NextResponse.json({ error: "Assignment not found" }, { status: 404 })
  }

  // Check for pending orders from this vendor
  const pendingOrders = await prisma.order.count({
    where: { vendorId, storeId, status: "PENDING" },
  })

  if (pendingOrders > 0) {
    return NextResponse.json(
      {
        error: `Cannot remove vendor with ${pendingOrders} pending order(s). Resolve orders first.`,
        pendingOrders,
      },
      { status: 400 }
    )
  }

  // Soft revoke
  await prisma.vendorStoreAssignment.update({
    where: { id: assignment.id },
    data: { status: "REVOKED" },
  })

  // Notify vendor
  await prisma.notification.create({
    data: {
      userId: assignment.vendor.userId,
      type: "VENDOR_REMOVED",
      title: "Store access revoked",
      message: `Your access to ${store.name} has been revoked`,
    },
  })

  return NextResponse.json({ message: "Vendor removed from store" })
}
