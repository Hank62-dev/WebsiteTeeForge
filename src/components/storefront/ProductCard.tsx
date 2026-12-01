import { useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { studioUrl } from '@/core/config/appConfig'
import { formatPrice } from '@/lib/format'
import { getColorOptions, getSizesForColor, type Product } from '@/schemas/product.schema'
import { useCartStore } from '@/store/useCartStore'
import { ColorSwatches } from './ColorSwatches'
import { ProductQuickView } from './ProductQuickView'

/** Gallery-style product tile: borderless image, quiet type, actions revealed on hover. */
export function ProductCard({ product }: { product: Product }) {
  const colors = getColorOptions(product)
  const [colorName, setColorName] = useState<string | null>(colors[0]?.name ?? null)
  const [quickViewOpen, setQuickViewOpen] = useState(false)
  const addItem = useCartStore((s) => s.addItem)

  const handleAddToCart = () => {
    const sizes = colorName ? getSizesForColor(product, colorName).filter((v) => v.stock_quantity > 0) : []
    const [only] = sizes
    if (sizes.length === 1 && only) {
      addItem(product, only)
      toast.success(`${product.name} added to bag`, { description: only.color_name })
      return
    }
    setQuickViewOpen(true)
  }

  return (
    <article className="group">
      <div className="relative aspect-[4/5] overflow-hidden bg-muted">
        <Button
          variant="ghost"
          onClick={() => setQuickViewOpen(true)}
          className="block size-full rounded-none p-0 hover:bg-transparent"
          aria-label={`Quick view ${product.name}`}
        >
          <img
            src={product.thumbnailUrl}
            alt={product.name}
            loading="lazy"
            className="size-full object-cover transition-transform duration-[1200ms] ease-out group-hover:scale-[1.03]"
          />
        </Button>
        {product.is_featured && <span className="eyebrow absolute top-3 left-3 text-foreground/80">New</span>}

        {/* Actions: always visible on touch, revealed on hover for pointers. */}
        <div className="absolute inset-x-0 bottom-0 grid grid-cols-2 transition-opacity duration-300 md:opacity-0 md:group-hover:opacity-100">
          <Button asChild variant="secondary" className="eyebrow h-11 rounded-none bg-background/90 backdrop-blur">
            <Link to={studioUrl(product.slug)}>Try on</Link>
          </Button>
          <Button className="eyebrow h-11 rounded-none" onClick={handleAddToCart}>
            Add to bag
          </Button>
        </div>
      </div>

      <div className="mt-3 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h3 className="truncate text-[13px] font-medium tracking-wide uppercase">{product.name}</h3>
          <p className="mt-1 text-[13px] text-muted-foreground">{formatPrice(product.base_price)}</p>
        </div>
        <ColorSwatches colors={colors} selected={colorName} onSelect={setColorName} className="justify-end" />
      </div>

      <ProductQuickView product={product} open={quickViewOpen} onOpenChange={setQuickViewOpen} initialColor={colorName} />
    </article>
  )
}
