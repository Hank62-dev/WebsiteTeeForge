import { z } from 'zod'

export const checkoutSchema = z.object({
  customerName: z.string().trim().min(2, 'Please enter your full name').max(120),
  customerEmail: z.email('Please enter a valid email address'),
  customerPhone: z
    .string()
    .trim()
    .regex(/^\+?[0-9\s\-().]{8,20}$/, 'Please enter a valid phone number'),
  shippingAddress: z.string().trim().min(10, 'Please enter your full shipping address').max(500),
})

export type CheckoutFormValues = z.infer<typeof checkoutSchema>
