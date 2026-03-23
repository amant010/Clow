import { z } from "zod"

export const ADJUSTMENT_REASONS = [
  "INITIAL",
  "MANUAL_COUNT",
  "RECEIPT",
  "SALE",
  "RETURN",
  "DAMAGE",
  "POS_SYNC",
  "ADJUSTMENT",
] as const

export type AdjustmentReason = (typeof ADJUSTMENT_REASONS)[number]

export const stockAdjustmentSchema = z
  .object({
    quantity: z.number().int().nonnegative().optional(),
    quantityChange: z.number().int().optional(),
    reason: z.enum(ADJUSTMENT_REASONS),
    notes: z.string().max(500).optional(),
  })
  .refine(
    (data) => {
      const hasAbsolute = data.quantity !== undefined
      const hasDelta = data.quantityChange !== undefined
      return (hasAbsolute && !hasDelta) || (!hasAbsolute && hasDelta)
    },
    {
      message: "Provide either 'quantity' (absolute) or 'quantityChange' (delta), not both",
    }
  )

export type StockAdjustmentInput = z.infer<typeof stockAdjustmentSchema>
