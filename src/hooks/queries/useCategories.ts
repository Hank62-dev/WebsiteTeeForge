import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'
import { QUERY } from '@/core/config/appConfig'
import { supabase } from '@/core/supabase/supabaseClient'
import { categorySchema, type Category } from '@/schemas/product.schema'
import { queryKeys } from './queryKeys'

async function fetchCategories(): Promise<Category[]> {
  const { data, error } = await supabase
    .from('categories')
    .select('id, slug, name, ar_tracking_mode, sort_order')
    .order('sort_order', { ascending: true })
  if (error) throw new Error(error.message)
  return z.array(categorySchema).parse(data)
}

export function useCategories() {
  return useQuery({
    queryKey: queryKeys.categories,
    queryFn: fetchCategories,
    staleTime: QUERY.catalogStaleTimeMs,
  })
}
