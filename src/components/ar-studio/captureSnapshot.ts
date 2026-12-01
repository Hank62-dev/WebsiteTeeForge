import { BRAND } from '@/core/config/appConfig'
import { coverViewOffset } from '@/core/ai/mathUtils'
import type { MirrorHandles } from './VirtualMirror'

/**
 * Merges the mirrored <video> frame and the WebGL canvas (preserveDrawingBuffer)
 * on an offscreen 2D canvas and stamps a small brand badge. Returns a PNG data URL.
 */
export function captureSnapshot({ video, canvas }: MirrorHandles): string | null {
  if (!video || !canvas || video.videoWidth === 0) return null
  const width = canvas.width
  const height = canvas.height
  const out = document.createElement('canvas')
  out.width = width
  out.height = height
  const ctx = out.getContext('2d')
  if (!ctx) return null

  // Same object-cover crop the page applies, mirrored like the on-screen video.
  const crop = coverViewOffset(video.videoWidth, video.videoHeight, width, height)
  ctx.save()
  ctx.translate(width, 0)
  ctx.scale(-1, 1)
  ctx.drawImage(video, -crop.x, -crop.y, crop.fullWidth, crop.fullHeight)
  ctx.restore()
  ctx.drawImage(canvas, 0, 0, width, height)

  const scale = width / 1000
  const pad = 20 * scale
  ctx.font = `600 ${Math.round(18 * scale)}px Inter, system-ui, sans-serif`
  const text = BRAND.snapshotBadge
  const textWidth = ctx.measureText(text).width
  const badgeH = 36 * scale
  const badgeW = textWidth + pad * 1.6
  const x = width - badgeW - pad
  const y = height - badgeH - pad
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)'
  ctx.beginPath()
  ctx.roundRect(x, y, badgeW, badgeH, badgeH / 2)
  ctx.fill()
  ctx.fillStyle = '#ffffff'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, x + pad * 0.8, y + badgeH / 2)

  return out.toDataURL('image/png')
}
