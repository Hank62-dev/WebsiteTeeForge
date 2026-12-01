import { z } from 'zod'

export const ANCHOR_LANDMARKS = ['default', 'nose_bridge', 'forehead', 'head_top', 'shoulders'] as const
export type AnchorLandmark = (typeof ANCHOR_LANDMARKS)[number]

const vec3 = z.tuple([z.number(), z.number(), z.number()])
export type Vec3Tuple = z.infer<typeof vec3>

/** Per-model spatial calibration stored in `products.ar_config`. */
export const arConfigSchema = z.object({
  /** Offset in fractions of the item's fitted width (x right, y up, z towards camera). */
  positionOffset: vec3.default([0, 0, 0]),
  /** Euler rotation offset in degrees (XYZ order). */
  rotationOffset: vec3.default([0, 0, 0]),
  scaleMultiplier: z.number().positive().default(1),
  anchorLandmark: z.enum(ANCHOR_LANDMARKS).catch('default').default('default'),
  /** Mesh names recoloured by colour variants. Omitted = all meshes, [] = none. */
  colorTargetMeshes: z.array(z.string()).optional(),
})

export type ArConfig = z.infer<typeof arConfigSchema>

export const DEFAULT_AR_CONFIG: ArConfig = {
  positionOffset: [0, 0, 0],
  rotationOffset: [0, 0, 0],
  scaleMultiplier: 1,
  anchorLandmark: 'default',
}

/** Parses untrusted JSON, falling back to defaults field by field. */
export function parseArConfig(value: unknown): ArConfig {
  const result = arConfigSchema.safeParse(value ?? {})
  return result.success ? result.data : DEFAULT_AR_CONFIG
}
