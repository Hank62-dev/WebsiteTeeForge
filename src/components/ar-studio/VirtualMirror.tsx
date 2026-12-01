import { useEffect, useRef, useState, type RefObject } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { Environment, PerspectiveCamera } from '@react-three/drei'
import type { PerspectiveCamera as ThreePerspectiveCamera } from 'three'
import { coverViewOffset } from '@/core/ai/mathUtils'
import { CAMERA_CONFIG } from '@/core/ai/trackingConfig'
import { cn } from '@/lib/utils'
import { GarmentRig } from './GarmentRig'
import { HeadwearRig } from './HeadwearRig'
import type { RigItem } from './rigTypes'

export interface MirrorHandles {
  video: HTMLVideoElement | null
  canvas: HTMLCanvasElement | null
}

interface VirtualMirrorProps {
  /** Raw webcam element (owned by useWebcam). */
  videoRef: RefObject<HTMLVideoElement | null>
  /** Element showing the AI try-on output stream (Decart), when one is active. */
  aiVideoRef: RefObject<HTMLVideoElement | null>
  aiStream: MediaStream | null
  handlesRef: RefObject<MirrorHandles>
  faceItems: RigItem[]
  garmentItems: RigItem[]
}

/**
 * Mirrored webcam (or AI try-on) video with a transparent WebGL layer on top.
 * The camera uses MediaPipe's FOV and a view offset matching the video's
 * object-cover crop so 3D items line up with the user at any viewport size.
 */
export function VirtualMirror({ videoRef, aiVideoRef, aiStream, handlesRef, faceItems, garmentItems }: VirtualMirrorProps) {
  const [videoSize, setVideoSize] = useState<{ width: number; height: number } | null>(null)
  const showAi = aiStream !== null

  useEffect(() => {
    const aiVideo = aiVideoRef.current
    if (!aiVideo) return
    aiVideo.srcObject = aiStream
    if (aiStream) void aiVideo.play().catch(() => undefined)
  }, [aiStream, aiVideoRef])

  // Track whichever element is on screen: snapshots and the 3D camera follow it.
  useEffect(() => {
    const video = showAi ? aiVideoRef.current : videoRef.current
    if (!video) return
    handlesRef.current.video = video
    const update = () => {
      if (video.videoWidth > 0) setVideoSize({ width: video.videoWidth, height: video.videoHeight })
    }
    update()
    video.addEventListener('loadedmetadata', update)
    video.addEventListener('resize', update)
    return () => {
      video.removeEventListener('loadedmetadata', update)
      video.removeEventListener('resize', update)
    }
  }, [showAi, videoRef, aiVideoRef, handlesRef])

  return (
    <div className="absolute inset-0 overflow-hidden bg-black">
      <video
        ref={videoRef}
        playsInline
        muted
        autoPlay
        className={cn('absolute inset-0 size-full object-cover', showAi && 'invisible')}
        style={{ transform: 'scaleX(-1)' }}
      />
      <video
        ref={aiVideoRef}
        playsInline
        muted
        autoPlay
        className={cn('absolute inset-0 size-full object-cover', !showAi && 'invisible')}
        style={{ transform: 'scaleX(-1)' }}
      />
      <Canvas
        className="!absolute inset-0"
        gl={{ alpha: true, antialias: true, preserveDrawingBuffer: true }}
        dpr={[1, 2]}
        onCreated={({ gl }) => {
          gl.setClearColor(0x000000, 0)
          handlesRef.current.canvas = gl.domElement
        }}
      >
        <MirrorCamera videoSize={videoSize} />
        <ambientLight intensity={0.6} />
        <directionalLight position={[30, 60, 40]} intensity={1.4} />
        <directionalLight position={[-40, 20, 20]} intensity={0.5} />
        <Environment preset="city" />
        {faceItems.length > 0 && <HeadwearRig items={faceItems} />}
        {garmentItems.length > 0 && <GarmentRig items={garmentItems} />}
      </Canvas>
    </div>
  )
}

function MirrorCamera({ videoSize }: { videoSize: { width: number; height: number } | null }) {
  const cameraRef = useRef<ThreePerspectiveCamera>(null)
  const size = useThree((s) => s.size)

  useEffect(() => {
    const camera = cameraRef.current
    if (!camera) return
    const video = videoSize ?? { width: CAMERA_CONFIG.idealWidth, height: CAMERA_CONFIG.idealHeight }
    camera.aspect = video.width / video.height
    const offset = coverViewOffset(video.width, video.height, size.width, size.height)
    camera.setViewOffset(offset.fullWidth, offset.fullHeight, offset.x, offset.y, offset.width, offset.height)
    camera.updateProjectionMatrix()
  }, [videoSize, size.width, size.height])

  return (
    <PerspectiveCamera
      ref={cameraRef}
      makeDefault
      manual
      fov={CAMERA_CONFIG.verticalFovDeg}
      near={CAMERA_CONFIG.near}
      far={CAMERA_CONFIG.far}
      position={[0, 0, 0]}
    />
  )
}
