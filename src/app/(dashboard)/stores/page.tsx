import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { redirect } from "next/navigation"
import { StoreList } from "@/components/stores/store-list"
import { CreateStoreButton } from "@/components/stores/create-store-button"
import { Card, CardContent } from "@/components/ui/card"
import { Store as StoreIcon } from "lucide-react"

export default async function StoresPage() {
  const session = await auth()
  if (!session) redirect("/login")

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let stores: any[]

  if (session.user.role === "STORE_OWNER") {
    stores = await prisma.store.findMany({
      where: { ownerId: session.user.id },
      include: { _count: { select: { products: true, orders: true } } },
      orderBy: { createdAt: "desc" },
    })
  } else {
    const vendor = await prisma.vendor.findUnique({ where: { userId: session.user.id } })
    if (!vendor) {
      stores = []
    } else {
      const assignments = await prisma.vendorStoreAssignment.findMany({
        where: { vendorId: vendor.id },
        include: {
          store: { include: { _count: { select: { products: true, orders: true } } } },
        },
      })
      stores = assignments.map((a) => a.store)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-gray-900">
            {session.user.role === "STORE_OWNER" ? "My Stores" : "Assigned Stores"}
          </h2>
          <p className="text-gray-500 text-sm mt-1">
            {session.user.role === "STORE_OWNER"
              ? "Manage your retail locations"
              : "Stores you supply products to"}
          </p>
        </div>
        {session.user.role === "STORE_OWNER" && <CreateStoreButton />}
      </div>

      {stores.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <div className="flex justify-center mb-4">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gray-100">
                <StoreIcon className="h-8 w-8 text-gray-400" />
              </div>
            </div>
            <h3 className="text-lg font-semibold text-gray-900 mb-1">No stores yet</h3>
            <p className="text-sm text-gray-500 max-w-sm mx-auto mb-4">
              {session.user.role === "STORE_OWNER"
                ? "Create your first store to start managing inventory and orders."
                : "You haven't been assigned to any stores yet."}
            </p>
            {session.user.role === "STORE_OWNER" && <CreateStoreButton />}
          </CardContent>
        </Card>
      ) : (
        <StoreList stores={stores} />
      )}
    </div>
  )
}
