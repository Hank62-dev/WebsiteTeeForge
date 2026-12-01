import { Skeleton } from '@/components/ui/skeleton'
import type { Product } from '@/schemas/product.schema'
import { ProductCard } from './ProductCard'

interface ProductGridProps {
  products: Product[] | undefined
  isLoading: boolean
  error: Error | null
  skeletonCount?: number
  emptyMessage?: string
}

const GRID = 'grid grid-cols-2 gap-x-3 gap-y-12 sm:gap-x-5 lg:grid-cols-4'

export function ProductGrid({ products, isLoading, error, skeletonCount = 8, emptyMessage }: ProductGridProps) {
  if (error) {
    return <p className="eyebrow py-24 text-center text-destructive">Couldn&apos;t load products — {error.message}</p>
  }

  if (isLoading || !products) {
    return (
      <div className={GRID}>
        {Array.from({ length: skeletonCount }, (_, i) => (
          <div key={i} className="space-y-3">
            <Skeleton className="aspect-[4/5] w-full" />
            <Skeleton className="h-3 w-2/3" />
            <Skeleton className="h-3 w-1/4" />
          </div>
        ))}
      </div>
    )
  }

  if (products.length === 0) {
    return <p className="eyebrow py-24 text-center text-muted-foreground">{emptyMessage ?? 'No products found.'}</p>
  }

  return (
    <div className={GRID}>
      {products.map((product) => (
        <ProductCard key={product.id} product={product} />
      ))}
    </div>
  )
}
