-- Tier 1 Backend Integration Migration
-- Adds vendor assignment status, product management fields, inventory audit log redesign

-- 1. VendorStoreAssignment: add status and invitedBy
ALTER TABLE "VendorStoreAssignment" ADD COLUMN IF NOT EXISTS "status" TEXT NOT NULL DEFAULT 'ACTIVE';
ALTER TABLE "VendorStoreAssignment" ADD COLUMN IF NOT EXISTS "invitedBy" TEXT;
CREATE INDEX IF NOT EXISTS "VendorStoreAssignment_storeId_status_idx" ON "VendorStoreAssignment"("storeId", "status");

-- 2. Product: add currentQuantity, lowStockThreshold, externalId, externalSync, updatedAt, deletedAt
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "currentQuantity" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "lowStockThreshold" INTEGER NOT NULL DEFAULT 10;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "externalId" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "externalSync" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "deletedAt" TIMESTAMP(3);
CREATE INDEX IF NOT EXISTS "Product_storeId_deletedAt_idx" ON "Product"("storeId", "deletedAt");
CREATE UNIQUE INDEX IF NOT EXISTS "Product_externalId_storeId_key" ON "Product"("externalId", "storeId");

-- 3. InventorySnapshot: redesign for audit log pattern
ALTER TABLE "InventorySnapshot" ADD COLUMN IF NOT EXISTS "quantityBefore" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "InventorySnapshot" ADD COLUMN IF NOT EXISTS "quantityAfter" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "InventorySnapshot" ADD COLUMN IF NOT EXISTS "quantityChange" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "InventorySnapshot" ADD COLUMN IF NOT EXISTS "reason" TEXT NOT NULL DEFAULT 'INITIAL';
ALTER TABLE "InventorySnapshot" ADD COLUMN IF NOT EXISTS "notes" TEXT;
ALTER TABLE "InventorySnapshot" ADD COLUMN IF NOT EXISTS "createdBy" TEXT;
CREATE INDEX IF NOT EXISTS "InventorySnapshot_productId_snapshotAt_idx" ON "InventorySnapshot"("productId", "snapshotAt");

-- 4. Order: add idempotencyKey and indexes
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "idempotencyKey" TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS "Order_idempotencyKey_key" ON "Order"("idempotencyKey");
CREATE INDEX IF NOT EXISTS "Order_storeId_status_idx" ON "Order"("storeId", "status");
CREATE INDEX IF NOT EXISTS "Order_vendorId_createdAt_idx" ON "Order"("vendorId", "createdAt");

-- 5. Notification: add index
CREATE INDEX IF NOT EXISTS "Notification_userId_read_createdAt_idx" ON "Notification"("userId", "read", "createdAt");

-- 6. Backfill: populate Product.currentQuantity from latest InventorySnapshot
UPDATE "Product" p
SET "currentQuantity" = COALESCE((
  SELECT s."quantity"
  FROM "InventorySnapshot" s
  WHERE s."productId" = p."id"
  ORDER BY s."snapshotAt" DESC
  LIMIT 1
), 0);

-- 7. Backfill: populate Product.lowStockThreshold from latest InventorySnapshot
UPDATE "Product" p
SET "lowStockThreshold" = COALESCE((
  SELECT s."lowStockThreshold"
  FROM "InventorySnapshot" s
  WHERE s."productId" = p."id"
  ORDER BY s."snapshotAt" DESC
  LIMIT 1
), 10);

-- 8. Backfill: populate InventorySnapshot audit fields from existing data
UPDATE "InventorySnapshot"
SET
  "quantityBefore" = 0,
  "quantityAfter" = "quantity",
  "quantityChange" = "quantity",
  "reason" = 'INITIAL'
WHERE "reason" = 'INITIAL' AND "quantityAfter" = 0;
