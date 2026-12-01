import { Link } from 'react-router-dom'
import { BRAND, ROUTES } from '@/core/config/appConfig'
import { ASSET_CREDITS } from '@/core/config/credits'
import { useCategories } from '@/hooks/queries/useCategories'

const footerLink = 'eyebrow text-muted-foreground transition-colors hover:text-foreground'

export function Footer() {
  const { data: categories } = useCategories()

  return (
    <footer className="mt-auto border-t border-border">
      <div className="mx-auto max-w-[1600px] px-4 pt-16 pb-10 sm:px-8">
        <div className="grid gap-12 md:grid-cols-[2fr_1fr_1fr]">
          <div>
            <div className="flex items-center gap-3">
              <img src={BRAND.logo} alt="" className="size-11" />
              <span className="text-sm font-semibold tracking-[0.35em] uppercase">{BRAND.name}</span>
            </div>
            <p className="mt-5 max-w-sm text-sm text-muted-foreground">
              Tees, eyewear and headwear — tried on in real-time 3D before you buy.
            </p>
          </div>
          <nav className="flex flex-col gap-4">
            <p className="eyebrow">Shop</p>
            <Link to={ROUTES.catalog} className={footerLink}>
              All
            </Link>
            {categories?.map((c) => (
              <Link key={c.id} to={`${ROUTES.catalog}?category=${c.slug}`} className={footerLink}>
                {c.name}
              </Link>
            ))}
          </nav>
          <nav className="flex flex-col gap-4">
            <p className="eyebrow">Experience</p>
            <Link to={ROUTES.studio} className={footerLink}>
              Fitting room
            </Link>
            <Link to={ROUTES.checkout} className={footerLink}>
              Checkout
            </Link>
          </nav>
        </div>

        <div className="mt-16 flex flex-col gap-4 border-t border-border pt-6 text-[11px] text-muted-foreground md:flex-row md:justify-between">
          <p className="eyebrow">
            © {new Date().getFullYear()} {BRAND.name}
          </p>
          <p className="max-w-3xl md:text-right">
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
      </div>
    </footer>
  )
}
