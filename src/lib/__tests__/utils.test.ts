import { describe, it, expect } from "vitest"
import { cn, formatCurrency, formatDate } from "../utils"

describe("cn", () => {
  it("merges class names", () => {
    expect(cn("px-2", "py-1")).toBe("px-2 py-1")
  })

  it("handles conditional classes", () => {
    expect(cn("base", false && "hidden", "visible")).toBe("base visible")
  })

  it("resolves tailwind conflicts", () => {
    expect(cn("px-2", "px-4")).toBe("px-4")
  })
})

describe("formatCurrency", () => {
  it("formats positive amounts", () => {
    expect(formatCurrency(10.5)).toBe("$10.50")
  })

  it("formats zero", () => {
    expect(formatCurrency(0)).toBe("$0.00")
  })

  it("formats large amounts with commas", () => {
    expect(formatCurrency(1234.56)).toBe("$1,234.56")
  })

  it("formats negative amounts", () => {
    expect(formatCurrency(-5)).toBe("-$5.00")
  })
})

describe("formatDate", () => {
  it("formats a Date object", () => {
    const date = new Date("2024-06-15T14:30:00Z")
    const result = formatDate(date)
    expect(result).toContain("Jun")
    expect(result).toContain("15")
    expect(result).toContain("2024")
  })

  it("formats an ISO string", () => {
    const result = formatDate("2024-01-01T10:00:00Z")
    expect(result).toContain("Jan")
    expect(result).toContain("1")
    expect(result).toContain("2024")
  })
})
