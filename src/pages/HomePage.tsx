import { Link } from 'react-router-dom'
import { ArrowRight, Box, Hand, ScanFace, Sparkles } from 'lucide-react'
import heroImage from '@/assets/hero.png'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ProductGrid } from '@/components/storefront/ProductGrid'
import { ROUTES } from '@/core/config/appConfig'
import { useCategories } from '@/hooks/queries/useCategories'
import { useProducts } from '@/hooks/queries/useProducts'

const FEATURES = [
  {
    icon: ScanFace,
    title: 'Real-time 3D try-on',
    description: 'Face and body tracking run entirely in your browser — nothing is uploaded.',
  },
  {
    icon: Sparkles,
    title: 'Mix a full outfit',
    description: 'Layer a top, glasses and a hat at once and swap colours live.',
  },
  {
    icon: Hand,
    title: 'Touchless gestures',
    description: 'Swipe in the air to change items from across the room.',
  },
] as const

export function HomePage() {
  const featured = useProducts({ featuredOnly: true })
  const { data: categories } = useCategories()

  return (
    <div className="flex flex-col">
      <section className="relative flex min-h-[80vh] items-center justify-center overflow-hidden">
        <img src={heroImage} alt="" className="absolute inset-0 size-full object-cover" />
        <div className="absolute inset-0 bg-black/50" />
        <div className="relative z-10 mx-auto max-w-4xl px-4 text-center text-white">
          <Badge variant="secondary" className="mb-6 bg-white/20 text-white backdrop-blur-md">
            <Box /> Virtual Fitting Room
          </Badge>
          <h1 className="mb-6 text-5xl leading-tight font-extrabold tracking-tight md:text-7xl">
            See it on you <br /> before you buy.
          </h1>
          <p className="mx-auto mb-10 max-w-2xl text-lg text-white/80 md:text-xl">
            Heavyweight tees, sharp eyewear and everyday caps — tried on live in 3D with just your webcam.
          </p>
          <div className="flex flex-col justify-center gap-3 sm:flex-row">
            <Button asChild size="lg" className="bg-white text-black hover:bg-white/90">
              <Link to={ROUTES.studio}>
                <Box /> Open AR Studio
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="border-white/50 bg-transparent text-white hover:bg-white/10">
              <Link to={ROUTES.catalog}>
                Shop the collection <ArrowRight />
              </Link>
            </Button>
          </div>
        </div>
      </section>

      <section className="mx-auto grid w-full max-w-7xl gap-4 px-4 py-16 sm:px-6 md:grid-cols-3 lg:px-8">
        {FEATURES.map(({ icon: Icon, title, description }) => (
          <Card key={title}>
            <CardHeader>
              <Icon className="mb-2 size-6" />
              <CardTitle>{title}</CardTitle>
              <CardDescription>{description}</CardDescription>
            </CardHeader>
          </Card>
        ))}
      </section>

      <section className="mx-auto w-full max-w-7xl px-4 pb-24 sm:px-6 lg:px-8">
        <div className="mb-8 flex items-end justify-between">
          <div>
            <h2 className="text-3xl font-bold tracking-tight">Featured</h2>
            <p className="mt-1 text-muted-foreground">Our most-tried pieces this week.</p>
          </div>
          <Button asChild variant="link">
            <Link to={ROUTES.catalog}>
              View all <ArrowRight />
            </Link>
          </Button>
        </div>
        <ProductGrid
          products={featured.data}
          isLoading={featured.isLoading}
          error={featured.error}
          skeletonCount={4}
          emptyMessage="No featured products yet."
        />
      </section>

      {categories && categories.length > 0 && (
        <section className="border-t bg-muted/40 py-16">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-3 px-4">
            <span className="mr-2 text-muted-foreground">Shop by category</span>
            {categories.map((category) => (
              <Button key={category.id} asChild variant="outline" className="rounded-full">
                <Link to={`${ROUTES.catalog}?category=${category.slug}`}>{category.name}</Link>
              </Button>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
