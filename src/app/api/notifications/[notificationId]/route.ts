import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { getAuthSession } from "@/lib/auth-guard"

export async function PATCH(
  request: Request,
  { params }: { params: { notificationId: string } }
) {
  const { session, error } = await getAuthSession()
  if (error) return error

  const notification = await prisma.notification.findFirst({
    where: { id: params.notificationId, userId: session!.user.id },
  })

  if (!notification) {
    return NextResponse.json({ error: "Not found" }, { status: 404 })
  }

  const body = await request.json()

  await prisma.notification.update({
    where: { id: params.notificationId },
    data: { read: body.read ?? true },
  })

  return NextResponse.json({ message: "Updated" })
}
