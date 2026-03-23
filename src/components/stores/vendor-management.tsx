"use client"

import { useState, useEffect, useCallback } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Users, Plus, X, Search, Loader2 } from "lucide-react"

interface AssignedVendor {
  assignmentId: string
  vendorId: string
  companyName: string
  userName: string
  email: string
  assignedAt: string
  status: string
}

interface SearchResult {
  vendorId: string
  companyName: string
  userName: string
  email: string
}

export function VendorManagement({ storeId, isOwner }: { storeId: string; isOwner: boolean }) {
  const [vendors, setVendors] = useState<AssignedVendor[]>([])
  const [loading, setLoading] = useState(true)
  const [showAssign, setShowAssign] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const [searchResults, setSearchResults] = useState<SearchResult[]>([])
  const [searching, setSearching] = useState(false)
  const [assigning, setAssigning] = useState(false)
  const [removing, setRemoving] = useState<string | null>(null)
  const [error, setError] = useState("")

  const fetchVendors = useCallback(async () => {
    try {
      const res = await fetch(`/api/stores/${storeId}/vendors`)
      if (res.ok) {
        const data = await res.json()
        setVendors(data.vendors)
      }
    } catch {
      // silently fail
    } finally {
      setLoading(false)
    }
  }, [storeId])

  useEffect(() => {
    fetchVendors()
  }, [fetchVendors])

  useEffect(() => {
    if (searchQuery.length < 2) {
      setSearchResults([])
      return
    }

    const timeout = setTimeout(async () => {
      setSearching(true)
      try {
        const res = await fetch(`/api/vendors/search?q=${encodeURIComponent(searchQuery)}`)
        if (res.ok) {
          const data = await res.json()
          // Filter out already-assigned vendors
          const assignedIds = new Set(vendors.map((v) => v.vendorId))
          setSearchResults(data.vendors.filter((v: SearchResult) => !assignedIds.has(v.vendorId)))
        }
      } catch {
        // silently fail
      } finally {
        setSearching(false)
      }
    }, 300)

    return () => clearTimeout(timeout)
  }, [searchQuery, vendors])

  const handleAssign = async (email: string) => {
    setAssigning(true)
    setError("")
    try {
      const res = await fetch(`/api/stores/${storeId}/vendors`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ vendorEmail: email }),
      })

      if (res.ok) {
        setSearchQuery("")
        setSearchResults([])
        setShowAssign(false)
        await fetchVendors()
      } else {
        const data = await res.json()
        setError(data.error || "Failed to assign vendor")
      }
    } catch {
      setError("Failed to assign vendor")
    } finally {
      setAssigning(false)
    }
  }

  const handleRemove = async (vendorId: string) => {
    setRemoving(vendorId)
    setError("")
    try {
      const res = await fetch(`/api/stores/${storeId}/vendors/${vendorId}`, {
        method: "DELETE",
      })

      if (res.ok) {
        await fetchVendors()
      } else {
        const data = await res.json()
        setError(data.error || "Failed to remove vendor")
      }
    } catch {
      setError("Failed to remove vendor")
    } finally {
      setRemoving(null)
    }
  }

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Users className="h-5 w-5" /> Assigned Vendors
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse space-y-3">
            <div className="h-10 bg-gray-100 rounded" />
            <div className="h-10 bg-gray-100 rounded" />
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-lg flex items-center gap-2">
          <Users className="h-5 w-5" /> Assigned Vendors
          <Badge variant="secondary" className="ml-2">{vendors.length}</Badge>
        </CardTitle>
        {isOwner && (
          <Button size="sm" onClick={() => setShowAssign(!showAssign)}>
            <Plus className="h-4 w-4 mr-1" /> Assign Vendor
          </Button>
        )}
      </CardHeader>
      <CardContent className="space-y-4">
        {error && (
          <div className="text-sm text-red-600 bg-red-50 rounded-md px-3 py-2">{error}</div>
        )}

        {showAssign && (
          <div className="border rounded-lg p-4 space-y-3 bg-gray-50/50">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input
                placeholder="Search by vendor name or email..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>

            {searching && (
              <div className="flex items-center gap-2 text-sm text-gray-500">
                <Loader2 className="h-4 w-4 animate-spin" /> Searching...
              </div>
            )}

            {searchResults.length > 0 && (
              <div className="space-y-2">
                {searchResults.map((v) => (
                  <div
                    key={v.vendorId}
                    className="flex items-center justify-between p-2 rounded-md border bg-white"
                  >
                    <div>
                      <p className="font-medium text-sm">{v.companyName}</p>
                      <p className="text-xs text-gray-500">{v.userName} &middot; {v.email}</p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleAssign(v.email)}
                      disabled={assigning}
                    >
                      {assigning ? <Loader2 className="h-4 w-4 animate-spin" /> : "Assign"}
                    </Button>
                  </div>
                ))}
              </div>
            )}

            {searchQuery.length >= 2 && !searching && searchResults.length === 0 && (
              <p className="text-sm text-gray-500">No vendors found matching &ldquo;{searchQuery}&rdquo;</p>
            )}
          </div>
        )}

        {vendors.length === 0 ? (
          <div className="text-center py-6 text-gray-500">
            <Users className="h-8 w-8 mx-auto mb-2 text-gray-300" />
            <p className="text-sm">No vendors assigned yet</p>
            {isOwner && (
              <p className="text-xs mt-1">Click &ldquo;Assign Vendor&rdquo; to get started</p>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            {vendors.map((v) => (
              <div
                key={v.assignmentId}
                className="flex items-center justify-between p-3 rounded-md border hover:bg-gray-50 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-full bg-indigo-100 flex items-center justify-center">
                    <span className="text-sm font-medium text-indigo-700">
                      {v.companyName.charAt(0).toUpperCase()}
                    </span>
                  </div>
                  <div>
                    <p className="font-medium text-sm">{v.companyName}</p>
                    <p className="text-xs text-gray-500">{v.userName} &middot; {v.email}</p>
                  </div>
                </div>
                {isOwner && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-red-500 hover:text-red-700 hover:bg-red-50"
                    onClick={() => handleRemove(v.vendorId)}
                    disabled={removing === v.vendorId}
                  >
                    {removing === v.vendorId ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <X className="h-4 w-4" />
                    )}
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
