import { z } from 'zod'
import { resolveAssetUrl } from '@/core/supabase/supabaseClient'
import { arConfigSchema, DEFAULT_AR_CONFIG } from './arConfig.schema'

/** 3D modes render on-device; `ai_vton` streams through Decart's generative try-on. */
export const TRACKING_MODES = ['pose_upper_body', 'face_matrix', 'ai_vton'] as const
export type TrackingMode = (typeof TRACKING_MODES)[number]
export const VARIANT_SIZES = ['S', 'M', 'L', 'XL', 'ONE_SIZE'] as const

export const categorySchema = z.object({
  id: z.uuid(),
  slug: z.string(),
  name: z.string(),
  ar_tracking_mode: z.enum(TRACKING_MODES),
  sort_order: z.number().nullable().transform((v) => v ?? 0),
})
export type Category = z.infer<typeof categorySchema>

export const variantSchema = z.object({
  id: z.uuid(),
  product_id: z.uuid(),
  color_name: z.string(),
  color_hex: z.string().regex(/^#[0-9a-f]{6}$/i),
  size: z.enum(VARIANT_SIZES),
  stock_quantity: z.number().int(),
})
export type ProductVariant = z.infer<typeof variantSchema>

/** Postgres `numeric` may arrive as a string depending on the driver. */
const money = z.union([z.number(), z.string()]).transform((v) => Number(v))

export const productSchema = z
  .object({
    id: z.uuid(),
    category_id: z.uuid(),
    name: z.string(),
    slug: z.string(),
    description: z.string().nullable(),
    base_price: money,
    thumbnail_url: z.string(),
    model_glb_url: z.string(),
    ar_config: arConfigSchema.catch(DEFAULT_AR_CONFIG),
    tryon_image_url: z.string().nullable().optional().transform((v) => v ?? null),
    tryon_prompt: z.string().nullable().optional().transform((v) => v ?? null),
    is_featured: z.boolean().nullable().transform((v) => v ?? false),
    category: categorySchema,
    variants: z.array(variantSchema),
  })
  .transform((p) => ({
    ...p,
    thumbnailUrl: resolveAssetUrl(p.thumbnail_url),
    modelUrl: resolveAssetUrl(p.model_glb_url),
    tryOnImageUrl: p.tryon_image_url ? resolveAssetUrl(p.tryon_image_url) : null,
  }))
export type Product = z.infer<typeof productSchema>

export interface ColorOption {
  name: string
  hex: string
}

/** Distinct colours of a product, in variant order. */
export function getColorOptions(product: Pick<Product, 'variants'>): ColorOption[] {
  const seen = new Map<string, ColorOption>()
  for (const v of product.variants) {
    if (!seen.has(v.color_name)) seen.set(v.color_name, { name: v.color_name, hex: v.color_hex })
  }
  return [...seen.values()]
}

const SIZE_ORDER = new Map<string, number>(VARIANT_SIZES.map((s, i) => [s, i]))

export function getSizesForColor(product: Pick<Product, 'variants'>, colorName: string): ProductVariant[] {
  return product.variants
    .filter((v) => v.color_name === colorName)
    .sort((a, b) => (SIZE_ORDER.get(a.size) ?? 0) - (SIZE_ORDER.get(b.size) ?? 0))
}

export function formatSizeLabel(size: ProductVariant['size']): string {
  return size === 'ONE_SIZE' ? 'One size' : size
}
