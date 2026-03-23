import { auth } from "@/lib/auth"
import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"

export async function getAuthSession() {
  const session = await auth()
  if (!session?.user) {
    return { session: null, error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) }
  }
  return { session, error: null }
}

export async function requireRole(allowedRoles: string[]) {
  const { session, error } = await getAuthSession()
  if (error) return { session: null, error }
  if (!allowedRoles.includes(session!.user.role)) {
    return { session: null, error: NextResponse.json({ error: "Forbidden" }, { status: 403 }) }
  }
  return { session, error: null }
}

export async function checkStoreAccess(userId: string, role: string, storeId: string): Promise<boolean> {
  if (role === "STORE_OWNER") {
    const store = await prisma.store.findFirst({
      where: { id: storeId, ownerId: userId },
    })
    return !!store
  }

  if (role === "VENDOR") {
    const vendor = await prisma.vendor.findUnique({
      where: { userId },
    })
    if (!vendor) return false

    const assignment = await prisma.vendorStoreAssignment.findFirst({
      where: { vendorId: vendor.id, storeId, status: "ACTIVE" },
    })
    return !!assignment
  }

  return false
}
