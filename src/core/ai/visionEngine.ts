import {
  FaceLandmarker,
  FilesetResolver,
  GestureRecognizer,
  PoseLandmarker,
  type Landmark,
  type NormalizedLandmark,
} from '@mediapipe/tasks-vision'
import { VISION_CONFIG } from './trackingConfig'

type WasmFileset = Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>>

export interface VisionFeatures {
  face: boolean
  pose: boolean
  gesture: boolean
}

export interface FaceFrame {
  /** Column-major 4x4 facial transformation matrix (canonical face space → camera, cm). */
  matrix: number[]
  landmarks: NormalizedLandmark[]
}

export interface PoseFrame {
  landmarks: NormalizedLandmark[]
  worldLandmarks: Landmark[]
}

export interface HandFrame {
  landmarks: NormalizedLandmark[]
  gesture: string | null
  gestureScore: number
}

/** Latest inference results. Mutated in place every frame and read inside useFrame. */
export interface TrackingFrame {
  timestamp: number
  videoAspect: number
  face: FaceFrame | null
  pose: PoseFrame | null
  hand: HandFrame | null
  faceSeenAt: number
  poseSeenAt: number
  handSeenAt: number
}

/**
 * Singleton around MediaPipe Tasks Vision. Models are created lazily (only when
 * a slot needs them) on the GPU delegate, falling back to CPU.
 */
class VisionEngine {
  readonly frame: TrackingFrame = {
    timestamp: 0,
    videoAspect: 16 / 9,
    face: null,
    pose: null,
    hand: null,
    faceSeenAt: 0,
    poseSeenAt: 0,
    handSeenAt: 0,
  }

  private fileset: Promise<WasmFileset> | null = null
  private face: Promise<FaceLandmarker> | null = null
  private pose: Promise<PoseLandmarker> | null = null
  private gesture: Promise<GestureRecognizer> | null = null
  private faceReady: FaceLandmarker | null = null
  private poseReady: PoseLandmarker | null = null
  private gestureReady: GestureRecognizer | null = null
  private lastTimestamp = -1
  private frameCount = 0

  private getFileset(): Promise<WasmFileset> {
    this.fileset ??= FilesetResolver.forVisionTasks(VISION_CONFIG.wasmBaseUrl)
    return this.fileset
  }

  private async withGpuFallback<T>(create: (delegate: 'GPU' | 'CPU') => Promise<T>): Promise<T> {
    try {
      return await create('GPU')
    } catch (error) {
      console.warn('[visionEngine] GPU delegate unavailable, falling back to CPU', error)
      return create('CPU')
    }
  }

  /** Ensures the requested models are loaded. Safe to call repeatedly. */
  async load(features: VisionFeatures): Promise<void> {
    const tasks: Promise<unknown>[] = []

    if (features.face) {
      this.face ??= this.getFileset().then((fileset) =>
        this.withGpuFallback((delegate) =>
          FaceLandmarker.createFromOptions(fileset, {
            baseOptions: { modelAssetPath: VISION_CONFIG.faceModelUrl, delegate },
            runningMode: 'VIDEO',
            numFaces: 1,
            outputFacialTransformationMatrixes: true,
            outputFaceBlendshapes: false,
            minFaceDetectionConfidence: VISION_CONFIG.minFaceConfidence,
            minTrackingConfidence: VISION_CONFIG.minFaceConfidence,
          }),
        ),
      )
      tasks.push(this.face.then((t) => (this.faceReady = t)))
    }

    if (features.pose) {
      this.pose ??= this.getFileset().then((fileset) =>
        this.withGpuFallback((delegate) =>
          PoseLandmarker.createFromOptions(fileset, {
            baseOptions: { modelAssetPath: VISION_CONFIG.poseModelUrl, delegate },
            runningMode: 'VIDEO',
            numPoses: 1,
            minPoseDetectionConfidence: VISION_CONFIG.minPoseConfidence,
            minTrackingConfidence: VISION_CONFIG.minPoseConfidence,
          }),
        ),
      )
      tasks.push(this.pose.then((t) => (this.poseReady = t)))
    }

    if (features.gesture) {
      this.gesture ??= this.getFileset().then((fileset) =>
        this.withGpuFallback((delegate) =>
          GestureRecognizer.createFromOptions(fileset, {
            baseOptions: { modelAssetPath: VISION_CONFIG.gestureModelUrl, delegate },
            runningMode: 'VIDEO',
            numHands: 1,
            minHandDetectionConfidence: VISION_CONFIG.minHandConfidence,
            minTrackingConfidence: VISION_CONFIG.minHandConfidence,
          }),
        ),
      )
      tasks.push(this.gesture.then((t) => (this.gestureReady = t)))
    }

    await Promise.all(tasks)
  }

  /** Runs every enabled + loaded model on the current video frame. */
  detect(video: HTMLVideoElement, features: VisionFeatures): TrackingFrame {
    const frame = this.frame
    // MediaPipe requires strictly increasing timestamps per task.
    const now = Math.max(performance.now(), this.lastTimestamp + 1)
    this.lastTimestamp = now
    this.frameCount += 1
    frame.timestamp = now
    if (video.videoWidth > 0 && video.videoHeight > 0) frame.videoAspect = video.videoWidth / video.videoHeight

    if (features.face && this.faceReady) {
      const result = this.faceReady.detectForVideo(video, now)
      const matrix = result.facialTransformationMatrixes[0]
      const landmarks = result.faceLandmarks[0]
      frame.face = matrix && landmarks ? { matrix: matrix.data, landmarks } : null
      if (frame.face) frame.faceSeenAt = now
    } else if (!features.face) {
      frame.face = null
    }

    if (features.pose && this.poseReady) {
      const result = this.poseReady.detectForVideo(video, now)
      const landmarks = result.landmarks[0]
      const worldLandmarks = result.worldLandmarks[0]
      frame.pose = landmarks && worldLandmarks ? { landmarks, worldLandmarks } : null
      if (frame.pose) frame.poseSeenAt = now
    } else if (!features.pose) {
      frame.pose = null
    }

    if (features.gesture && this.gestureReady) {
      if (this.frameCount % VISION_CONFIG.gestureFrameStride === 0) {
        const result = this.gestureReady.recognizeForVideo(video, now)
        const landmarks = result.landmarks[0]
        const top = result.gestures[0]?.[0]
        frame.hand = landmarks
          ? { landmarks, gesture: top?.categoryName ?? null, gestureScore: top?.score ?? 0 }
          : null
        if (frame.hand) frame.handSeenAt = now
      }
    } else if (!features.gesture) {
      frame.hand = null
    }

    return frame
  }

  /** Releases all WASM/GPU resources (e.g. when leaving the studio for good). */
  dispose(): void {
    this.faceReady?.close()
    this.poseReady?.close()
    this.gestureReady?.close()
    this.faceReady = this.poseReady = this.gestureReady = null
    this.face = this.pose = this.gesture = null
    this.frame.face = this.frame.pose = this.frame.hand = null
  }
}

export const visionEngine = new VisionEngine()
