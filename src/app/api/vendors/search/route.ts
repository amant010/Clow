import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { getAuthSession } from "@/lib/auth-guard"

// GET /api/vendors/search?q=term — Search vendors by company name or email
export async function GET(request: NextRequest) {
  const { session, error } = await getAuthSession()
  if (error) return error

  if (session!.user.role !== "STORE_OWNER") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  const q = request.nextUrl.searchParams.get("q")
  if (!q || q.length < 2) {
    return NextResponse.json({ vendors: [] })
  }

  const vendors = await prisma.vendor.findMany({
    where: {
      OR: [
        { companyName: { contains: q, mode: "insensitive" } },
        { user: { email: { contains: q, mode: "insensitive" } } },
        { user: { name: { contains: q, mode: "insensitive" } } },
      ],
    },
    select: {
      id: true,
      companyName: true,
      user: { select: { id: true, name: true, email: true } },
    },
    take: 10,
  })

  return NextResponse.json({
    vendors: vendors.map((v) => ({
      vendorId: v.id,
      companyName: v.companyName,
      userName: v.user.name,
      email: v.user.email,
    })),
  })
}
