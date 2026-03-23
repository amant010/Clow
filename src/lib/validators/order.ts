import { z } from "zod"

export const createOrderSchema = z.object({
  storeId: z.string().min(1),
  notes: z.string().optional(),
  idempotencyKey: z.string().optional(),
  lineItems: z
    .array(
      z.object({
        productId: z.string().min(1),
        quantity: z.number().int().positive("Quantity must be positive"),
      })
    )
    .min(1, "Order must have at least one line item"),
})

export const updateOrderSchema = z.object({
  status: z.enum(["APPROVED", "REJECTED", "DELIVERED", "CANCELLED"]).optional(),
  notes: z.string().optional(),
})

export type CreateOrderInput = z.infer<typeof createOrderSchema>
export type UpdateOrderInput = z.infer<typeof updateOrderSchema>
