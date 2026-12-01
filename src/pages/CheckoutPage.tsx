import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link } from 'react-router-dom'
import { CheckCircle2, Loader2, ShoppingBag } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { COMMERCE, ROUTES } from '@/core/config/appConfig'
import { useCreateOrder } from '@/hooks/queries/useCreateOrder'
import { formatPrice } from '@/lib/format'
import { checkoutSchema, type CheckoutFormValues } from '@/schemas/checkout.schema'
import { formatSizeLabel } from '@/schemas/product.schema'
import { selectCartTotal, useCartStore } from '@/store/useCartStore'

const FIELDS: Array<{
  name: keyof CheckoutFormValues
  label: string
  type: string
  autoComplete: string
  placeholder: string
}> = [
  { name: 'customerName', label: 'Full name', type: 'text', autoComplete: 'name', placeholder: 'Nguyen Van A' },
  { name: 'customerEmail', label: 'Email', type: 'email', autoComplete: 'email', placeholder: 'you@example.com' },
  { name: 'customerPhone', label: 'Phone', type: 'tel', autoComplete: 'tel', placeholder: '+84 912 345 678' },
  {
    name: 'shippingAddress',
    label: 'Shipping address',
    type: 'text',
    autoComplete: 'street-address',
    placeholder: 'Street, ward, district, city',
  },
]

export function CheckoutPage() {
  const items = useCartStore((s) => s.items)
  const total = useCartStore(selectCartTotal)
  const clearCart = useCartStore((s) => s.clear)
  const createOrder = useCreateOrder()
  const [orderId, setOrderId] = useState<string | null>(null)

  const form = useForm<CheckoutFormValues>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: { customerName: '', customerEmail: '', customerPhone: '', shippingAddress: '' },
  })

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const id = await createOrder.mutateAsync({
        customer: values,
        items: items.map((item) => ({ variantId: item.variantId, quantity: item.quantity })),
      })
      setOrderId(id)
      clearCart()
      toast.success('Order placed!')
    } catch (error) {
      toast.error('Could not place your order', {
        description: error instanceof Error ? error.message : 'Unknown error',
      })
    }
  })

  if (orderId) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center gap-4 px-4 text-center">
        <CheckCircle2 className="size-14 text-green-600" />
        <h1 className="text-3xl font-bold">Thank you!</h1>
        <p className="text-muted-foreground">
          Your order <span className="font-mono text-foreground">#{orderId.slice(0, 8)}</span> has been received.
          We&apos;ll email you once it ships.
        </p>
        <Button asChild>
          <Link to={ROUTES.catalog}>Continue shopping</Link>
        </Button>
      </div>
    )
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center gap-4 px-4 text-center">
        <ShoppingBag className="size-12 text-muted-foreground" />
        <h1 className="text-2xl font-bold">Your cart is empty</h1>
        <Button asChild>
          <Link to={ROUTES.catalog}>Browse products</Link>
        </Button>
      </div>
    )
  }

  return (
    <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:px-6 lg:grid-cols-[1fr_380px] lg:px-8">
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">Checkout</CardTitle>
          <CardDescription>Guest checkout — no account needed.</CardDescription>
        </CardHeader>
        <form onSubmit={onSubmit} noValidate>
          <CardContent className="space-y-5">
            {FIELDS.map((field) => {
              const error = form.formState.errors[field.name]
              return (
                <div key={field.name} className="space-y-2">
                  <Label htmlFor={field.name}>{field.label}</Label>
                  <Input
                    id={field.name}
                    type={field.type}
                    autoComplete={field.autoComplete}
                    placeholder={field.placeholder}
                    aria-invalid={Boolean(error)}
                    {...form.register(field.name)}
                  />
                  {error && <p className="text-sm text-destructive">{error.message}</p>}
                </div>
              )
            })}
          </CardContent>
          <CardFooter className="mt-6">
            <Button type="submit" size="lg" className="w-full" disabled={createOrder.isPending}>
              {createOrder.isPending && <Loader2 className="animate-spin" />}
              Place order · {formatPrice(total)}
            </Button>
          </CardFooter>
        </form>
      </Card>

      <Card className="h-fit lg:sticky lg:top-24">
        <CardHeader>
          <CardTitle>Order summary</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {items.map((item) => (
            <div key={item.variantId} className="flex gap-3">
              <img src={item.thumbnailUrl} alt={item.name} className="h-16 w-14 rounded-md bg-muted object-cover" />
              <div className="min-w-0 flex-1 text-sm">
                <p className="truncate font-medium">{item.name}</p>
                <p className="text-muted-foreground">
                  {item.colorName} · {formatSizeLabel(item.size)} · ×{item.quantity}
                </p>
              </div>
              <p className="text-sm font-medium">{formatPrice(item.unitPrice * item.quantity)}</p>
            </div>
          ))}
          <Separator />
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Shipping</span>
            <span>{COMMERCE.freeShippingLabel}</span>
          </div>
          <div className="flex justify-between text-lg font-semibold">
            <span>Total</span>
            <span>{formatPrice(total)}</span>
          </div>
          <p className="text-xs text-muted-foreground">Final prices are confirmed by the server when you place the order.</p>
        </CardContent>
      </Card>
    </div>
  )
}
