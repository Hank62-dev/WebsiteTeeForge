import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Hand, Layers } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { GESTURE_CONFIG } from '@/core/ai/trackingConfig'
import { visionEngine } from '@/core/ai/visionEngine'
import { cn } from '@/lib/utils'
import { useTryOnStore } from '@/store/useTryOnStore'

const FEEDBACK_VISIBLE_MS = 900

const ACTION_UI = {
  swipe_left: { icon: ArrowLeft, label: 'Previous item' },
  swipe_right: { icon: ArrowRight, label: 'Next item' },
  next_slot: { icon: Layers, label: 'Next slot' },
} as const

/**
 * Visual feedback for air gestures: a cursor following the index fingertip
 * (positioned via refs, no React re-render per frame) plus a toast-like flash
 * for each recognised action.
 */
export function GestureCursor({ containerRef }: { containerRef: React.RefObject<HTMLDivElement | null> }) {
  const cursorRef = useRef<HTMLDivElement>(null)
  const labelRef = useRef<HTMLSpanElement>(null)
  const feedback = useTryOnStore((s) => s.gestureFeedback)
  const [dismissedAt, setDismissedAt] = useState(0)

  useEffect(() => {
    let raf = 0
    const tick = () => {
      const cursor = cursorRef.current
      const container = containerRef.current
      const hand = visionEngine.frame.hand
      const tip = hand?.landmarks[GESTURE_CONFIG.indexTipIndex]
      if (cursor && container) {
        if (tip) {
          const { width, height } = container.getBoundingClientRect()
          cursor.style.opacity = '1'
          // Mirrored to match the video; video uses object-cover so this is approximate at the edges.
          cursor.style.transform = `translate(${(1 - tip.x) * width}px, ${tip.y * height}px) translate(-50%, -50%)`
          if (labelRef.current) labelRef.current.textContent = hand?.gesture?.replace('_', ' ') ?? ''
        } else {
          cursor.style.opacity = '0'
        }
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [containerRef])

  useEffect(() => {
    if (!feedback.action) return
    const timeout = window.setTimeout(() => setDismissedAt(feedback.at), FEEDBACK_VISIBLE_MS)
    return () => window.clearTimeout(timeout)
  }, [feedback])

  const flash = feedback.action && feedback.at !== dismissedAt ? feedback : null
  const ui = flash?.action ? ACTION_UI[flash.action] : null

  return (
    <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
      <div
        ref={cursorRef}
        className="absolute top-0 left-0 flex flex-col items-center gap-1 opacity-0 transition-opacity"
      >
        <div className="flex size-12 items-center justify-center rounded-full border-2 border-white bg-white/20 shadow-lg backdrop-blur-sm">
          <Hand className="size-6 text-white" />
        </div>
        <span ref={labelRef} className="rounded bg-black/50 px-1.5 text-xs text-white" />
      </div>

      {ui && (
        <div className="absolute inset-x-0 top-1/3 flex justify-center">
          <Badge
            key={flash?.at}
            className={cn('animate-in fade-in zoom-in-90 gap-2 px-4 py-2 text-base shadow-xl duration-200')}
          >
            <ui.icon className="size-5" /> {ui.label}
          </Badge>
        </div>
      )}
    </div>
  )
}
