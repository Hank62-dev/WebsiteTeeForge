import { Euler, MathUtils, Matrix4, Quaternion, Vector3 } from 'three'
import { CAMERA_CONFIG, SMOOTHING_ALPHA } from './trackingConfig'

export interface PoseTarget {
  position: Vector3
  quaternion: Quaternion
  scale: number
}

export const createPoseTarget = (): PoseTarget => ({
  position: new Vector3(),
  quaternion: new Quaternion(),
  scale: 1,
})

/** Lerp/Slerp an object's transform toward a target to remove landmark jitter. */
export function smoothTowards(
  object: { position: Vector3; quaternion: Quaternion; scale: Vector3 },
  target: PoseTarget,
  alpha: number = SMOOTHING_ALPHA,
): void {
  object.position.lerp(target.position, alpha)
  object.quaternion.slerp(target.quaternion, alpha)
  const s = MathUtils.lerp(object.scale.x, target.scale, alpha)
  object.scale.setScalar(s)
}

/** Snap instantly (used on the first frame after tracking is (re)acquired). */
export function snapTo(
  object: { position: Vector3; quaternion: Quaternion; scale: Vector3 },
  target: PoseTarget,
): void {
  object.position.copy(target.position)
  object.quaternion.copy(target.quaternion)
  object.scale.setScalar(target.scale)
}

const _m = new Matrix4()
const _s = new Vector3()

/**
 * Converts MediaPipe's column-major facial transformation matrix into a pose
 * for the mirrored (selfie) view: reflect across the YZ plane, then conjugate
 * the rotation so the model itself is not mirrored.
 */
export function faceMatrixToMirroredPose(data: ArrayLike<number>, out: PoseTarget): PoseTarget {
  _m.fromArray(Array.from(data))
  _m.decompose(out.position, out.quaternion, _s)
  out.position.x = -out.position.x
  out.quaternion.set(out.quaternion.x, -out.quaternion.y, -out.quaternion.z, out.quaternion.w)
  out.scale = (_s.x + _s.y + _s.z) / 3
  return out
}

/**
 * Back-projects a normalized video coordinate (0..1, un-mirrored) onto a plane
 * `depth` units in front of the camera, returning mirrored camera-space XYZ.
 */
export function unprojectNormalized(u: number, v: number, depth: number, videoAspect: number, out: Vector3): Vector3 {
  const tanHalf = Math.tan(MathUtils.degToRad(CAMERA_CONFIG.verticalFovDeg) / 2)
  const halfH = tanHalf * depth
  const halfW = halfH * videoAspect
  return out.set((0.5 - u) * 2 * halfW, (0.5 - v) * 2 * halfH, -depth)
}

/** Depth at which a span of `normalizedWidth` (fraction of frame width) measures `realWidth`. */
export function depthFromWidth(normalizedWidth: number, realWidth: number, videoAspect: number): number {
  const tanHalf = Math.tan(MathUtils.degToRad(CAMERA_CONFIG.verticalFovDeg) / 2)
  return realWidth / Math.max(normalizedWidth, 1e-4) / (2 * tanHalf * videoAspect)
}

/** MediaPipe world landmark (x right, y down, z away; un-mirrored) → mirrored three.js axes. */
export function worldLandmarkToMirrored(p: { x: number; y: number; z: number }, out: Vector3): Vector3 {
  return out.set(-p.x, -p.y, -p.z)
}

const _right = new Vector3()
const _up = new Vector3()
const _forward = new Vector3()
const _basis = new Matrix4()

/** Orientation whose +X runs screen-left→right shoulder and +Y runs hips→shoulders. */
export function torsoQuaternion(
  screenLeftShoulder: Vector3,
  screenRightShoulder: Vector3,
  hipMid: Vector3,
  shoulderMid: Vector3,
  out: Quaternion,
): Quaternion {
  _right.subVectors(screenRightShoulder, screenLeftShoulder).normalize()
  _up.subVectors(shoulderMid, hipMid).normalize()
  _forward.crossVectors(_right, _up).normalize()
  _up.crossVectors(_forward, _right).normalize()
  _basis.makeBasis(_right, _up, _forward)
  return out.setFromRotationMatrix(_basis)
}

export const degreesToEuler = ([x, y, z]: readonly [number, number, number]): Euler =>
  new Euler(MathUtils.degToRad(x), MathUtils.degToRad(y), MathUtils.degToRad(z), 'XYZ')

/** Object-cover crop of a video inside a container, expressed for Camera.setViewOffset. */
export function coverViewOffset(videoW: number, videoH: number, boxW: number, boxH: number) {
  const scale = Math.max(boxW / videoW, boxH / videoH)
  const fullWidth = videoW * scale
  const fullHeight = videoH * scale
  return {
    fullWidth,
    fullHeight,
    x: (fullWidth - boxW) / 2,
    y: (fullHeight - boxH) / 2,
    width: boxW,
    height: boxH,
  }
}
