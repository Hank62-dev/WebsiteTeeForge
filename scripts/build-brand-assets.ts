/**
 * Builds every logo / icon size from assets-src/brand/logo-source.png.
 *
 *   pnpm brand:build
 *
 * - Crops the circular mark (dropping the generator watermark in the corner).
 * - Keys out the cream background into real transparency (colour un-mixed so
 *   anti-aliased edges stay clean on any background).
 * - Thickens strokes before downscaling for small icons, so the fine line-art
 *   stays visible at 16–48 px.
 */
import { mkdir } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'

const ROOT = path.resolve(import.meta.dirname, '..')
const SOURCE = path.join(ROOT, 'assets-src/brand/logo-source.png')
const OUT = path.join(ROOT, 'public/brand')

/** Square crop around the mark, in source pixels (source is 2048²). */
const CROP = { left: 274, top: 276, width: 1500, height: 1500 }
/** Tighter crop on the collar for tiny favicons, where the full ring of lines turns to mush. */
const COLLAR_CROP = { left: 640, top: 470, width: 780, height: 780 }
/** Solid background for icons that must not be transparent (iOS, PWA). */
export const BRAND_BACKGROUND = { r: 241, g: 238, b: 231 }

type Rgba = { data: Buffer; width: number; height: number }

async function keyedMaster(crop = CROP): Promise<Rgba> {
  const { data, info } = await sharp(SOURCE).extract(crop).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  // Sample the background from the crop corners.
  const corner = (x: number, y: number) => {
    const i = (y * info.width + x) * 4
    return [data[i]!, data[i + 1]!, data[i + 2]!]
  }
  const samples = [corner(4, 4), corner(info.width - 5, 4), corner(4, info.height - 5), corner(info.width - 5, info.height - 5)]
  const bg = [0, 1, 2].map((c) => samples.reduce((s, p) => s + p[c]!, 0) / samples.length) as [number, number, number]

  for (let i = 0; i < data.length; i += 4) {
    const px = [data[i]!, data[i + 1]!, data[i + 2]!]
    const distance = Math.max(...px.map((v, c) => Math.abs(v - bg[c]!)))
    const alpha = Math.min(1, Math.max(0, (distance - 10) / 70))
    if (alpha <= 0) {
      data[i + 3] = 0
      continue
    }
    // Un-mix the background: observed = a·ink + (1−a)·bg  →  ink = (observed − (1−a)·bg) / a
    for (let c = 0; c < 3; c++) {
      data[i + c] = Math.round(Math.min(255, Math.max(0, (px[c]! - (1 - alpha) * bg[c]!) / alpha)))
    }
    data[i + 3] = Math.round(alpha * 255)
  }
  return { data, width: info.width, height: info.height }
}

/** Max-filter on alpha (keeping the strongest neighbour's colour) to thicken strokes. */
function thicken(img: Rgba, radius: number): Rgba {
  const { data, width, height } = img
  const out = Buffer.alloc(data.length)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let best = -1
      for (let dy = -radius; dy <= radius; dy++) {
        const yy = y + dy
        if (yy < 0 || yy >= height) continue
        for (let dx = -radius; dx <= radius; dx++) {
          const xx = x + dx
          if (xx < 0 || xx >= width || dx * dx + dy * dy > radius * radius) continue
          const j = (yy * width + xx) * 4
          if (best < 0 || data[j + 3]! > data[best + 3]!) best = j
        }
      }
      const o = (y * width + x) * 4
      data.copy(out, o, best, best + 4)
    }
  }
  return { data: out, width, height }
}

const toSharp = (img: Rgba) => sharp(img.data, { raw: { width: img.width, height: img.height, channels: 4 } })

async function render(master: Rgba, size: number, opts: { background?: boolean; padding?: number; sourceSize?: number } = {}) {
  const padding = opts.padding ?? 0
  const inner = Math.round(size * (1 - padding * 2))
  // Work at 4× then thicken in proportion to how much detail is lost.
  const work = inner * 4
  const { data, info } = await toSharp(master).resize(work, work).raw().toBuffer({ resolveWithObject: true })
  let img: Rgba = { data, width: info.width, height: info.height }
  const strokeAtTarget = (opts.sourceSize ?? 1500) / 14 // source stroke ≈ 14 px
  const targetStroke = inner / strokeAtTarget
  if (targetStroke < 1.4) img = thicken(img, Math.round(((1.4 - targetStroke) * 4) / 2) + 1)
  let pipeline = toSharp(img).resize(inner, inner, { kernel: 'lanczos3' })
  if (padding > 0 || opts.background) {
    const offset = Math.round((size - inner) / 2)
    pipeline = sharp({
      create: {
        width: size,
        height: size,
        channels: 4,
        background: opts.background ? { ...BRAND_BACKGROUND, alpha: 1 } : { r: 0, g: 0, b: 0, alpha: 0 },
      },
    }).composite([{ input: await pipeline.png().toBuffer(), left: offset, top: offset }])
  }
  return pipeline.png({ compressionLevel: 9 })
}

const master = await keyedMaster()
const collar = await keyedMaster(COLLAR_CROP)
await mkdir(OUT, { recursive: true })
const outputs: Array<[string, number, { background?: boolean; padding?: number }]> = [
  ['logo-512.png', 512, {}],
  ['logo-128.png', 128, {}],
  ['logo-64.png', 64, {}],
  ['apple-touch-icon.png', 180, { background: true, padding: 0.08 }],
  ['icon-192.png', 192, { background: true, padding: 0.1 }],
  ['icon-512.png', 512, { background: true, padding: 0.1 }],
]
for (const [file, size] of [['favicon-16.png', 16], ['favicon-32.png', 32], ['favicon-48.png', 48]] as const) {
  // Cream tile: keeps the dark line-art readable on dark browser tabs too.
  await (await render(collar, size, { sourceSize: COLLAR_CROP.width, background: true, padding: 0.04 })).toFile(path.join(OUT, file))
  console.log(`✔ public/brand/${file} (collar)`)
}
for (const [file, size, opts] of outputs) {
  await (await render(master, size, opts)).toFile(path.join(OUT, file))
  console.log(`✔ public/brand/${file}`)
}
