import { z } from "zod"

export const assignVendorSchema = z.object({
  vendorEmail: z.string().email("Valid email is required"),
})

export type AssignVendorInput = z.infer<typeof assignVendorSchema>
