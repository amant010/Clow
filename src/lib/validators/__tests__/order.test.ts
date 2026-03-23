import { describe, it, expect } from "vitest"
import { createOrderSchema, updateOrderSchema } from "../order"

describe("createOrderSchema", () => {
  const validInput = {
    storeId: "store-123",
    notes: "Rush delivery",
    lineItems: [
      { productId: "prod-1", quantity: 10 },
      { productId: "prod-2", quantity: 5 },
    ],
  }

  it("accepts valid input", () => {
    const result = createOrderSchema.safeParse(validInput)
    expect(result.success).toBe(true)
  })

  it("accepts input without notes", () => {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { notes, ...withoutNotes } = validInput
    const result = createOrderSchema.safeParse(withoutNotes)
    expect(result.success).toBe(true)
  })

  it("rejects empty line items", () => {
    const result = createOrderSchema.safeParse({
      ...validInput,
      lineItems: [],
    })
    expect(result.success).toBe(false)
  })

  it("rejects non-positive quantity", () => {
    const result = createOrderSchema.safeParse({
      ...validInput,
      lineItems: [{ productId: "prod-1", quantity: 0 }],
    })
    expect(result.success).toBe(false)
  })

  it("rejects missing storeId", () => {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { storeId, ...withoutStore } = validInput
    const result = createOrderSchema.safeParse(withoutStore)
    expect(result.success).toBe(false)
  })
})

describe("updateOrderSchema", () => {
  it("accepts valid status", () => {
    const result = updateOrderSchema.safeParse({ status: "APPROVED" })
    expect(result.success).toBe(true)
  })

  it("accepts REJECTED status", () => {
    const result = updateOrderSchema.safeParse({ status: "REJECTED" })
    expect(result.success).toBe(true)
  })

  it("accepts DELIVERED status", () => {
    const result = updateOrderSchema.safeParse({ status: "DELIVERED" })
    expect(result.success).toBe(true)
  })

  it("rejects invalid status", () => {
    const result = updateOrderSchema.safeParse({ status: "CANCELLED" })
    expect(result.success).toBe(false)
  })
})
