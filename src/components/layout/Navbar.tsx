import { Link, NavLink } from 'react-router-dom'
import { Box, Menu, ShoppingBag } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { BRAND, ROUTES } from '@/core/config/appConfig'
import { useCategories } from '@/hooks/queries/useCategories'
import { cn } from '@/lib/utils'
import { selectCartCount, useCartStore } from '@/store/useCartStore'

export function Navbar() {
  const count = useCartStore(selectCartCount)
  const setCartOpen = useCartStore((s) => s.setOpen)
  const { data: categories } = useCategories()

  const links = [
    { to: ROUTES.catalog, label: 'Shop All' },
    ...(categories ?? []).map((c) => ({ to: `${ROUTES.catalog}?category=${c.slug}`, label: c.name })),
  ]

  return (
    <header className="sticky top-0 z-40 w-full border-b border-border/50 bg-background/70 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-2">
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="md:hidden" aria-label="Open menu">
                <Menu />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-72">
              <SheetHeader>
                <SheetTitle>{BRAND.name}</SheetTitle>
              </SheetHeader>
              <nav className="flex flex-col gap-1 px-4">
                {links.map((link) => (
                  <Button key={link.to} asChild variant="ghost" className="justify-start">
                    <Link to={link.to}>{link.label}</Link>
                  </Button>
                ))}
                <Button asChild variant="ghost" className="justify-start">
                  <Link to={ROUTES.studio}>
                    <Box /> AR Studio
                  </Link>
                </Button>
              </nav>
            </SheetContent>
          </Sheet>

          <Link to={ROUTES.home} className="text-2xl font-bold tracking-tighter">
            {BRAND.name}
          </Link>

          <nav className="ml-8 hidden items-center gap-6 md:flex">
            {links.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end
                className={({ isActive }) =>
                  cn(
                    'text-sm font-medium text-muted-foreground transition-colors hover:text-foreground',
                    isActive && 'text-foreground',
                  )
                }
              >
                {link.label}
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          <Button asChild size="sm" className="hidden sm:inline-flex">
            <Link to={ROUTES.studio}>
              <Box /> AR Studio
            </Link>
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="relative"
            aria-label={`Open cart (${count} items)`}
            onClick={() => setCartOpen(true)}
          >
            <ShoppingBag />
            {count > 0 && (
              <Badge className="absolute -top-1 -right-1 h-5 min-w-5 rounded-full px-1 tabular-nums">{count}</Badge>
            )}
          </Button>
        </div>
      </div>
    </header>
  )
}
