import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import type { Group } from 'three'
import { createPoseTarget, faceMatrixToMirroredPose, smoothTowards, snapTo } from '@/core/ai/mathUtils'
import { LOST_TRACKING_GRACE_MS, resolveAnchor } from '@/core/ai/trackingConfig'
import { visionEngine } from '@/core/ai/visionEngine'
import { ARItemModel } from './ARItemModel'
import { ItemBoundary } from './ItemBoundary'
import { HeadOccluder } from './OccluderMesh'
import type { RigItem } from './rigTypes'

/**
 * Face-anchored rig for glasses and hats. The group follows MediaPipe's facial
 * transformation matrix (canonical face space, cm); each item hangs from its
 * `ar_config.anchorLandmark` point inside that space.
 */
export function HeadwearRig({ items }: { items: RigItem[] }) {
  const anchorRef = useRef<Group>(null)
  const target = useRef(createPoseTarget())
  const wasTracking = useRef(false)

  useFrame(() => {
    const anchor = anchorRef.current
    if (!anchor) return
    const frame = visionEngine.frame
    const tracking = frame.face !== null || frame.timestamp - frame.faceSeenAt < LOST_TRACKING_GRACE_MS
    anchor.visible = tracking && frame.faceSeenAt > 0
    if (!frame.face) {
      if (!tracking) wasTracking.current = false
      return
    }
    faceMatrixToMirroredPose(frame.face.matrix, target.current)
    if (wasTracking.current) smoothTowards(anchor, target.current)
    else snapTo(anchor, target.current)
    wasTracking.current = true
  })

  return (
    <group ref={anchorRef} visible={false}>
      <HeadOccluder />
      {items.map((item) => {
        const anchor = resolveAnchor(item.config.anchorLandmark, item.product.category.ar_tracking_mode)
        return (
          <group key={item.slot} position={[...anchor.point]}>
            <ItemBoundary name={item.product.name} url={item.product.modelUrl}>
              <ARItemModel
                url={item.product.modelUrl}
                config={item.config}
                fitWidth={anchor.fitWidth}
                colorHex={item.colorHex}
              />
            </ItemBoundary>
          </group>
        )
      })}
    </group>
  )
}
