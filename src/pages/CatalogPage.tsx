import { useDeferredValue, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Search } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { ALL_CATEGORIES, CategoryTabs } from '@/components/storefront/CategoryTabs'
import { ProductGrid } from '@/components/storefront/ProductGrid'
import { useCategories } from '@/hooks/queries/useCategories'
import { useProducts } from '@/hooks/queries/useProducts'

export function CatalogPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const category = searchParams.get('category') ?? ALL_CATEGORIES
  const query = searchParams.get('q') ?? ''
  const deferredQuery = useDeferredValue(query)
  const { data: categories } = useCategories()
  const title = categories?.find((c) => c.slug === category)?.name ?? 'Collection'

  const { data, isLoading, error } = useProducts(category === ALL_CATEGORIES ? {} : { categorySlug: category })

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
    <div className="mx-auto max-w-[1600px] px-4 pt-14 pb-28 sm:px-8">
      <header className="mb-12 flex flex-col gap-10">
        <div className="flex items-end justify-between gap-6">
          <div>
            <p className="eyebrow mb-3 text-muted-foreground">TeeForge</p>
            <h1 className="text-4xl font-light tracking-tight uppercase sm:text-6xl">{title}</h1>
          </div>
          {products && <p className="eyebrow hidden text-muted-foreground sm:block">{products.length} items</p>}
        </div>

        <div className="flex flex-col gap-6 border-y border-border py-5 md:flex-row md:items-center md:justify-between">
          <CategoryTabs value={category} onValueChange={(slug) => updateParam('category', slug, ALL_CATEGORIES)} />
          <div className="relative w-full md:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-0 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              placeholder="SEARCH"
              value={query}
              onChange={(event) => updateParam('q', event.target.value)}
              className="h-8 rounded-none border-0 border-b border-border bg-transparent pl-6 text-xs tracking-[0.15em] shadow-none focus-visible:border-foreground focus-visible:ring-0"
              aria-label="Search products"
            />
          </div>
        </div>
      </header>

      <ProductGrid
        products={products}
        isLoading={isLoading}
        error={error}
        emptyMessage={query ? `Nothing matches “${query}”` : 'Nothing here yet'}
      />
    </div>
  )
}
