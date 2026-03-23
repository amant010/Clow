import { NextRequest, NextResponse } from "next/server"
import { checkAndCreateLowStockAlerts } from "@/lib/notifications"

export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("authorization")
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  await checkAndCreateLowStockAlerts()
  return NextResponse.json({ ok: true })
}
