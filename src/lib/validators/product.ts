import { z } from "zod"

export const createProductSchema = z.object({
  name: z.string().min(1, "Name is required").max(200),
  sku: z
    .string()
    .min(1, "SKU is required")
    .max(50)
    .regex(/^[A-Za-z0-9\-]+$/, "SKU must be alphanumeric with hyphens only"),
  category: z.string().max(100).optional(),
  brand: z.string().max(100).optional(),
  unitCost: z.number().positive("Unit cost must be positive"),
  initialQuantity: z.number().int().nonnegative().default(0),
  lowStockThreshold: z.number().int().nonnegative().default(10),
})

export const updateProductSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  sku: z
    .string()
    .min(1)
    .max(50)
    .regex(/^[A-Za-z0-9\-]+$/, "SKU must be alphanumeric with hyphens only")
    .optional(),
  category: z.string().max(100).nullable().optional(),
  brand: z.string().max(100).nullable().optional(),
  unitCost: z.number().positive("Unit cost must be positive").optional(),
  lowStockThreshold: z.number().int().nonnegative().optional(),
})

export type CreateProductInput = z.infer<typeof createProductSchema>
export type UpdateProductInput = z.infer<typeof updateProductSchema>
