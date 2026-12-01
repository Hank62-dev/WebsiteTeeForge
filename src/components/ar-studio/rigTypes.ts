import type { Vector3 } from 'three'
import type { ArConfig } from '@/schemas/arConfig.schema'
import type { Product } from '@/schemas/product.schema'

/** An equipped product resolved for rendering. */
export interface RigItem {
  slot: string
  product: Product
  config: ArConfig
  colorHex: string | null
}

/**
 * Live arm directions (camera space, mirrored view) written by GarmentRig every
 * frame and read by skinned garments. "left" = the viewer's left in the mirror
 * (the user's left arm, landmarks 11→13). Mutated in place — never React state.
 */
export interface ArmTargets {
  left: Vector3
  right: Vector3
  leftValid: boolean
  rightValid: boolean
}
