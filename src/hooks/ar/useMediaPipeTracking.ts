import { useEffect, useRef, type RefObject } from 'react'
import { GestureInterpreter, type GestureAction } from '@/core/ai/gestureInterpreter'
import { LOST_TRACKING_GRACE_MS } from '@/core/ai/trackingConfig'
import { visionEngine, type VisionFeatures } from '@/core/ai/visionEngine'
import { useTryOnStore } from '@/store/useTryOnStore'

interface TrackingOptions {
  enabled: boolean
  features: VisionFeatures
  onGesture?: (action: GestureAction) => void
}

/**
 * Drives the MediaPipe inference loop with requestAnimationFrame, only running
 * when the video has a new frame. Results land in `visionEngine.frame` (read by
 * the 3D rigs at 60 FPS); React state only receives coarse status changes.
 */
export function useMediaPipeTracking(videoRef: RefObject<HTMLVideoElement | null>, options: TrackingOptions) {
  const { enabled, features, onGesture } = options
  const setEngineStatus = useTryOnStore((s) => s.setEngineStatus)
  const setTracking = useTryOnStore((s) => s.setTracking)
  const onGestureRef = useRef(onGesture)
  useEffect(() => {
    onGestureRef.current = onGesture
  }, [onGesture])

  const { face, pose, gesture } = features

  useEffect(() => {
    if (!enabled) return
    let cancelled = false
    let rafId = 0
    let lastVideoTime = -1
    const wanted: VisionFeatures = { face, pose, gesture }
    const interpreter = new GestureInterpreter()

    const loop = () => {
      if (cancelled) return
      const video = videoRef.current
      if (video && video.readyState >= 2 && video.currentTime !== lastVideoTime) {
        lastVideoTime = video.currentTime
        try {
          const frame = visionEngine.detect(video, wanted)
          const now = frame.timestamp
          setTracking({
            face: now - frame.faceSeenAt < LOST_TRACKING_GRACE_MS && wanted.face,
            pose: now - frame.poseSeenAt < LOST_TRACKING_GRACE_MS && wanted.pose,
            hand: frame.hand !== null && wanted.gesture,
          })
          if (wanted.gesture) {
            const action = interpreter.process(frame.hand, now)
            if (action) onGestureRef.current?.(action)
          }
        } catch (error) {
          console.error('[useMediaPipeTracking] inference failed', error)
        }
      }
      rafId = requestAnimationFrame(loop)
    }

    setEngineStatus('loading')
    visionEngine
      .load(wanted)
      .then(() => {
        if (cancelled) return
        setEngineStatus('ready')
        rafId = requestAnimationFrame(loop)
      })
      .catch((error: unknown) => {
        if (cancelled) return
        setEngineStatus('error', error instanceof Error ? error.message : 'Failed to load vision models')
      })

    return () => {
      cancelled = true
      cancelAnimationFrame(rafId)
    }
  }, [enabled, face, pose, gesture, videoRef, setEngineStatus, setTracking])
}
