import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'
import { QUERY } from '@/core/config/appConfig'
import { supabase } from '@/core/supabase/supabaseClient'
import { productSchema, type Product } from '@/schemas/product.schema'
import { queryKeys } from './queryKeys'

const PRODUCT_SELECT = `
  id, category_id, name, slug, description, base_price, thumbnail_url, model_glb_url,
  ar_config, tryon_image_url, tryon_prompt, is_featured, created_at,
  category:categories!inner ( id, slug, name, ar_tracking_mode, sort_order ),
  variants:product_variants ( id, product_id, color_name, color_hex, size, stock_quantity )
`

interface ProductFilters {
  categorySlug?: string
  featuredOnly?: boolean
}

async function fetchProducts(filters: ProductFilters): Promise<Product[]> {
  let query = supabase
    .from('products')
    .select(PRODUCT_SELECT)
    .eq('is_active', true)
    .order('is_featured', { ascending: false })
    .order('created_at', { ascending: true })

  if (filters.categorySlug) query = query.eq('category.slug', filters.categorySlug)
  if (filters.featuredOnly) query = query.eq('is_featured', true)

  const { data, error } = await query
  if (error) throw new Error(error.message)
  return z.array(productSchema).parse(data)
}

export function useProducts(filters: ProductFilters = {}) {
  return useQuery({
    queryKey: queryKeys.products(filters),
    queryFn: () => fetchProducts(filters),
    staleTime: QUERY.catalogStaleTimeMs,
  })
}

/** Products grouped by category slug — used by the AR Studio's multi-slot dock. */
export function groupProductsByCategory(products: Product[]): Map<string, Product[]> {
  const groups = new Map<string, Product[]>()
  for (const product of products) {
    const list = groups.get(product.category.slug) ?? []
    list.push(product)
    groups.set(product.category.slug, list)
  }
  return groups
}
