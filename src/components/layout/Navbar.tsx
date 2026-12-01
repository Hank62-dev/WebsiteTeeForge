import { Link, NavLink } from 'react-router-dom'
import { Menu } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { BRAND, ROUTES } from '@/core/config/appConfig'
import { useCategories } from '@/hooks/queries/useCategories'
import { cn } from '@/lib/utils'
import { selectCartCount, useCartStore } from '@/store/useCartStore'

const linkClass = ({ isActive }: { isActive: boolean }) =>
  cn('eyebrow text-muted-foreground transition-colors hover:text-foreground', isActive && 'text-foreground')

/** Editorial three-column header: navigation · centred mark · try-on & bag. */
export function Navbar() {
  const count = useCartStore(selectCartCount)
  const setCartOpen = useCartStore((s) => s.setOpen)
  const { data: categories } = useCategories()

  const links = [
    { to: ROUTES.catalog, label: 'Shop' },
    ...(categories ?? []).map((c) => ({ to: `${ROUTES.catalog}?category=${c.slug}`, label: c.name })),
  ]

  return (
    <header className="sticky top-0 z-40 w-full border-b border-border/70 bg-background/85 backdrop-blur-md">
      <div className="mx-auto grid h-16 max-w-[1600px] grid-cols-[1fr_auto_1fr] items-center px-4 sm:px-8">
        {/* Left: navigation */}
        <div className="flex items-center">
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="-ml-2 md:hidden" aria-label="Open menu">
                <Menu />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-80 bg-background">
              <SheetHeader>
                <SheetTitle className="flex items-center gap-2">
                  <img src={BRAND.logo} alt="" className="size-8" />
                  <span className="text-sm font-semibold tracking-[0.3em] uppercase">{BRAND.name}</span>
                </SheetTitle>
              </SheetHeader>
              <nav className="flex flex-col gap-6 px-6 pt-6">
                {links.map((link) => (
                  <NavLink key={link.to} to={link.to} end className={linkClass}>
                    {link.label}
                  </NavLink>
                ))}
                <NavLink to={ROUTES.studio} className={linkClass}>
                  Try on in 3D
                </NavLink>
              </nav>
            </SheetContent>
          </Sheet>
          <nav className="hidden items-center gap-8 md:flex">
            {links.map((link) => (
              <NavLink key={link.to} to={link.to} end className={linkClass}>
                {link.label}
              </NavLink>
            ))}
          </nav>
        </div>

        {/* Centre: mark */}
        <Link to={ROUTES.home} className="flex items-center gap-2.5" aria-label={`${BRAND.name} home`}>
          <img src={BRAND.logo} alt="" className="size-9" />
          <span className="text-[15px] font-semibold tracking-[0.35em] uppercase">{BRAND.name}</span>
        </Link>

        {/* Right: actions */}
        <div className="flex items-center justify-end gap-6">
          <NavLink to={ROUTES.studio} className={cn(linkClass({ isActive: false }), 'hidden sm:inline')}>
            Try on
          </NavLink>
          <Button
            variant="ghost"
            onClick={() => setCartOpen(true)}
            className="eyebrow h-auto p-0 text-foreground hover:bg-transparent hover:opacity-60"
            aria-label={`Open bag (${count} items)`}
          >
            Bag ({count})
          </Button>
        </div>
      </div>
    </header>
  )
}
