import { describe, it, expect } from "vitest"
import { render, screen } from "@testing-library/react"
import { OrderStatusBadge } from "../order-status-badge"

describe("OrderStatusBadge", () => {
  it("renders 'Pending' for PENDING status", () => {
    render(<OrderStatusBadge status="PENDING" />)
    expect(screen.getByText("Pending")).toBeInTheDocument()
  })

  it("renders 'Approved' for APPROVED status", () => {
    render(<OrderStatusBadge status="APPROVED" />)
    expect(screen.getByText("Approved")).toBeInTheDocument()
  })

  it("renders 'Rejected' for REJECTED status", () => {
    render(<OrderStatusBadge status="REJECTED" />)
    expect(screen.getByText("Rejected")).toBeInTheDocument()
  })

  it("renders 'Delivered' for DELIVERED status", () => {
    render(<OrderStatusBadge status="DELIVERED" />)
    expect(screen.getByText("Delivered")).toBeInTheDocument()
  })

  it("renders raw status for unknown status", () => {
    render(<OrderStatusBadge status="UNKNOWN" />)
    expect(screen.getByText("UNKNOWN")).toBeInTheDocument()
  })
})
