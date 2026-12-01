import { z } from 'zod'

const envSchema = z.object({
  VITE_SUPABASE_URL: z.url({ message: 'VITE_SUPABASE_URL must be a valid URL' }),
  VITE_SUPABASE_ANON_KEY: z.string().min(1, 'VITE_SUPABASE_ANON_KEY is required'),
  VITE_ENABLE_ADMIN_CALIBRATION: z
    .enum(['true', 'false'])
    .optional()
    .transform((value) => value === 'true'),
})

const parsed = envSchema.safeParse(import.meta.env)

/** Human-readable configuration problems (empty when the env is valid). */
export const envErrors: string[] = parsed.success
  ? []
  : parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`)

export const env = {
  supabaseUrl: parsed.success ? parsed.data.VITE_SUPABASE_URL : 'http://localhost:54321',
  supabaseAnonKey: parsed.success ? parsed.data.VITE_SUPABASE_ANON_KEY : 'missing-anon-key',
  enableAdminCalibration: parsed.success ? parsed.data.VITE_ENABLE_ADMIN_CALIBRATION : false,
} as const
