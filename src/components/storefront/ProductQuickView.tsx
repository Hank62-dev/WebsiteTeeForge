import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Box, ShoppingBag } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { studioUrl } from '@/core/config/appConfig'
import { formatPrice } from '@/lib/format'
import { formatSizeLabel, getColorOptions, getSizesForColor, type Product } from '@/schemas/product.schema'
import { useCartStore } from '@/store/useCartStore'
import { ColorSwatches } from './ColorSwatches'

interface ProductQuickViewProps {
  product: Product
  open: boolean
  onOpenChange: (open: boolean) => void
  initialColor?: string | null
}

export function ProductQuickView({ product, open, onOpenChange, initialColor }: ProductQuickViewProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        {/* Remount on open so the selection resets to the card's current colour. */}
        {open && <QuickViewBody product={product} initialColor={initialColor} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}

function QuickViewBody({
  product,
  initialColor,
  onDone,
}: {
  product: Product
  initialColor?: string | null
  onDone: () => void
}) {
  const colors = getColorOptions(product)
  const [colorName, setColorName] = useState<string | null>(initialColor ?? colors[0]?.name ?? null)
  const sizes = colorName ? getSizesForColor(product, colorName) : []
  const firstInStock = sizes.find((v) => v.stock_quantity > 0)
  const [variantId, setVariantId] = useState<string | null>(sizes.length === 1 ? (firstInStock?.id ?? null) : null)
  const addItem = useCartStore((s) => s.addItem)

  const selectedVariant = sizes.find((v) => v.id === variantId) ?? null

  const handleColor = (name: string) => {
    setColorName(name)
    const nextSizes = getSizesForColor(product, name)
    const current = selectedVariant ? nextSizes.find((v) => v.size === selectedVariant.size) : undefined
    setVariantId(current?.id ?? (nextSizes.length === 1 ? (nextSizes[0]?.id ?? null) : null))
  }

  const handleAdd = () => {
    if (!selectedVariant) return
    addItem(product, selectedVariant)
    toast.success(`${product.name} added to cart`, {
      description: `${selectedVariant.color_name} · ${formatSizeLabel(selectedVariant.size)}`,
    })
    onDone()
  }

  return (
    <div className="grid gap-6 sm:grid-cols-2">
      <div className="aspect-[4/5] overflow-hidden rounded-lg bg-muted">
        <img src={product.thumbnailUrl} alt={product.name} className="size-full object-cover" />
      </div>

      <div className="flex flex-col gap-5">
        <DialogHeader className="text-left">
          <Badge variant="secondary" className="w-fit">
            {product.category.name}
          </Badge>
          <DialogTitle className="text-2xl">{product.name}</DialogTitle>
          <p className="text-xl font-medium">{formatPrice(product.base_price)}</p>
          {product.description && <DialogDescription>{product.description}</DialogDescription>}
        </DialogHeader>

        <Separator />

        <div className="space-y-3">
          <Label>
            Color <span className="text-muted-foreground">{colorName}</span>
          </Label>
          <ColorSwatches colors={colors} selected={colorName} onSelect={handleColor} size="md" />
        </div>

        <div className="space-y-3">
          <Label>Size</Label>
          <div className="flex flex-wrap gap-2">
            {sizes.map((variant) => (
              <Button
                key={variant.id}
                type="button"
                size="sm"
                variant={variant.id === variantId ? 'default' : 'outline'}
                disabled={variant.stock_quantity <= 0}
                onClick={() => setVariantId(variant.id)}
                className="min-w-12"
              >
                {formatSizeLabel(variant.size)}
              </Button>
            ))}
          </div>
          {selectedVariant && selectedVariant.stock_quantity <= 5 && (
            <p className="text-sm text-muted-foreground">Only {selectedVariant.stock_quantity} left in stock</p>
          )}
        </div>

        <div className="mt-auto grid gap-2 sm:grid-cols-2">
          <Button asChild variant="outline">
            <Link to={studioUrl(product.slug)}>
              <Box /> Try On in 3D
            </Link>
          </Button>
          <Button onClick={handleAdd} disabled={!selectedVariant}>
            <ShoppingBag /> {selectedVariant ? 'Add to Cart' : 'Select a size'}
          </Button>
        </div>
      </div>
    </div>
  )
}
