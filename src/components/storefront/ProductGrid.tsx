import { AlertCircle, PackageSearch } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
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

export function ProductGrid({ products, isLoading, error, skeletonCount = 8, emptyMessage }: ProductGridProps) {
  if (error) {
    return (
      <Card className="border-destructive/50">
        <CardContent className="flex items-center gap-3 text-destructive">
          <AlertCircle className="size-5 shrink-0" />
          <p>Couldn&apos;t load products: {error.message}</p>
        </CardContent>
      </Card>
    )
  }

  if (isLoading || !products) {
    return (
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: skeletonCount }, (_, i) => (
          <div key={i} className="space-y-3">
            <Skeleton className="aspect-[4/5] w-full rounded-xl" />
            <Skeleton className="h-5 w-3/4" />
            <Skeleton className="h-4 w-1/3" />
          </div>
        ))}
      </div>
    )
  }

  if (products.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 py-20 text-muted-foreground">
        <PackageSearch className="size-10" />
        <p>{emptyMessage ?? 'No products found.'}</p>
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
      {products.map((product) => (
        <ProductCard key={product.id} product={product} />
      ))}
    </div>
  )
}
