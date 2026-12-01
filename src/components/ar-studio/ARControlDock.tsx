import { Check, ShoppingBag, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ColorSwatches } from '@/components/storefront/ColorSwatches'
import { formatPrice } from '@/lib/format'
import { cn } from '@/lib/utils'
import { getColorOptions, type Category, type Product } from '@/schemas/product.schema'
import { useTryOnStore } from '@/store/useTryOnStore'

interface ARControlDockProps {
  slots: Category[]
  productsBySlot: Map<string, Product[]>
  onAddToCart: (product: Product, colorName: string | null) => void
  className?: string
}

/** Right-hand HUD sidebar: pick a slot (category), then an item and colour for that slot. */
export function ARControlDock({ slots, productsBySlot, onAddToCart, className }: ARControlDockProps) {
  const equipped = useTryOnStore((s) => s.equipped)
  const activeSlot = useTryOnStore((s) => s.activeSlot) ?? slots[0]?.slug ?? null
  const setActiveSlot = useTryOnStore((s) => s.setActiveSlot)
  const equip = useTryOnStore((s) => s.equip)
  const unequip = useTryOnStore((s) => s.unequip)
  const setColor = useTryOnStore((s) => s.setColor)

  const products = activeSlot ? (productsBySlot.get(activeSlot) ?? []) : []
  const current = activeSlot ? equipped[activeSlot] : undefined
  const currentProduct = products.find((p) => p.id === current?.productId)

  return (
    <aside
      className={cn(
        'flex flex-col overflow-hidden rounded-2xl border border-border/50 bg-background/70 shadow-2xl backdrop-blur-md',
        className,
      )}
    >
      <div className="p-3 pb-2">
        <Tabs value={activeSlot ?? undefined} onValueChange={setActiveSlot}>
          <TabsList className="w-full">
            {slots.map((slot) => (
              <TabsTrigger key={slot.id} value={slot.slug} className="gap-1">
                {slot.name}
                {equipped[slot.slug] && <Check className="size-3.5 text-green-600" />}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>

      {currentProduct && activeSlot && (
        <>
          <div className="space-y-2.5 px-3 pb-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">Wearing</p>
                <p className="truncate text-sm font-semibold">{currentProduct.name}</p>
              </div>
              <Button size="icon-sm" variant="ghost" aria-label="Remove from outfit" onClick={() => unequip(activeSlot)}>
                <X />
              </Button>
            </div>
            <ColorSwatches
              colors={getColorOptions(currentProduct)}
              selected={current?.colorName}
              onSelect={(name) => setColor(activeSlot, name)}
            />
            <Button size="sm" className="w-full" onClick={() => onAddToCart(currentProduct, current?.colorName ?? null)}>
              <ShoppingBag /> Add to cart · {formatPrice(currentProduct.base_price)}
            </Button>
          </div>
          <Separator />
        </>
      )}

      <ScrollArea className="min-h-0 flex-1">
        <div className="flex flex-col gap-2 p-3">
          {products.map((product) => {
            const isOn = current?.productId === product.id
            return (
              <Button
                key={product.id}
                variant="outline"
                aria-pressed={isOn}
                onClick={() =>
                  activeSlot &&
                  (isOn ? unequip(activeSlot) : equip(activeSlot, product.id, getColorOptions(product)[0]?.name ?? null))
                }
                className={cn(
                  'h-auto w-full justify-start gap-3 p-1.5 text-left whitespace-normal',
                  isOn && 'border-primary ring-2 ring-primary',
                )}
              >
                <img src={product.thumbnailUrl} alt="" className="size-14 shrink-0 rounded-md object-cover" />
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="line-clamp-2 text-sm leading-tight font-medium">{product.name}</span>
                  <span className="text-xs text-muted-foreground">{formatPrice(product.base_price)}</span>
                </span>
              </Button>
            )
          })}
          {products.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">No items in this slot yet.</p>}
        </div>
      </ScrollArea>
    </aside>
  )
}
