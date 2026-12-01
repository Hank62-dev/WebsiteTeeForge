import { OCCLUDER_CONFIG } from '@/core/ai/trackingConfig'

export const OCCLUDER_RENDER_ORDER = 1

/** Writes depth only: hides item geometry behind the user's real head/body. */
function DepthOnlyMaterial() {
  return <meshBasicMaterial colorWrite={false} depthWrite />
}

/** Head proxy in canonical face space (cm). Mount inside the face anchor. */
export function HeadOccluder() {
  return (
    <group>
      {[OCCLUDER_CONFIG.head, OCCLUDER_CONFIG.cranium].map(({ center, radii }) => (
        <mesh key={center.join()} position={[...center]} scale={[...radii]} renderOrder={OCCLUDER_RENDER_ORDER}>
          <sphereGeometry args={[1, 32, 24]} />
          <DepthOnlyMaterial />
        </mesh>
      ))}
    </group>
  )
}

/** Neck + upper-torso proxy in shoulder-width units. Mount inside the body anchor. */
export function TorsoOccluder() {
  const { neck, torso } = OCCLUDER_CONFIG
  return (
    <group>
      <mesh position={[...neck.center]} renderOrder={OCCLUDER_RENDER_ORDER}>
        <capsuleGeometry args={[neck.radius, neck.height, 8, 16]} />
        <DepthOnlyMaterial />
      </mesh>
      <mesh position={[...torso.center]} renderOrder={OCCLUDER_RENDER_ORDER}>
        <boxGeometry args={[...torso.size]} />
        <DepthOnlyMaterial />
      </mesh>
    </group>
  )
}
