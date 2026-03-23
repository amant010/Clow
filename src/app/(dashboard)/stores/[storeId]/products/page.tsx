import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { redirect, notFound } from "next/navigation"
import { ProductManagement } from "@/components/products/product-management"

export default async function StoreProductsPage({ params }: { params: { storeId: string } }) {
  const session = await auth()
  if (!session) redirect("/login")

  if (session.user.role !== "STORE_OWNER") {
    redirect("/dashboard")
  }

  const store = await prisma.store.findFirst({
    where: { id: params.storeId, ownerId: session.user.id },
  })

  if (!store) notFound()

  return (
    <div>
      <div className="mb-6">
        <p className="text-sm text-gray-500">
          <a href={`/stores/${store.id}`} className="hover:underline">{store.name}</a> / Products
        </p>
      </div>
      <ProductManagement storeId={store.id} />
    </div>
  )
}
