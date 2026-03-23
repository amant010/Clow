import { prisma } from "@/lib/prisma"

export async function createOrderNotification(
  orderId: string,
  type: string,
  vendorUserId: string,
  storeOwnerId: string,
  storeName: string,
  vendorCompany: string
) {
  const messages: Record<string, { title: string; message: string; userId: string }> = {
    ORDER_SUBMITTED: {
      title: "New Order Received",
      message: `${vendorCompany} submitted an order for ${storeName}`,
      userId: storeOwnerId,
    },
    ORDER_APPROVED: {
      title: "Order Approved",
      message: `Your order for ${storeName} has been approved`,
      userId: vendorUserId,
    },
    ORDER_REJECTED: {
      title: "Order Rejected",
      message: `Your order for ${storeName} has been rejected`,
      userId: vendorUserId,
    },
    ORDER_DELIVERED: {
      title: "Order Delivered",
      message: `An order for ${storeName} has been marked as delivered`,
      userId: storeOwnerId,
    },
  }

  const info = messages[type]
  if (!info) return

  await prisma.notification.create({
    data: {
      userId: info.userId,
      type,
      title: info.title,
      message: info.message,
    },
  })
}

export async function checkAndCreateLowStockAlerts() {
  // Batch: get all low-stock products in one query (no N+1)
  const lowStockProducts = await prisma.product.findMany({
    where: {
      deletedAt: null,
      currentQuantity: { lte: prisma.product.fields?.lowStockThreshold as unknown as number ?? 10 },
    },
    include: {
      store: { select: { id: true, name: true, ownerId: true } },
    },
  })

  // Fallback: filter in JS if Prisma can't do field-to-field comparison
  const filtered = lowStockProducts.filter((p) => p.currentQuantity <= p.lowStockThreshold)

  if (filtered.length === 0) return

  const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000)

  // Collect all owner IDs and vendor user IDs to batch check notifications
  const ownerIds = Array.from(new Set(filtered.map((p) => p.store.ownerId)))

  // Batch: get recent notifications for all relevant owners
  const recentOwnerNotifs = await prisma.notification.findMany({
    where: {
      type: "LOW_STOCK",
      createdAt: { gte: oneDayAgo },
      userId: { in: ownerIds },
    },
    select: { userId: true },
  })
  const recentlyNotifiedOwners = new Set(recentOwnerNotifs.map((n) => n.userId))

  // Group low-stock products by owner
  const byOwner = new Map<string, typeof filtered>()
  for (const p of filtered) {
    const ownerId = p.store.ownerId
    if (!byOwner.has(ownerId)) byOwner.set(ownerId, [])
    byOwner.get(ownerId)!.push(p)
  }

  // Create owner notifications in batch
  const ownerNotifications = []
  for (const [ownerId, items] of Array.from(byOwner.entries())) {
    if (recentlyNotifiedOwners.has(ownerId)) continue

    const names = items.slice(0, 3).map((i) => i.name)
    const extra = items.length > 3 ? ` and ${items.length - 3} more` : ""

    ownerNotifications.push({
      userId: ownerId,
      type: "LOW_STOCK",
      title: `${items.length} item${items.length > 1 ? "s" : ""} low on stock`,
      message: `${names.join(", ")}${extra} need restocking`,
    })
  }

  if (ownerNotifications.length > 0) {
    await prisma.notification.createMany({ data: ownerNotifications })
  }

  // Batch: get all vendor assignments for affected stores
  const storeIds = Array.from(new Set(filtered.map((p) => p.store.id)))
  const assignments = await prisma.vendorStoreAssignment.findMany({
    where: { storeId: { in: storeIds }, status: "ACTIVE" },
    include: { vendor: { select: { userId: true } } },
  })

  const vendorUserIds = Array.from(new Set(assignments.map((a) => a.vendor.userId)))

  // Batch: get recent vendor notifications
  const recentVendorNotifs = await prisma.notification.findMany({
    where: {
      type: "LOW_STOCK",
      createdAt: { gte: oneDayAgo },
      userId: { in: vendorUserIds },
    },
    select: { userId: true },
  })
  const recentlyNotifiedVendors = new Set(recentVendorNotifs.map((n) => n.userId))

  // Group assignments by store for vendor notifications
  const vendorNotifications = []
  const notifiedVendorStores = new Set<string>()

  for (const p of filtered) {
    const storeAssignments = assignments.filter((a) => a.storeId === p.store.id)
    for (const a of storeAssignments) {
      const key = `${a.vendor.userId}-${p.store.id}`
      if (notifiedVendorStores.has(key)) continue
      if (recentlyNotifiedVendors.has(a.vendor.userId)) continue
      notifiedVendorStores.add(key)

      vendorNotifications.push({
        userId: a.vendor.userId,
        type: "LOW_STOCK",
        title: "Low stock detected",
        message: `${p.name} at ${p.store.name} is running low (${p.currentQuantity} remaining)`,
      })
    }
  }

  if (vendorNotifications.length > 0) {
    await prisma.notification.createMany({ data: vendorNotifications })
  }
}
