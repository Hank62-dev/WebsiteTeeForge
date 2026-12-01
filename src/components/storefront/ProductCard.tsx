import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Box, ShoppingBag } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter } from '@/components/ui/card'
import { studioUrl } from '@/core/config/appConfig'
import { formatPrice } from '@/lib/format'
import { getColorOptions, getSizesForColor, type Product } from '@/schemas/product.schema'
import { useCartStore } from '@/store/useCartStore'
import { ColorSwatches } from './ColorSwatches'
import { ProductQuickView } from './ProductQuickView'

export function ProductCard({ product }: { product: Product }) {
  const colors = getColorOptions(product)
  const [colorName, setColorName] = useState<string | null>(colors[0]?.name ?? null)
  const [quickViewOpen, setQuickViewOpen] = useState(false)
  const addItem = useCartStore((s) => s.addItem)

  const handleAddToCart = () => {
    const sizes = colorName ? getSizesForColor(product, colorName).filter((v) => v.stock_quantity > 0) : []
    const [only] = sizes
    // Single-size items go straight to the cart; others need a size pick.
    if (sizes.length === 1 && only) {
      addItem(product, only)
      toast.success(`${product.name} added to cart`, { description: `${only.color_name}` })
      return
    }
    setQuickViewOpen(true)
  }

  return (
    <>
      <Card className="group gap-0 overflow-hidden py-0 transition-shadow hover:shadow-lg">
        <Button
          variant="ghost"
          type="button"
          onClick={() => setQuickViewOpen(true)}
          className="relative block h-auto w-full aspect-[4/5] overflow-hidden rounded-none bg-muted p-0 hover:bg-muted"
          aria-label={`Quick view ${product.name}`}
        >
          <img
            src={product.thumbnailUrl}
            alt={product.name}
            loading="lazy"
            className="size-full object-cover transition-transform duration-700 group-hover:scale-105"
          />
          <div className="absolute top-3 left-3 flex gap-2">
            <Badge variant="secondary" className="bg-background/80 backdrop-blur">
              {product.category.name}
            </Badge>
            {product.is_featured && <Badge>Featured</Badge>}
          </div>
        </Button>

        <CardContent className="flex flex-1 flex-col gap-3 pt-4">
          <div className="flex items-start justify-between gap-3">
            <h3 className="leading-tight font-semibold">{product.name}</h3>
            <span className="font-medium whitespace-nowrap">{formatPrice(product.base_price)}</span>
          </div>
          <ColorSwatches colors={colors} selected={colorName} onSelect={setColorName} />
        </CardContent>

        <CardFooter className="grid grid-cols-2 gap-2 pt-4 pb-4">
          <Button asChild variant="outline" size="sm">
            <Link to={studioUrl(product.slug)}>
              <Box /> Try On in 3D
            </Link>
          </Button>
          <Button size="sm" onClick={handleAddToCart}>
            <ShoppingBag /> Add to Cart
          </Button>
        </CardFooter>
      </Card>

      <ProductQuickView
        product={product}
        open={quickViewOpen}
        onOpenChange={setQuickViewOpen}
        initialColor={colorName}
      />
    </>
  )
}
