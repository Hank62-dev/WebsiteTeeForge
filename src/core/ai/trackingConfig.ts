import type { AnchorLandmark } from '@/schemas/arConfig.schema'
import type { Category } from '@/schemas/product.schema'

/**
 * Engine-level tracking constants (physical measurements, model URLs, tuning).
 * Per-product alignment lives in Supabase `products.ar_config`, not here.
 *
 * Face-space coordinates are centimetres in MediaPipe's canonical face model
 * (mediapipe/modules/face_geometry/data/canonical_face_model.obj), which is the
 * space `facialTransformationMatrixes` maps from.
 */

const MEDIAPIPE_MODEL_BASE = 'https://storage.googleapis.com/mediapipe-models'

export const VISION_CONFIG = {
  wasmBaseUrl: `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${__MEDIAPIPE_VERSION__}/wasm`,
  faceModelUrl: `${MEDIAPIPE_MODEL_BASE}/face_landmarker/face_landmarker/float16/1/face_landmarker.task`,
  poseModelUrl: `${MEDIAPIPE_MODEL_BASE}/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task`,
  gestureModelUrl: `${MEDIAPIPE_MODEL_BASE}/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task`,
  minPoseConfidence: 0.5,
  minFaceConfidence: 0.5,
  minHandConfidence: 0.5,
  /** Gesture recognition is costlier and needs less temporal resolution. */
  gestureFrameStride: 2,
} as const

export const CAMERA_CONFIG = {
  /** MediaPipe face geometry assumes this vertical FOV for its transformation matrix. */
  verticalFovDeg: 63,
  near: 1,
  far: 10000,
  idealWidth: 1280,
  idealHeight: 720,
} as const

/** Frame-to-frame interpolation factor for Vector3.lerp / Quaternion.slerp. */
export const SMOOTHING_ALPHA = 0.35

/** Seconds without detections before an item fades out. */
export const LOST_TRACKING_GRACE_MS = 400

/** Pose landmark indices (BlazePose 33-point topology). */
export const POSE_LANDMARKS = {
  leftShoulder: 11,
  rightShoulder: 12,
  leftHip: 23,
  rightHip: 24,
} as const

/** Sleeve bones follow the shoulder→elbow vector of each arm. */
export const ARM_CONFIG = {
  leftElbow: 13,
  rightElbow: 14,
  minElbowVisibility: 0.5,
  /** Largest rotation a sleeve may swing away from its rest pose. */
  maxSwingDeg: 110,
} as const

export const BODY_CONFIG = {
  /** Average biacromial (shoulder-joint) width used to recover metric depth. */
  shoulderWidthCm: 38,
  minLandmarkVisibility: 0.5,
} as const

interface AnchorDefinition {
  /**
   * Where the model origin sits inside its tracking anchor:
   * face anchors → canonical face space (cm); body anchors → shoulder widths
   * relative to the midpoint of the shoulder joints.
   */
  point: readonly [number, number, number]
  /** Width the normalised (unit-width) model is fitted to, in anchor units. */
  fitWidth: number
}

export const ANCHORS: Record<Exclude<AnchorLandmark, 'default'>, AnchorDefinition> = {
  /** Lens centre: just below landmark #168, at pupil height, ~1.5 cm in front of the eyes. Fit: temple-to-temple. */
  nose_bridge: { point: [0, 2.6, 5.4], fitWidth: 16 },
  /**
   * Centre of a cap's inner rim: level, just below the hairline, centred over the skull.
   * A level rim keeps the brim roughly horizontal, as a cap is normally worn.
   */
  forehead: { point: [0, 7.0, -2.8], fitWidth: 19 },
  /** Slightly higher seat for wide-brim hats. */
  head_top: { point: [0, 8.0, -2.8], fitWidth: 19 },
  /**
   * Neck base: the collar sits above the shoulder joints MediaPipe reports.
   * Fit: tee bounding width ÷ joint-to-joint width (see scripts/generate-ar-models.ts).
   */
  shoulders: { point: [0, 0.14, 0], fitWidth: 1.56 },
}

export const DEFAULT_ANCHOR_BY_MODE: Record<Category['ar_tracking_mode'], Exclude<AnchorLandmark, 'default'>> = {
  face_matrix: 'nose_bridge',
  pose_upper_body: 'shoulders',
  // Not rendered in 3D; kept so every mode has a defined anchor.
  ai_vton: 'shoulders',
}

export function resolveAnchor(anchor: AnchorLandmark, mode: Category['ar_tracking_mode']) {
  const key = anchor === 'default' ? DEFAULT_ANCHOR_BY_MODE[mode] : anchor
  return { key, ...ANCHORS[key] }
}

/** Invisible depth-only proxies (see OccluderMesh). */
export const OCCLUDER_CONFIG = {
  /**
   * Head proxy in canonical face space (cm): a deep ellipsoid whose front is nearly flat and
   * sits just behind the skin (z ≈ 4) from the eyes up to the hairline. That keeps lenses
   * (z ≈ 5.4) in front of it while still hiding the inside of a cap's crown over the forehead.
   * It is narrower than the temples so the near glasses arm stays visible.
   */
  head: { center: [0, 4.5, -10] as const, radii: [7.1, 13, 14.3] as const },
  /**
   * Upper skull: wider than `head` at hat height so the inside of a cap's crown never shows
   * beside the forehead, yet it tapers to < 7.75 cm half-width at temple-arm height and stays
   * behind the lenses (z ≈ 4.4 at y = 2.6).
   */
  cranium: { center: [0, 7, -3] as const, radii: [8.6, 7, 9.5] as const },
  /** Neck + upper torso in shoulder-width units, behind the garment's front surface. */
  // Generous neck: hides the inside back of the collar, which sits well behind the throat.
  neck: { center: [0, 0.3, -0.22] as const, radius: 0.22, height: 0.5 },
  torso: { center: [0, -0.55, -0.22] as const, size: [0.86, 1.1, 0.34] as const },
} as const

export const GESTURE_CONFIG = {
  /** Horizontal wrist travel (fraction of frame width) that counts as a swipe. */
  swipeDistance: 0.22,
  /** ...within this time window. */
  swipeWindowMs: 450,
  /** Ignore further swipes for this long after one fires. */
  cooldownMs: 900,
  /** Hold a closed fist this long to cycle the active outfit slot. */
  fistHoldMs: 900,
  minGestureScore: 0.6,
  /** Wrist landmark index in the 21-point hand topology. */
  wristIndex: 0,
  indexTipIndex: 8,
} as const
