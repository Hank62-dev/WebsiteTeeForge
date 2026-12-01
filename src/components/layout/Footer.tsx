import { Link } from 'react-router-dom'
import { Separator } from '@/components/ui/separator'
import { BRAND, ROUTES } from '@/core/config/appConfig'
import { ASSET_CREDITS } from '@/core/config/credits'
import { useCategories } from '@/hooks/queries/useCategories'

export function Footer() {
  const { data: categories } = useCategories()

  return (
    <footer className="mt-auto border-t bg-background">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
          <div className="md:col-span-2">
            <h2 className="mb-3 text-2xl font-bold tracking-tighter">{BRAND.name}</h2>
            <p className="max-w-sm text-muted-foreground">
              Premium tees, eyewear and headwear — try every piece on in real-time 3D before you buy.
            </p>
          </div>
          <div>
            <h3 className="mb-3 font-semibold">Shop</h3>
            <ul className="space-y-2 text-sm">
              <li>
                <Link to={ROUTES.catalog} className="text-muted-foreground hover:text-foreground">
                  All products
                </Link>
              </li>
              {categories?.map((c) => (
                <li key={c.id}>
                  <Link to={`${ROUTES.catalog}?category=${c.slug}`} className="text-muted-foreground hover:text-foreground">
                    {c.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="mb-3 font-semibold">Experience</h3>
            <ul className="space-y-2 text-sm">
              <li>
                <Link to={ROUTES.studio} className="text-muted-foreground hover:text-foreground">
                  AR Fitting Room
                </Link>
              </li>
              <li>
                <Link to={ROUTES.checkout} className="text-muted-foreground hover:text-foreground">
                  Checkout
                </Link>
              </li>
            </ul>
          </div>
        </div>
        <Separator className="my-8" />
        <p className="text-center text-sm text-muted-foreground">
          &copy; {new Date().getFullYear()} {BRAND.name}. All rights reserved.
        </p>
        <p className="mt-2 text-center text-xs text-muted-foreground">
          3D models (modified):{' '}
          {ASSET_CREDITS.map((credit, i) => (
            <span key={credit.url}>
              {i > 0 && ' · '}
              <a href={credit.url} className="underline" target="_blank" rel="noreferrer">
                “{credit.title}” by {credit.author}
              </a>{' '}
              (
              <a href={credit.licenseUrl} className="underline" target="_blank" rel="noreferrer">
                {credit.license}
              </a>
              )
            </span>
          ))}
        </p>
      </div>
    </footer>
  )
}
