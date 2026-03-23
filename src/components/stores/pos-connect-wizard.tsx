"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog"
import { CheckCircle, Loader2, Wifi } from "lucide-react"
import { toast } from "sonner"
import { useRouter } from "next/navigation"

export function PosConnectWizard({ storeId, storeName }: { storeId: string; storeName: string }) {
  const router = useRouter()
  const [showDialog, setShowDialog] = useState(false)
  const [connecting, setConnecting] = useState(false)
  const [connected, setConnected] = useState(false)

  async function handleConnect() {
    setConnecting(true)

    // Simulate OAuth delay
    await new Promise((r) => setTimeout(r, 2000))

    const res = await fetch(`/api/stores/${storeId}/connect`, {
      method: "POST",
    })

    if (res.ok) {
      setConnected(true)
      toast.success("POS connected successfully!")
      setTimeout(() => {
        setShowDialog(false)
        router.refresh()
      }, 1500)
    } else {
      const data = await res.json()
      toast.error(data.error || "Connection failed")
      setConnecting(false)
    }
  }

  return (
    <>
      <Card className="border-dashed border-2">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Wifi className="h-5 w-5" />
            Connect Point of Sale
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-gray-500 mb-4">
            Connect your Square POS to enable real-time inventory tracking for {storeName}.
          </p>
          <Button onClick={() => setShowDialog(true)}>
            Connect Square POS
          </Button>
        </CardContent>
      </Card>

      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Connect Square POS</DialogTitle>
            <DialogDescription>
              Authorize Clow to access your Square account data.
            </DialogDescription>
          </DialogHeader>

          {connected ? (
            <div className="flex flex-col items-center py-8 gap-3">
              <CheckCircle className="h-12 w-12 text-green-500" />
              <p className="font-medium text-green-700">Connected Successfully!</p>
              <p className="text-sm text-gray-500">
                Inventory data is now syncing for {storeName}
              </p>
            </div>
          ) : (
            <>
              <div className="space-y-3 py-4">
                <p className="text-sm font-medium">Clow will access:</p>
                <ul className="space-y-2 text-sm text-gray-600">
                  <li className="flex items-center gap-2">
                    <CheckCircle className="h-4 w-4 text-green-500" /> Read inventory levels
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle className="h-4 w-4 text-green-500" /> Read product catalog
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle className="h-4 w-4 text-green-500" /> Read sales data
                  </li>
                </ul>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setShowDialog(false)} disabled={connecting}>
                  Cancel
                </Button>
                <Button onClick={handleConnect} disabled={connecting}>
                  {connecting ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Connecting...
                    </>
                  ) : (
                    "Authorize"
                  )}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
