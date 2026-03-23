import { NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

export async function GET() {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const userId = session.user.id
  const role = session.user.role
  const now = new Date()

  try {
    if (role === "VENDOR") {
      return NextResponse.json(await getVendorAnalytics(userId, now))
    }
    return NextResponse.json(await getOwnerAnalytics(userId, now))
  } catch {
    return NextResponse.json({ error: "Failed to fetch analytics" }, { status: 500 })
  }
}

async function getVendorAnalytics(userId: string, now: Date) {
  const vendor = await prisma.vendor.findUnique({ where: { userId } })
  if (!vendor) return { error: "Vendor not found" }

  const assignments = await prisma.vendorStoreAssignment.findMany({
    where: { vendorId: vendor.id, status: "ACTIVE" },
    select: { storeId: true },
  })
  const storeIds = assignments.map((a) => a.storeId)

  // Get orders for the last 6 months
  const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1)
  const orders = await prisma.order.findMany({
    where: {
      vendorId: vendor.id,
      createdAt: { gte: sixMonthsAgo },
    },
    select: { totalAmount: true, status: true, createdAt: true },
    orderBy: { createdAt: "asc" },
  })

  // Monthly revenue trend
  const monthlyRevenue = buildMonthlyData(orders, now, 6)

  // Order status distribution
  const statusCounts = orders.reduce((acc, o) => {
    acc[o.status] = (acc[o.status] || 0) + 1
    return acc
  }, {} as Record<string, number>)

  const orderStatusDistribution = [
    { name: "Pending", value: statusCounts["PENDING"] || 0, color: "#f59e0b" },
    { name: "Approved", value: statusCounts["APPROVED"] || 0, color: "#10b981" },
    { name: "Rejected", value: statusCounts["REJECTED"] || 0, color: "#ef4444" },
    { name: "Delivered", value: statusCounts["DELIVERED"] || 0, color: "#6366f1" },
  ]

  // Inventory by category (using denormalized Product fields)
  const products = await prisma.product.findMany({
    where: { storeId: { in: storeIds }, deletedAt: null },
  })

  const categoryData: Record<string, { total: number; lowStock: number }> = {}
  for (const p of products) {
    const cat = p.category || "Uncategorized"
    if (!categoryData[cat]) categoryData[cat] = { total: 0, lowStock: 0 }
    categoryData[cat].total += p.currentQuantity
    if (p.currentQuantity <= p.lowStockThreshold) categoryData[cat].lowStock++
  }

  const inventoryByCategory = Object.entries(categoryData)
    .map(([name, data]) => ({ name, total: data.total, lowStock: data.lowStock }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 8)

  // Weekly order volume (last 4 weeks)
  const fourWeeksAgo = new Date(now.getTime() - 28 * 24 * 60 * 60 * 1000)
  const recentOrders = await prisma.order.findMany({
    where: {
      vendorId: vendor.id,
      createdAt: { gte: fourWeeksAgo },
    },
    select: { createdAt: true, totalAmount: true },
  })

  const weeklyVolume = buildWeeklyData(recentOrders, now)

  return {
    monthlyRevenue,
    orderStatusDistribution,
    inventoryByCategory,
    weeklyVolume,
  }
}

async function getOwnerAnalytics(userId: string, now: Date) {
  const stores = await prisma.store.findMany({
    where: { ownerId: userId },
    select: { id: true, name: true },
  })
  const storeIds = stores.map((s) => s.id)

  // Orders for the last 6 months
  const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1)
  const orders = await prisma.order.findMany({
    where: {
      storeId: { in: storeIds },
      createdAt: { gte: sixMonthsAgo },
    },
    select: { totalAmount: true, status: true, createdAt: true, storeId: true },
    orderBy: { createdAt: "asc" },
  })

  // Monthly revenue trend
  const monthlyRevenue = buildMonthlyData(orders, now, 6)

  // Order status distribution
  const statusCounts = orders.reduce((acc, o) => {
    acc[o.status] = (acc[o.status] || 0) + 1
    return acc
  }, {} as Record<string, number>)

  const orderStatusDistribution = [
    { name: "Pending", value: statusCounts["PENDING"] || 0, color: "#f59e0b" },
    { name: "Approved", value: statusCounts["APPROVED"] || 0, color: "#10b981" },
    { name: "Rejected", value: statusCounts["REJECTED"] || 0, color: "#ef4444" },
    { name: "Delivered", value: statusCounts["DELIVERED"] || 0, color: "#6366f1" },
  ]

  // Revenue by store
  const revenueByStore: Record<string, number> = {}
  for (const o of orders) {
    const store = stores.find((s) => s.id === o.storeId)
    const name = store?.name || "Unknown"
    revenueByStore[name] = (revenueByStore[name] || 0) + o.totalAmount
  }

  const storeRevenue = Object.entries(revenueByStore)
    .map(([name, revenue]) => ({ name, revenue }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 8)

  // Weekly order volume (last 4 weeks)
  const fourWeeksAgo = new Date(now.getTime() - 28 * 24 * 60 * 60 * 1000)
  const recentOrders = await prisma.order.findMany({
    where: {
      storeId: { in: storeIds },
      createdAt: { gte: fourWeeksAgo },
    },
    select: { createdAt: true, totalAmount: true },
  })

  const weeklyVolume = buildWeeklyData(recentOrders, now)

  // Inventory health across stores (using denormalized Product fields)
  const ownerProducts = await prisma.product.findMany({
    where: { storeId: { in: storeIds }, deletedAt: null },
    include: { store: { select: { name: true } } },
  })

  const storeHealth: Record<string, { inStock: number; low: number; out: number }> = {}
  for (const p of ownerProducts) {
    const sName = p.store.name
    if (!storeHealth[sName]) storeHealth[sName] = { inStock: 0, low: 0, out: 0 }
    if (p.currentQuantity === 0) storeHealth[sName].out++
    else if (p.currentQuantity <= p.lowStockThreshold) storeHealth[sName].low++
    else storeHealth[sName].inStock++
  }

  const inventoryHealth = Object.entries(storeHealth).map(([name, data]) => ({
    name,
    ...data,
  }))

  return {
    monthlyRevenue,
    orderStatusDistribution,
    storeRevenue,
    weeklyVolume,
    inventoryHealth,
  }
}

function buildMonthlyData(
  orders: { totalAmount: number; createdAt: Date }[],
  now: Date,
  months: number
) {
  const data = []
  for (let i = months - 1; i >= 0; i--) {
    const date = new Date(now.getFullYear(), now.getMonth() - i, 1)
    const month = date.toLocaleString("en-US", { month: "short" })
    const year = date.getFullYear()
    const monthOrders = orders.filter((o) => {
      const d = new Date(o.createdAt)
      return d.getMonth() === date.getMonth() && d.getFullYear() === date.getFullYear()
    })
    data.push({
      month: `${month} ${year}`,
      revenue: monthOrders.reduce((sum, o) => sum + o.totalAmount, 0),
      orders: monthOrders.length,
    })
  }
  return data
}

function buildWeeklyData(
  orders: { totalAmount: number; createdAt: Date }[],
  now: Date
) {
  const data = []
  for (let i = 3; i >= 0; i--) {
    const weekStart = new Date(now.getTime() - (i + 1) * 7 * 24 * 60 * 60 * 1000)
    const weekEnd = new Date(now.getTime() - i * 7 * 24 * 60 * 60 * 1000)
    const weekOrders = orders.filter((o) => {
      const d = new Date(o.createdAt)
      return d >= weekStart && d < weekEnd
    })
    data.push({
      week: `Week ${4 - i}`,
      orders: weekOrders.length,
      revenue: weekOrders.reduce((sum, o) => sum + o.totalAmount, 0),
    })
  }
  return data
}
