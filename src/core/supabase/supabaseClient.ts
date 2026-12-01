import { createClient } from '@supabase/supabase-js'
import { env } from '@/core/config/env'
import type { Database } from './database.types'

export const supabase = createClient<Database>(env.supabaseUrl, env.supabaseAnonKey, {
  auth: { persistSession: true, autoRefreshToken: true },
})

const ABSOLUTE_URL = /^(https?:|data:|blob:)/i

/**
 * Catalog asset columns hold either an absolute URL or a Storage path
 * "<bucket>/<object path>[?v=<version>]". Resolve both to a public URL.
 * Bump the `?v=` suffix after re-uploading a file so the Storage CDN and
 * browsers fetch the new bytes instead of a cached copy.
 */
export function resolveAssetUrl(value: string): string {
  if (ABSOLUTE_URL.test(value) || value.startsWith('/')) return value
  const [pathPart = '', query] = value.split('?', 2)
  const [bucket, ...rest] = pathPart.split('/')
  if (!bucket || rest.length === 0) return value
  const url = supabase.storage.from(bucket).getPublicUrl(rest.join('/')).data.publicUrl
  return query ? `${url}?${query}` : url
}
