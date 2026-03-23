import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { redirect, notFound } from "next/navigation"
import { checkStoreAccess } from "@/lib/auth-guard"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { VendorManagement } from "@/components/stores/vendor-management"
import { MapPin, Package, ShoppingCart, Users } from "lucide-react"
import Link from "next/link"
import { Button } from "@/components/ui/button"

export default async function StoreDetailPage({ params }: { params: { storeId: string } }) {
  const session = await auth()
  if (!session) redirect("/login")

  const hasAccess = await checkStoreAccess(session.user.id, session.user.role, params.storeId)
  if (!hasAccess) notFound()

  const store = await prisma.store.findUnique({
    where: { id: params.storeId },
    include: {
      owner: { select: { name: true, company: true } },
      _count: {
        select: {
          products: { where: { deletedAt: null } },
          orders: true,
          vendorAssignments: { where: { status: "ACTIVE" } },
        },
      },
    },
  })

  if (!store) notFound()

  const isOwner = session.user.role === "STORE_OWNER" && store.ownerId === session.user.id

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">{store.name}</h2>
          {store.address && (
            <p className="text-gray-500 flex items-center gap-1 mt-1">
              <MapPin className="h-4 w-4" /> {store.address}
            </p>
          )}
        </div>
        <Badge variant={store.posConnected ? "default" : "secondary"} className="text-sm">
          {store.posConnected ? `${store.posType?.toUpperCase()} Connected` : "POS Not Connected"}
        </Badge>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-500">Products</CardTitle>
            <Package className="h-4 w-4 text-gray-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{store._count.products}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-500">Orders</CardTitle>
            <ShoppingCart className="h-4 w-4 text-gray-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{store._count.orders}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-500">Vendors</CardTitle>
            <Users className="h-4 w-4 text-gray-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{store._count.vendorAssignments}</div>
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-wrap gap-3">
        {isOwner && (
          <Link href={`/stores/${store.id}/products`}>
            <Button variant="outline">
              <Package className="h-4 w-4 mr-2" /> Manage Products
            </Button>
          </Link>
        )}
        <Link href={`/inventory?storeId=${store.id}`}>
          <Button variant="outline">View Inventory</Button>
        </Link>
        <Link href={`/orders?storeId=${store.id}`}>
          <Button variant="outline">View Orders</Button>
        </Link>
      </div>

      {isOwner && !store.posConnected && (
        <div className="mt-4">
          {/* POS Connect Wizard can go here in the future */}
        </div>
      )}

      <VendorManagement storeId={store.id} isOwner={isOwner} />
    </div>
  )
}
