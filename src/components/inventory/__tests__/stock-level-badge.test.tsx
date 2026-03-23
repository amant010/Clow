import { describe, it, expect } from "vitest"
import { render, screen } from "@testing-library/react"
import { StockLevelBadge } from "../stock-level-badge"

describe("StockLevelBadge", () => {
  it("renders 'Out of Stock' when quantity is 0", () => {
    render(<StockLevelBadge quantity={0} threshold={10} />)
    expect(screen.getByText("Out of Stock")).toBeInTheDocument()
  })

  it("renders 'Low Stock' when quantity is at threshold", () => {
    render(<StockLevelBadge quantity={10} threshold={10} />)
    expect(screen.getByText("Low Stock")).toBeInTheDocument()
  })

  it("renders 'Low Stock' when quantity is below threshold", () => {
    render(<StockLevelBadge quantity={5} threshold={10} />)
    expect(screen.getByText("Low Stock")).toBeInTheDocument()
  })

  it("renders 'In Stock' when quantity is above threshold", () => {
    render(<StockLevelBadge quantity={50} threshold={10} />)
    expect(screen.getByText("In Stock")).toBeInTheDocument()
  })
})
