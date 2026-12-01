import { useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/core/supabase/supabaseClient'
import type { CheckoutFormValues } from '@/schemas/checkout.schema'
import { queryKeys } from './queryKeys'

export interface CreateOrderInput {
  customer: CheckoutFormValues
  items: Array<{ variantId: string; quantity: number }>
}

/**
 * Creates `orders` + `order_items` through the `place_order` RPC, which prices
 * every line from the catalog server-side and decrements stock atomically.
 */
async function createOrder({ customer, items }: CreateOrderInput): Promise<string> {
  const { data, error } = await supabase.rpc('place_order', {
    p_customer_name: customer.customerName,
    p_customer_email: customer.customerEmail,
    p_customer_phone: customer.customerPhone,
    p_shipping_address: customer.shippingAddress,
    p_items: items.map((item) => ({ variant_id: item.variantId, quantity: item.quantity })),
  })
  if (error) throw new Error(error.message)
  return data
}

export function useCreateOrder() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: createOrder,
    // Stock levels changed — refetch the catalog.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.productsRoot }),
  })
}
