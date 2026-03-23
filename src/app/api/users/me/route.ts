import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { getAuthSession } from "@/lib/auth-guard"

export async function GET() {
  const { session, error } = await getAuthSession()
  if (error) return error

  const user = await prisma.user.findUnique({
    where: { id: session!.user.id },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      company: true,
      createdAt: true,
    },
  })

  return NextResponse.json(user)
}

export async function PATCH(request: Request) {
  const { session, error } = await getAuthSession()
  if (error) return error

  const body = await request.json()
  const { name, company } = body

  const updated = await prisma.user.update({
    where: { id: session!.user.id },
    data: {
      ...(name ? { name } : {}),
      ...(company !== undefined ? { company } : {}),
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      company: true,
    },
  })

  return NextResponse.json(updated)
}
