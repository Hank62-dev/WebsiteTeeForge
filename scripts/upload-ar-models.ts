/**
 * Uploads every file under supabase/storage/<bucket>/** to the matching
 * Supabase Storage bucket (upsert). Needs a service-role key because the
 * buckets are only writable by admins.
 *
 * Usage: pnpm models:upload
 *   (reads VITE_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY from .env.local)
 */
import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { createClient } from '@supabase/supabase-js'

const STORAGE_ROOT = path.resolve(import.meta.dirname, '../supabase/storage')
const CONTENT_TYPES: Record<string, string> = {
  '.glb': 'model/gltf-binary',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
}

const url = process.env.VITE_SUPABASE_URL
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !serviceKey) {
  console.error('Missing VITE_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local')
  process.exit(1)
}

const supabase = createClient(url, serviceKey, { auth: { persistSession: false } })

async function* walk(dir: string): AsyncGenerator<string> {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) yield* walk(full)
    else yield full
  }
}

let failures = 0
for (const bucketEntry of await readdir(STORAGE_ROOT, { withFileTypes: true })) {
  if (!bucketEntry.isDirectory()) continue
  const bucket = bucketEntry.name
  const bucketDir = path.join(STORAGE_ROOT, bucket)
  for await (const file of walk(bucketDir)) {
    const objectPath = path.relative(bucketDir, file).split(path.sep).join('/')
    const contentType = CONTENT_TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream'
    const { error } = await supabase.storage
      .from(bucket)
      .upload(objectPath, await readFile(file), { contentType, upsert: true, cacheControl: '300' })
    if (error) {
      failures += 1
      console.error(`✖ ${bucket}/${objectPath}: ${error.message}`)
    } else {
      console.log(`✔ ${bucket}/${objectPath}`)
    }
  }
}
process.exit(failures > 0 ? 1 : 0)
