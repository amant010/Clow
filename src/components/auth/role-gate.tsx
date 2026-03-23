"use client"

import { useSession } from "next-auth/react"

interface RoleGateProps {
  allowedRole: string
  children: React.ReactNode
  fallback?: React.ReactNode
}

export function RoleGate({ allowedRole, children, fallback = null }: RoleGateProps) {
  const { data: session } = useSession()
  if (session?.user?.role !== allowedRole) return <>{fallback}</>
  return <>{children}</>
}
