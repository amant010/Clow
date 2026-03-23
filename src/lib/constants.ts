export const ROLES = {
  VENDOR: "VENDOR",
  STORE_OWNER: "STORE_OWNER",
} as const

export type Role = (typeof ROLES)[keyof typeof ROLES]

export const ORDER_STATUSES = {
  PENDING: "PENDING",
  APPROVED: "APPROVED",
  REJECTED: "REJECTED",
  DELIVERED: "DELIVERED",
} as const

export type OrderStatus = (typeof ORDER_STATUSES)[keyof typeof ORDER_STATUSES]

export const NOTIFICATION_TYPES = {
  LOW_STOCK: "LOW_STOCK",
  ORDER_SUBMITTED: "ORDER_SUBMITTED",
  ORDER_APPROVED: "ORDER_APPROVED",
  ORDER_REJECTED: "ORDER_REJECTED",
  ORDER_DELIVERED: "ORDER_DELIVERED",
  POS_CONNECTED: "POS_CONNECTED",
} as const

export const VENDOR_NAV_ITEMS = [
  { label: "Dashboard", href: "/dashboard", icon: "LayoutDashboard" },
  { label: "Inventory", href: "/inventory", icon: "Package" },
  { label: "Stores", href: "/stores", icon: "Store" },
  { label: "Orders", href: "/orders", icon: "ShoppingCart" },
  { label: "Notifications", href: "/notifications", icon: "Bell" },
  { label: "Settings", href: "/settings", icon: "Settings" },
]

export const OWNER_NAV_ITEMS = [
  { label: "Dashboard", href: "/dashboard", icon: "LayoutDashboard" },
  { label: "My Stores", href: "/stores", icon: "Store" },
  { label: "Orders", href: "/orders", icon: "ShoppingCart" },
  { label: "Notifications", href: "/notifications", icon: "Bell" },
  { label: "Settings", href: "/settings", icon: "Settings" },
]
