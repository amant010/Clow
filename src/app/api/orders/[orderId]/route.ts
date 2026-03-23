import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { getAuthSession } from "@/lib/auth-guard"
import { updateOrderSchema } from "@/lib/validators/order"
import { createOrderNotification } from "@/lib/notifications"

export async function GET(
  _request: Request,
  { params }: { params: { orderId: string } }
) {
  const { session, error } = await getAuthSession()
  if (error) return error

  const order = await prisma.order.findUnique({
    where: { id: params.orderId },
    include: {
      store: { select: { id: true, name: true, ownerId: true } },
      vendor: {
        select: { companyName: true, user: { select: { name: true, email: true, id: true } } },
      },
      lineItems: {
        include: { product: { select: { name: true, sku: true, category: true } } },
      },
    },
  })

  if (!order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 })
  }

  // Verify access
  const isOwner = order.store.ownerId === session!.user.id
  const isVendor = order.vendor.user.id === session!.user.id
  if (!isOwner && !isVendor) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  return NextResponse.json(order)
}

export async function PATCH(
  request: Request,
  { params }: { params: { orderId: string } }
) {
  const { session, error } = await getAuthSession()
  if (error) return error

  const order = await prisma.order.findUnique({
    where: { id: params.orderId },
    include: {
      store: { select: { name: true, ownerId: true } },
      vendor: {
        select: { companyName: true, user: { select: { id: true } } },
      },
    },
  })

  if (!order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 })
  }

  const isOwner = order.store.ownerId === session!.user.id
  const isVendor = order.vendor.user.id === session!.user.id
  if (!isOwner && !isVendor) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  const body = await request.json()
  const validated = updateOrderSchema.safeParse(body)

  if (!validated.success) {
    return NextResponse.json({ error: validated.error.flatten().fieldErrors }, { status: 400 })
  }

  const { status, notes } = validated.data

  // Validate status transitions
  if (status) {
    if (status === "APPROVED" || status === "REJECTED") {
      if (!isOwner) {
        return NextResponse.json({ error: "Only store owners can approve/reject" }, { status: 403 })
      }
      if (order.status !== "PENDING") {
        return NextResponse.json({ error: "Can only approve/reject pending orders" }, { status: 400 })
      }
    }
    if (status === "DELIVERED" && order.status !== "APPROVED") {
      return NextResponse.json({ error: "Can only mark approved orders as delivered" }, { status: 400 })
    }
    if (status === "CANCELLED") {
      if (!isVendor) {
        return NextResponse.json({ error: "Only the vendor who created the order can cancel it" }, { status: 403 })
      }
      if (order.status !== "PENDING") {
        return NextResponse.json({ error: "Can only cancel pending orders" }, { status: 400 })
      }
    }
  }

  const updated = await prisma.order.update({
    where: { id: params.orderId },
    data: {
      ...(status ? { status } : {}),
      ...(notes !== undefined ? { notes } : {}),
    },
  })

  // Create notification for status changes
  if (status && status !== "CANCELLED") {
    const notificationType =
      status === "APPROVED" ? "ORDER_APPROVED" :
      status === "REJECTED" ? "ORDER_REJECTED" :
      "ORDER_DELIVERED"

    await createOrderNotification(
      order.id,
      notificationType,
      order.vendor.user.id,
      order.store.ownerId,
      order.store.name,
      order.vendor.companyName
    )
  }

  // Notify store owner about cancellation
  if (status === "CANCELLED") {
    await prisma.notification.create({
      data: {
        userId: order.store.ownerId,
        type: "ORDER_SUBMITTED",
        title: "Order Cancelled",
        message: `${order.vendor.companyName} cancelled their order for ${order.store.name}`,
      },
    })
  }

  return NextResponse.json(updated)
}
