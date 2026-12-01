import { useDeferredValue, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Search } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { ALL_CATEGORIES, CategoryTabs } from '@/components/storefront/CategoryTabs'
import { ProductGrid } from '@/components/storefront/ProductGrid'
import { useProducts } from '@/hooks/queries/useProducts'

export function CatalogPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const category = searchParams.get('category') ?? ALL_CATEGORIES
  const query = searchParams.get('q') ?? ''
  const deferredQuery = useDeferredValue(query)

  const { data, isLoading, error } = useProducts(
    category === ALL_CATEGORIES ? {} : { categorySlug: category },
  )

  const products = useMemo(() => {
    const needle = deferredQuery.trim().toLowerCase()
    if (!needle || !data) return data
    return data.filter((p) =>
      [p.name, p.description ?? '', p.category.name, ...p.variants.map((v) => v.color_name)]
        .join(' ')
        .toLowerCase()
        .includes(needle),
    )
  }, [data, deferredQuery])

  const updateParam = (key: string, value: string, emptyValue = '') => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (value === emptyValue) next.delete(key)
        else next.set(key, value)
        return next
      },
      { replace: true },
    )
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-10 text-center">
        <h1 className="mb-3 text-4xl font-bold tracking-tight md:text-5xl">The Collection</h1>
        <p className="mx-auto max-w-2xl text-muted-foreground">
          Every piece can be tried on in 3D. Filter by category or search by name and colour.
        </p>
      </div>

      <div className="mb-8 flex flex-col items-center justify-between gap-4 md:flex-row">
        <CategoryTabs value={category} onValueChange={(slug) => updateParam('category', slug, ALL_CATEGORIES)} />
        <div className="relative w-full md:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Search products…"
            value={query}
            onChange={(event) => updateParam('q', event.target.value)}
            className="pl-9"
            aria-label="Search products"
          />
        </div>
      </div>

      <ProductGrid
        products={products}
        isLoading={isLoading}
        error={error}
        emptyMessage={query ? `No products match “${query}”.` : 'No products in this category yet.'}
      />
    </div>
  )
}
