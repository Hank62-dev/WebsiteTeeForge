/**
 * Static, non-catalog application configuration. Catalog data (products,
 * categories, variants, models, AR offsets) always comes from Supabase.
 */
export const BRAND = {
  name: 'TeeForge',
  tagline: '3D AR Virtual Try-On',
  snapshotBadge: 'TeeForge · Virtual Fitting Room',
  /** Transparent mark; regenerate with `pnpm brand:build` (scripts/build-brand-assets.ts). */
  logo: '/brand/logo-128.png',
  logoLarge: '/brand/logo-512.png',
} as const

export const COMMERCE = {
  currency: 'USD',
  locale: 'en-US',
  freeShippingLabel: 'Free',
  maxQuantityPerLine: 10,
} as const

export const QUERY = {
  catalogStaleTimeMs: 5 * 60 * 1000,
} as const

export const STORAGE_KEYS = {
  cart: 'teeforge-cart',
} as const

export const ROUTES = {
  home: '/',
  catalog: '/catalog',
  studio: '/studio',
  checkout: '/checkout',
} as const

export const studioUrl = (productSlug?: string): string =>
  productSlug ? `${ROUTES.studio}?product=${encodeURIComponent(productSlug)}` : ROUTES.studio
