import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'
import { ProductGrid } from '@/components/storefront/ProductGrid'
import { BRAND, ROUTES } from '@/core/config/appConfig'
import { useCategories } from '@/hooks/queries/useCategories'
import { groupProductsByCategory, useProducts } from '@/hooks/queries/useProducts'

const PILLARS = [
  { n: '01', title: 'Real-time 3D', text: 'Face and body tracking run in your browser. Nothing leaves your device.' },
  { n: '02', title: 'Full looks', text: 'Layer a tee, glasses and a hat at once. Swap colours live.' },
  { n: '03', title: 'Hands-free', text: 'Swipe in the air to change pieces from across the room.' },
] as const

function TextLink({ to, children, light }: { to: string; children: React.ReactNode; light?: boolean }) {
  return (
    <Link
      to={to}
      className={`eyebrow group inline-flex items-center gap-2 border-b pb-1 transition-colors ${
        light ? 'border-white/60 text-white hover:border-white' : 'border-foreground/40 hover:border-foreground'
      }`}
    >
      {children}
      <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-1" />
    </Link>
  )
}

export function HomePage() {
  const all = useProducts()
  const { data: categories } = useCategories()
  const featured = (all.data ?? []).filter((p) => p.is_featured)
  const bySlot = groupProductsByCategory(all.data ?? [])
  const heroImages = featured.slice(0, 2)

  return (
    <div>
      {/* Hero: two full-height product images, caption anchored bottom-left. */}
      <section className="relative h-[calc(100svh-4rem)] min-h-[560px] overflow-hidden bg-muted">
        <div className="grid size-full grid-cols-1 md:grid-cols-2">
          {all.isLoading
            ? [0, 1].map((i) => <Skeleton key={i} className="size-full" />)
            : heroImages.map((p, i) => (
                <img
                  key={p.id}
                  src={p.thumbnailUrl}
                  alt=""
                  className={`size-full object-cover ${i === 1 ? 'hidden md:block' : ''}`}
                />
              ))}
        </div>
        <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 mx-auto max-w-[1600px] px-4 pb-14 text-white sm:px-8 sm:pb-20">
          <p className="eyebrow mb-5 text-white/80">{BRAND.tagline}</p>
          <h1 className="max-w-3xl text-5xl leading-[0.95] font-light tracking-tight uppercase sm:text-7xl lg:text-8xl">
            See it on you
          </h1>
          <div className="mt-10 flex flex-wrap gap-8">
            <TextLink to={ROUTES.studio} light>
              Enter the fitting room
            </TextLink>
            <TextLink to={ROUTES.catalog} light>
              Shop the collection
            </TextLink>
          </div>
        </div>
      </section>

      {/* Categories: large editorial tiles, image = first product of each category. */}
      <section className="mx-auto max-w-[1600px] px-4 pt-24 sm:px-8">
        <div className="mb-10 flex items-end justify-between">
          <h2 className="text-2xl font-light tracking-tight uppercase sm:text-3xl">Categories</h2>
          <TextLink to={ROUTES.catalog}>View all</TextLink>
        </div>
        <div className="grid gap-3 sm:gap-5 md:grid-cols-3">
          {(categories ?? []).map((category) => {
            const cover = bySlot.get(category.slug)?.[0]
            return (
              <Link key={category.id} to={`${ROUTES.catalog}?category=${category.slug}`} className="group block">
                <div className="aspect-[3/4] overflow-hidden bg-muted">
                  {cover && (
                    <img
                      src={cover.thumbnailUrl}
                      alt=""
                      loading="lazy"
                      className="size-full object-cover transition-transform duration-[1200ms] ease-out group-hover:scale-[1.03]"
                    />
                  )}
                </div>
                <div className="mt-4 flex items-center justify-between">
                  <span className="text-lg font-light tracking-wide uppercase">{category.name}</span>
                  <span className="eyebrow text-muted-foreground transition-colors group-hover:text-foreground">
                    Shop
                  </span>
                </div>
              </Link>
            )
          })}
        </div>
      </section>

      {/* New in */}
      <section className="mx-auto max-w-[1600px] px-4 pt-28 sm:px-8">
        <div className="mb-10 flex items-end justify-between">
          <h2 className="text-2xl font-light tracking-tight uppercase sm:text-3xl">New in</h2>
          <TextLink to={ROUTES.catalog}>Shop all</TextLink>
        </div>
        <ProductGrid
          products={featured.slice(0, 4)}
          isLoading={all.isLoading}
          error={all.error}
          skeletonCount={4}
          emptyMessage="No new pieces yet"
        />
      </section>

      {/* Fitting room band */}
      <section className="mt-28 bg-foreground text-background">
        <div className="mx-auto grid max-w-[1600px] gap-16 px-4 py-24 sm:px-8 lg:grid-cols-[1.2fr_1fr] lg:py-32">
          <div>
            <p className="eyebrow mb-6 text-copper">Virtual fitting room</p>
            <h2 className="text-4xl leading-[1] font-light tracking-tight uppercase sm:text-6xl">
              Try before
              <br />
              you buy
            </h2>
            <div className="mt-10">
              <TextLink to={ROUTES.studio} light>
                Open the studio
              </TextLink>
            </div>
          </div>
          <ol className="grid gap-10 self-end">
            {PILLARS.map((pillar) => (
              <li key={pillar.n} className="grid grid-cols-[3rem_1fr] border-t border-background/20 pt-5">
                <span className="eyebrow text-copper">{pillar.n}</span>
                <div>
                  <p className="eyebrow">{pillar.title}</p>
                  <p className="mt-2 text-sm text-background/60">{pillar.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </div>
  )
}
