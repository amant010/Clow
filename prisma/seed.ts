import { PrismaClient } from "@prisma/client"
import bcrypt from "bcryptjs"

const prisma = new PrismaClient()

async function main() {
  // Clean existing data
  await prisma.notification.deleteMany()
  await prisma.orderLineItem.deleteMany()
  await prisma.order.deleteMany()
  await prisma.inventorySnapshot.deleteMany()
  await prisma.product.deleteMany()
  await prisma.vendorStoreAssignment.deleteMany()
  await prisma.vendor.deleteMany()
  await prisma.store.deleteMany()
  await prisma.user.deleteMany()

  const passwordHash = await bcrypt.hash("password123", 10)

  // --- Users ---
  const storeOwner1 = await prisma.user.create({
    data: {
      email: "sarah@freshmart.com",
      passwordHash,
      role: "STORE_OWNER",
      name: "Sarah Chen",
      company: "FreshMart Groceries",
    },
  })

  const storeOwner2 = await prisma.user.create({
    data: {
      email: "mike@cornerstore.com",
      passwordHash,
      role: "STORE_OWNER",
      name: "Mike Johnson",
      company: "Corner Store Co",
    },
  })

  const vendorUser1 = await prisma.user.create({
    data: {
      email: "alex@beverageco.com",
      passwordHash,
      role: "VENDOR",
      name: "Alex Rivera",
      company: "BeverageCo Distribution",
    },
  })

  const vendorUser2 = await prisma.user.create({
    data: {
      email: "jamie@snackworks.com",
      passwordHash,
      role: "VENDOR",
      name: "Jamie Park",
      company: "SnackWorks Inc",
    },
  })

  // --- Vendors ---
  const vendor1 = await prisma.vendor.create({
    data: { companyName: "BeverageCo Distribution", userId: vendorUser1.id },
  })

  const vendor2 = await prisma.vendor.create({
    data: { companyName: "SnackWorks Inc", userId: vendorUser2.id },
  })

  // --- Stores ---
  const store1 = await prisma.store.create({
    data: {
      name: "FreshMart Downtown",
      address: "123 Main St, Austin, TX 78701",
      ownerId: storeOwner1.id,
      posConnected: true,
      posType: "square",
    },
  })

  const store2 = await prisma.store.create({
    data: {
      name: "FreshMart Eastside",
      address: "456 Oak Ave, Austin, TX 78702",
      ownerId: storeOwner1.id,
      posConnected: false,
    },
  })

  const store3 = await prisma.store.create({
    data: {
      name: "Corner Store Main",
      address: "789 Elm Blvd, Austin, TX 78703",
      ownerId: storeOwner2.id,
      posConnected: true,
      posType: "square",
    },
  })

  // --- Vendor-Store Assignments ---
  await prisma.vendorStoreAssignment.createMany({
    data: [
      { vendorId: vendor1.id, storeId: store1.id },
      { vendorId: vendor1.id, storeId: store3.id },
      { vendorId: vendor2.id, storeId: store1.id },
      { vendorId: vendor2.id, storeId: store2.id },
    ],
  })

  // --- Products ---
  const beverageProducts = [
    { name: "Cola Classic 12-pack", sku: "BEV-001", category: "Beverages", brand: "BeverageCo", unitCost: 4.99 },
    { name: "Sparkling Water 6-pack", sku: "BEV-002", category: "Beverages", brand: "BeverageCo", unitCost: 3.49 },
    { name: "Orange Juice 64oz", sku: "BEV-003", category: "Beverages", brand: "BeverageCo", unitCost: 3.99 },
    { name: "Energy Drink 4-pack", sku: "BEV-004", category: "Beverages", brand: "BeverageCo", unitCost: 6.99 },
    { name: "Iced Tea 12-pack", sku: "BEV-005", category: "Beverages", brand: "BeverageCo", unitCost: 5.49 },
  ]

  const snackProducts = [
    { name: "Potato Chips Family Size", sku: "SNK-001", category: "Snacks", brand: "SnackWorks", unitCost: 3.99 },
    { name: "Pretzels 16oz", sku: "SNK-002", category: "Snacks", brand: "SnackWorks", unitCost: 2.99 },
    { name: "Trail Mix 12oz", sku: "SNK-003", category: "Snacks", brand: "SnackWorks", unitCost: 4.49 },
    { name: "Granola Bars 8-pack", sku: "SNK-004", category: "Snacks", brand: "SnackWorks", unitCost: 3.79 },
    { name: "Popcorn 3-pack", sku: "SNK-005", category: "Snacks", brand: "SnackWorks", unitCost: 4.29 },
  ]

  // Seed inventory amounts for variety
  const inventoryAmounts = [3, 25, 0, 42, 8, 15, 2, 35, 7, 20]

  for (const store of [store1, store2, store3]) {
    let idx = 0
    for (const p of beverageProducts) {
      const product = await prisma.product.create({
        data: { ...p, storeId: store.id },
      })
      await prisma.inventorySnapshot.create({
        data: {
          productId: product.id,
          quantity: inventoryAmounts[idx % inventoryAmounts.length],
          lowStockThreshold: 10,
        },
      })
      idx++
    }
    for (const p of snackProducts) {
      const product = await prisma.product.create({
        data: { ...p, storeId: store.id },
      })
      await prisma.inventorySnapshot.create({
        data: {
          productId: product.id,
          quantity: inventoryAmounts[idx % inventoryAmounts.length],
          lowStockThreshold: 10,
        },
      })
      idx++
    }
  }

  // --- Sample Orders ---
  const store1BevProducts = await prisma.product.findMany({
    where: { storeId: store1.id, brand: "BeverageCo" },
  })

  const order1 = await prisma.order.create({
    data: {
      vendorId: vendor1.id,
      storeId: store1.id,
      status: "PENDING",
      totalAmount: 0,
      notes: "Weekly restock - beverages running low",
    },
  })

  let total = 0
  for (const product of store1BevProducts.slice(0, 3)) {
    const qty = 12
    const lineTotal = qty * product.unitCost
    total += lineTotal
    await prisma.orderLineItem.create({
      data: {
        orderId: order1.id,
        productId: product.id,
        quantity: qty,
        unitCost: product.unitCost,
        lineTotal,
      },
    })
  }
  await prisma.order.update({
    where: { id: order1.id },
    data: { totalAmount: total },
  })

  await prisma.order.create({
    data: {
      vendorId: vendor1.id,
      storeId: store3.id,
      status: "APPROVED",
      totalAmount: 54.9,
      notes: "Approved - please deliver by Friday",
    },
  })

  await prisma.order.create({
    data: {
      vendorId: vendor2.id,
      storeId: store1.id,
      status: "DELIVERED",
      totalAmount: 89.55,
      notes: "Delivered on Monday",
    },
  })

  // --- Sample Notifications ---
  await prisma.notification.createMany({
    data: [
      {
        userId: vendorUser1.id,
        type: "LOW_STOCK",
        title: "Low Stock Alert",
        message: "Cola Classic 12-pack at FreshMart Downtown is below threshold (3 remaining)",
        read: false,
      },
      {
        userId: vendorUser1.id,
        type: "LOW_STOCK",
        title: "Low Stock Alert",
        message: "Energy Drink 4-pack at FreshMart Downtown is out of stock",
        read: false,
      },
      {
        userId: storeOwner1.id,
        type: "ORDER_SUBMITTED",
        title: "New Order Received",
        message: "BeverageCo Distribution submitted an order for FreshMart Downtown",
        read: false,
      },
      {
        userId: vendorUser1.id,
        type: "ORDER_APPROVED",
        title: "Order Approved",
        message: "Your order for Corner Store Main has been approved",
        read: true,
      },
      {
        userId: storeOwner2.id,
        type: "ORDER_DELIVERED",
        title: "Order Delivered",
        message: "BeverageCo Distribution marked an order as delivered",
        read: false,
      },
    ],
  })

  console.log("Seed data created successfully!")
  console.log("Demo accounts:")
  console.log("  Store Owner: sarah@freshmart.com / password123")
  console.log("  Store Owner: mike@cornerstore.com / password123")
  console.log("  Vendor Rep:  alex@beverageco.com / password123")
  console.log("  Vendor Rep:  jamie@snackworks.com / password123")
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
