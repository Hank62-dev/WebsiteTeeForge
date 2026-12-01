import { Link } from 'react-router-dom'
import { Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { COMMERCE, ROUTES } from '@/core/config/appConfig'
import { formatPrice } from '@/lib/format'
import { formatSizeLabel } from '@/schemas/product.schema'
import { selectCartCount, selectCartTotal, useCartStore, type CartItem } from '@/store/useCartStore'

export function CartSheet() {
  const isOpen = useCartStore((s) => s.isOpen)
  const setOpen = useCartStore((s) => s.setOpen)
  const items = useCartStore((s) => s.items)
  const count = useCartStore(selectCartCount)
  const total = useCartStore(selectCartTotal)

  return (
    <Sheet open={isOpen} onOpenChange={setOpen}>
      <SheetContent className="flex w-full flex-col gap-0 sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Your Cart</SheetTitle>
          <SheetDescription>{count === 0 ? 'Nothing here yet.' : `${count} item${count > 1 ? 's' : ''}`}</SheetDescription>
        </SheetHeader>

        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center text-muted-foreground">
            <ShoppingBag className="size-12" />
            <p>Try something on in the 3D studio, then add it here.</p>
            <Button asChild onClick={() => setOpen(false)}>
              <Link to={ROUTES.catalog}>Start shopping</Link>
            </Button>
          </div>
        ) : (
          <>
            <ScrollArea className="min-h-0 flex-1 px-4">
              <ul className="space-y-4 py-2">
                {items.map((item) => (
                  <CartLine key={item.variantId} item={item} />
                ))}
              </ul>
            </ScrollArea>
            <SheetFooter className="gap-3 border-t">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Shipping</span>
                <span>{COMMERCE.freeShippingLabel}</span>
              </div>
              <div className="flex justify-between text-lg font-semibold">
                <span>Total</span>
                <span>{formatPrice(total)}</span>
              </div>
              <Button asChild size="lg" onClick={() => setOpen(false)}>
                <Link to={ROUTES.checkout}>Checkout</Link>
              </Button>
            </SheetFooter>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}

function CartLine({ item }: { item: CartItem }) {
  const updateQuantity = useCartStore((s) => s.updateQuantity)
  const removeItem = useCartStore((s) => s.removeItem)

  return (
    <li className="flex gap-4">
      <img src={item.thumbnailUrl} alt={item.name} className="h-24 w-20 shrink-0 rounded-md bg-muted object-cover" />
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex justify-between gap-2">
          <p className="truncate font-medium">{item.name}</p>
          <p className="font-medium">{formatPrice(item.unitPrice * item.quantity)}</p>
        </div>
        <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <span className="size-3 rounded-full border" style={{ backgroundColor: item.colorHex }} />
          {item.colorName} · {formatSizeLabel(item.size)}
        </p>
        <div className="mt-auto flex items-center justify-between">
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="icon-xs"
              aria-label="Decrease quantity"
              disabled={item.quantity <= 1}
              onClick={() => updateQuantity(item.variantId, item.quantity - 1)}
            >
              <Minus />
            </Button>
            <span className="w-8 text-center text-sm tabular-nums">{item.quantity}</span>
            <Button
              variant="outline"
              size="icon-xs"
              aria-label="Increase quantity"
              disabled={item.quantity >= Math.min(item.maxQuantity, COMMERCE.maxQuantityPerLine)}
              onClick={() => updateQuantity(item.variantId, item.quantity + 1)}
            >
              <Plus />
            </Button>
          </div>
          <Button variant="ghost" size="icon-sm" aria-label="Remove item" onClick={() => removeItem(item.variantId)}>
            <Trash2 className="text-destructive" />
          </Button>
        </div>
      </div>
    </li>
  )
}
