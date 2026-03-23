import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { getAuthSession } from "@/lib/auth-guard"

export async function GET(request: NextRequest) {
  const { session, error } = await getAuthSession()
  if (error) return error

  const searchParams = request.nextUrl.searchParams
  const unreadOnly = searchParams.get("unreadOnly") === "true"
  const limit = parseInt(searchParams.get("limit") || "20")
  const offset = parseInt(searchParams.get("offset") || "0")

  const where = {
    userId: session!.user.id,
    ...(unreadOnly ? { read: false } : {}),
  }

  const [notifications, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: limit,
      skip: offset,
    }),
    prisma.notification.count({
      where: { userId: session!.user.id, read: false },
    }),
  ])

  return NextResponse.json({ notifications, unreadCount })
}
