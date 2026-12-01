import { useCallback, useEffect, useRef, useState } from 'react'
import { CAMERA_CONFIG } from '@/core/ai/trackingConfig'

export type WebcamStatus = 'idle' | 'requesting' | 'active' | 'denied' | 'unavailable' | 'error'

/** Starts the user-facing camera and binds it to a <video> element. */
export function useWebcam() {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const [status, setStatus] = useState<WebcamStatus>('idle')
  const [error, setError] = useState<string | null>(null)
  const [stream, setStream] = useState<MediaStream | null>(null)

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    if (videoRef.current) videoRef.current.srcObject = null
    setStream(null)
    setStatus('idle')
  }, [])

  const start = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus('unavailable')
      setError('This browser does not support camera access (HTTPS is required).')
      return
    }
    setStatus('requesting')
    setError(null)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: 'user',
          width: { ideal: CAMERA_CONFIG.idealWidth },
          height: { ideal: CAMERA_CONFIG.idealHeight },
        },
      })
      streamRef.current?.getTracks().forEach((track) => track.stop())
      streamRef.current = stream
      const video = videoRef.current
      if (video) {
        video.srcObject = stream
        await video.play().catch(() => undefined)
      }
      setStream(stream)
      setStatus('active')
    } catch (err) {
      const name = err instanceof DOMException ? err.name : ''
      setStatus(name === 'NotAllowedError' ? 'denied' : name === 'NotFoundError' ? 'unavailable' : 'error')
      setError(err instanceof Error ? err.message : 'Could not start the camera')
    }
  }, [])

  useEffect(() => stop, [stop])

  return { videoRef, stream, status, error, start, stop }
}
