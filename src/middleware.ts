import { auth } from "@/lib/auth"
import { NextResponse } from "next/server"

const publicRoutes = ["/login", "/register", "/"]

export default auth((req) => {
  const { nextUrl, auth: session } = req
  const isLoggedIn = !!session?.user
  const pathname = nextUrl.pathname

  const isPublicRoute = publicRoutes.includes(pathname)
  if (isPublicRoute) {
    if (isLoggedIn && (pathname === "/login" || pathname === "/register")) {
      return NextResponse.redirect(new URL("/dashboard", nextUrl))
    }
    return NextResponse.next()
  }

  if (!isLoggedIn) {
    const loginUrl = new URL("/login", nextUrl)
    loginUrl.searchParams.set("callbackUrl", pathname)
    return NextResponse.redirect(loginUrl)
  }

  const userRole = session.user.role

  // Vendor-only routes
  // Only /orders/new is vendor-only; /inventory is accessible to both roles
  if (pathname === "/orders/new") {
    if (userRole !== "VENDOR") {
      return NextResponse.redirect(new URL("/dashboard", nextUrl))
    }
  }

  // Owner-only routes
  if (pathname.match(/\/stores\/.*\/connect/)) {
    if (userRole !== "STORE_OWNER") {
      return NextResponse.redirect(new URL("/dashboard", nextUrl))
    }
  }

  return NextResponse.next()
})

export const runtime = "nodejs"

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
}
