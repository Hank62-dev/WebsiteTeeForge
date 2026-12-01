import { useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { MathUtils, Vector3, type Group } from 'three'
import {
  createPoseTarget,
  depthFromWidth,
  smoothTowards,
  snapTo,
  torsoQuaternion,
  unprojectNormalized,
  worldLandmarkToMirrored,
} from '@/core/ai/mathUtils'
import { ARM_CONFIG, BODY_CONFIG, LOST_TRACKING_GRACE_MS, POSE_LANDMARKS, resolveAnchor } from '@/core/ai/trackingConfig'
import { visionEngine, type PoseFrame } from '@/core/ai/visionEngine'
import { ARItemModel } from './ARItemModel'
import { ItemBoundary } from './ItemBoundary'
import { TorsoOccluder } from './OccluderMesh'
import type { ArmTargets, RigItem } from './rigTypes'

const CM_PER_METER = 100
/** Plausible adult shoulder-joint widths; outside this the world estimate is ignored. */
const SHOULDER_RANGE_CM = [26, 56] as const

const _ls = new Vector3()
const _rs = new Vector3()
const _lh = new Vector3()
const _rh = new Vector3()
const _shoulderMid = new Vector3()
const _hipMid = new Vector3()

/**
 * Pose-anchored rig for tops. Position comes from the 2D shoulder midpoint
 * back-projected to a depth recovered from apparent shoulder width; rotation
 * (yaw/roll/pitch) comes from metric world landmarks. Units = shoulder widths.
 */
export function GarmentRig({ items }: { items: RigItem[] }) {
  const anchorRef = useRef<Group>(null)
  const target = useRef(createPoseTarget())
  const wasTracking = useRef(false)
  // Stable mutable container shared with the skinned models (updated in useFrame, never re-rendered).
  const [armTargets] = useState<ArmTargets>(() => ({
    left: new Vector3(),
    right: new Vector3(),
    leftValid: false,
    rightValid: false,
  }))

  useFrame(() => {
    const anchor = anchorRef.current
    if (!anchor) return
    const frame = visionEngine.frame
    const recent = frame.timestamp - frame.poseSeenAt < LOST_TRACKING_GRACE_MS && frame.poseSeenAt > 0
    computeArmTargets(frame.pose, armTargets)
    if (!frame.pose || !computeTorsoTarget(frame.pose, frame.videoAspect, target.current)) {
      anchor.visible = recent && wasTracking.current
      if (!recent) wasTracking.current = false
      return
    }
    if (wasTracking.current) smoothTowards(anchor, target.current)
    else snapTo(anchor, target.current)
    wasTracking.current = true
    anchor.visible = true
  })

  return (
    <group ref={anchorRef} visible={false}>
      <TorsoOccluder />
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
                armTargets={armTargets}
              />
            </ItemBoundary>
          </group>
        )
      })}
    </group>
  )
}

function computeTorsoTarget(
  pose: PoseFrame,
  videoAspect: number,
  out: ReturnType<typeof createPoseTarget>,
): boolean {
  const { landmarks, worldLandmarks } = pose
  const ls2 = landmarks[POSE_LANDMARKS.leftShoulder]
  const rs2 = landmarks[POSE_LANDMARKS.rightShoulder]
  const ls3 = worldLandmarks[POSE_LANDMARKS.leftShoulder]
  const rs3 = worldLandmarks[POSE_LANDMARKS.rightShoulder]
  const lh3 = worldLandmarks[POSE_LANDMARKS.leftHip]
  const rh3 = worldLandmarks[POSE_LANDMARKS.rightHip]
  if (!ls2 || !rs2 || !ls3 || !rs3 || !lh3 || !rh3) return false
  if ((ls2.visibility ?? 1) < BODY_CONFIG.minLandmarkVisibility || (rs2.visibility ?? 1) < BODY_CONFIG.minLandmarkVisibility) {
    return false
  }

  // Metric shoulder width (falls back to an average when the estimate is implausible).
  worldLandmarkToMirrored(ls3, _ls)
  worldLandmarkToMirrored(rs3, _rs)
  const worldWidthCm = _ls.distanceTo(_rs) * CM_PER_METER
  const shoulderCm =
    worldWidthCm >= SHOULDER_RANGE_CM[0] && worldWidthCm <= SHOULDER_RANGE_CM[1]
      ? worldWidthCm
      : BODY_CONFIG.shoulderWidthCm

  // Fraction of that width visible in the image plane (shrinks as the user turns).
  const planarFraction = MathUtils.clamp(Math.hypot(_ls.x - _rs.x, _ls.y - _rs.y) / Math.max(_ls.distanceTo(_rs), 1e-4), 0.2, 1)
  const apparentWidth = Math.hypot(ls2.x - rs2.x, (ls2.y - rs2.y) / videoAspect)
  const depth = depthFromWidth(apparentWidth, shoulderCm * planarFraction, videoAspect)

  unprojectNormalized((ls2.x + rs2.x) / 2, (ls2.y + rs2.y) / 2, depth, videoAspect, out.position)

  worldLandmarkToMirrored(lh3, _lh)
  worldLandmarkToMirrored(rh3, _rh)
  _shoulderMid.addVectors(_ls, _rs).multiplyScalar(0.5)
  _hipMid.addVectors(_lh, _rh).multiplyScalar(0.5)
  // In the mirrored view the user's right shoulder (12) appears on the right.
  torsoQuaternion(_ls, _rs, _hipMid, _shoulderMid, out.quaternion)
  out.scale = shoulderCm
  return true
}

const _shoulder = new Vector3()
const _elbow = new Vector3()

/** Shoulder→elbow directions per arm, in the same mirrored camera frame as the torso. */
function computeArmTargets(pose: PoseFrame | null, out: ArmTargets): void {
  out.leftValid = false
  out.rightValid = false
  if (!pose) return
  const arms = [
    { shoulder: POSE_LANDMARKS.leftShoulder, elbow: ARM_CONFIG.leftElbow, key: 'left' },
    { shoulder: POSE_LANDMARKS.rightShoulder, elbow: ARM_CONFIG.rightElbow, key: 'right' },
  ] as const
  for (const arm of arms) {
    const elbow2d = pose.landmarks[arm.elbow]
    const shoulder3d = pose.worldLandmarks[arm.shoulder]
    const elbow3d = pose.worldLandmarks[arm.elbow]
    if (!elbow2d || !shoulder3d || !elbow3d) continue
    if ((elbow2d.visibility ?? 1) < ARM_CONFIG.minElbowVisibility) continue
    worldLandmarkToMirrored(shoulder3d, _shoulder)
    worldLandmarkToMirrored(elbow3d, _elbow)
    const direction = _elbow.sub(_shoulder)
    if (direction.lengthSq() < 1e-8) continue
    out[arm.key].copy(direction).normalize()
    if (arm.key === 'left') out.leftValid = true
    else out.rightValid = true
  }
}
