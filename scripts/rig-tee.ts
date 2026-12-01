/**
 * Auto-rigs a static short-sleeve top (.glb) for the AR Studio's skinned garment pipeline.
 *
 *   pnpm models:rig-tee <input.glb> <output.glb> [--materials=0,2]
 *
 * Steps:
 *  1. Merges the listed material slots (default: all) into one single-colour mesh,
 *     so any printed artwork disappears into a plain recolourable garment.
 *  2. Orients the garment: Y up, the side with the deeper neckline scoop = front (+Z).
 *  3. Finds the torso width, both sleeves and their principal direction.
 *  4. Places the origin at the neck base: centred, at torso mid-depth, 0.14 of the
 *     shoulder-pivot span above the pivots (matches ANCHORS.shoulders.point).
 *  5. Adds Root / UpperArmLeft / UpperArmRight bones (arm bones carry
 *     extras.restDirection) and skins the sleeves to them.
 *
 * Prints the `scaleMultiplier` to store in `products.ar_config` so the sleeve
 * pivots land on the user's shoulder joints.
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import path from 'node:path'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js'
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// Must match src/core/ai/trackingConfig.ts (ANCHORS.shoulders).
const NECK_LIFT_RATIO = 0.14
const DEFAULT_FIT_WIDTH = 1.56

class NodeFileReader {
  result: ArrayBuffer | string | null = null
  onload: (() => void) | null = null
  onloadend: (() => void) | null = null
  readAsArrayBuffer(blob: Blob) {
    void blob.arrayBuffer().then((b) => {
      this.result = b
      this.onload?.()
      this.onloadend?.()
    })
  }
}
Object.assign(globalThis, { FileReader: NodeFileReader })

const [input, output, ...flags] = process.argv.slice(2)
if (!input || !output) {
  console.error('Usage: pnpm models:rig-tee <input.glb> <output.glb> [--materials=0,2]')
  process.exit(1)
}
const materialFlag = flags.find((f) => f.startsWith('--materials='))
const wantedMaterials = materialFlag ? materialFlag.split('=')[1]!.split(',').map(Number) : null

const bytes = await readFile(input)
const gltf = await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '')
gltf.scene.updateMatrixWorld(true)

// 1. Collect triangles per material slot -----------------------------------
const slots = new Map<number, THREE.BufferGeometry[]>()
const materialIndex = new Map<THREE.Material, number>()
gltf.scene.traverse((node) => {
  if (!(node instanceof THREE.Mesh)) return
  const materials: THREE.Material[] = Array.isArray(node.material) ? node.material : [node.material]
  for (const m of materials) if (!materialIndex.has(m)) materialIndex.set(m, materialIndex.size)
  const base = node.geometry.index ? node.geometry.toNonIndexed() : node.geometry.clone()
  base.applyMatrix4(node.matrixWorld)
  const groups = base.groups.length > 0 ? base.groups : [{ start: 0, count: base.getAttribute('position').count, materialIndex: 0 }]
  for (const group of groups) {
    const slot = materialIndex.get(materials[group.materialIndex ?? 0]!)!
    const position = base.getAttribute('position')
    const part = new THREE.BufferGeometry()
    part.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        Array.from({ length: group.count * 3 }, (_, i) => position.array[group.start * 3 + i]!),
        3,
      ),
    )
    slots.set(slot, [...(slots.get(slot) ?? []), part])
  }
})
const triangles = (g: THREE.BufferGeometry[]) => g.reduce((n, p) => n + p.getAttribute('position').count / 3, 0)
const slotSummary = [...slots.entries()].map(([slot, parts]) => `${slot}:${triangles(parts)}`).join(' ')
// Default: every slot. Pieces of a print are usually stitched into the surface; dropping them leaves holes.
const keep = wantedMaterials ?? [...slots.keys()]
console.log(`material slots (slot:triangles) ${slotSummary} → keeping ${keep.join(',')}`)
const merged = mergeGeometries(keep.flatMap((s) => slots.get(s) ?? []))
if (!merged) throw new Error('Nothing to merge')

// 2. Normalise + orient -------------------------------------------------------
merged.computeBoundingBox()
let box = merged.boundingBox!
const size = box.getSize(new THREE.Vector3())
const center = box.getCenter(new THREE.Vector3())
merged.translate(-center.x, -center.y, -center.z)
merged.scale(1 / size.x, 1 / size.x, 1 / size.x)
const pos = merged.getAttribute('position') as THREE.BufferAttribute
const v = new THREE.Vector3()
const each = (fn: (p: THREE.Vector3, i: number) => void) => {
  for (let i = 0; i < pos.count; i++) fn(v.fromBufferAttribute(pos, i), i)
}

merged.computeBoundingBox()
box = merged.boundingBox!
// Neckline: lowest point of the top band near the centre line, per side.
const top = box.max.y
const scoop = { front: Infinity, back: Infinity }
each((p) => {
  if (Math.abs(p.x) > 0.08 || p.y < top - 0.25) return
  if (p.z > 0) scoop.front = Math.min(scoop.front, p.y)
  else scoop.back = Math.min(scoop.back, p.y)
})
// The front neckline dips lower; if that is on -Z, turn the garment around.
if (scoop.back < scoop.front) {
  merged.rotateY(Math.PI)
  console.log('front detected on -Z → rotated 180°')
}

// 3. Torso width & sleeves ---------------------------------------------------
merged.computeBoundingBox()
box = merged.boundingBox!
const height = box.max.y - box.min.y
const torsoBandY = box.max.y - height * 0.55 // below the armpits
// Slice every triangle with the plane y = torsoBandY (works on sparse low-poly meshes).
let torsoHalf = 0
{
  const a = new THREE.Vector3()
  const b = new THREE.Vector3()
  for (let i = 0; i < pos.count; i += 3) {
    for (const [i0, i1] of [[i, i + 1], [i + 1, i + 2], [i + 2, i]] as const) {
      a.fromBufferAttribute(pos, i0)
      b.fromBufferAttribute(pos, i1)
      if ((a.y - torsoBandY) * (b.y - torsoBandY) > 0 || a.y === b.y) continue
      const x = a.x + ((torsoBandY - a.y) / (b.y - a.y)) * (b.x - a.x)
      torsoHalf = Math.max(torsoHalf, Math.abs(x))
    }
  }
}
interface Sleeve {
  side: 1 | -1
  pivot: THREE.Vector3
  dir: THREE.Vector3
  length: number
}
const sleeves: Sleeve[] = []
for (const side of [-1, 1] as const) {
  // Sleeve axis = sleeve-root ring centre → cuff ring centre. (PCA is unreliable here: a short
  // sleeve is mostly its cuff ring, whose principal axis runs across the sleeve.)
  const reach = side < 0 ? -box.min.x : box.max.x
  const span = reach - torsoHalf
  const ringCentre = (from: number, to: number) => {
    const c = new THREE.Vector3()
    let n = 0
    each((p) => {
      const d = side * p.x - torsoHalf
      if (p.y > torsoBandY && d >= from * span && d <= to * span) {
        c.add(p)
        n += 1
      }
    })
    return n > 0 ? c.divideScalar(n) : null
  }
  const rootCentre = ringCentre(0.05, 0.3)
  const cuffCentre = ringCentre(0.8, 1.0)
  const points: THREE.Vector3[] = []
  each((p) => {
    if (side * p.x > torsoHalf * 1.05 && p.y > torsoBandY) points.push(p.clone())
  })
  if (!rootCentre || !cuffCentre || points.length < 10) throw new Error(`Could not find the ${side < 0 ? "left" : "right"} sleeve`)
  const dir = cuffCentre.clone().sub(rootCentre).setZ(0).normalize()
  const centroid = rootCentre
  // Pivot: walk back along the axis to the torso edge.
  const back = (centroid.x - side * torsoHalf * 0.9) / dir.x
  const pivot = centroid.clone().addScaledVector(dir, -back)
  pivot.z = 0
  let length = 0
  for (const p of points) length = Math.max(length, p.clone().sub(pivot).dot(dir))
  sleeves.push({ side, pivot, dir, length })
}
const [leftSleeve, rightSleeve] = sleeves as [Sleeve, Sleeve]

// 4. Origin at the neck base ----------------------------------------------------
const pivotSpan = rightSleeve.pivot.x - leftSleeve.pivot.x
const pivotY = (leftSleeve.pivot.y + rightSleeve.pivot.y) / 2
const origin = new THREE.Vector3(0, pivotY + NECK_LIFT_RATIO * pivotSpan, 0)
merged.translate(-origin.x, -origin.y, -origin.z)
for (const s of sleeves) s.pivot.sub(origin)

// 5. Bones + skin weights -------------------------------------------------------
// Measurements above were taken before the origin moved to the neck base.
const armpitY = torsoBandY - origin.y
const root = new THREE.Bone()
root.name = 'Root'
const bones = sleeves.map((s) => {
  const bone = new THREE.Bone()
  bone.name = s.side < 0 ? 'UpperArmLeft' : 'UpperArmRight'
  bone.position.copy(s.pivot)
  bone.userData = { restDirection: s.dir.toArray() }
  root.add(bone)
  return bone
})
const skinIndex = new Uint16Array(pos.count * 4)
const skinWeight = new Float32Array(pos.count * 4)
each((p, i) => {
  const s = p.x < 0 ? leftSleeve : rightSleeve
  const t = p.clone().sub(s.pivot).dot(s.dir) / s.length
  const nearArm = THREE.MathUtils.smoothstep(Math.abs(p.x), torsoHalf * 0.75, torsoHalf * 1.0)
  // Only the armhole/sleeve region follows the arm — never the body below the armpits.
  const aboveArmpit = THREE.MathUtils.smoothstep(p.y, armpitY, armpitY + height * 0.12)
  // Anything outside the torso silhouette above the hem is sleeve: it follows the arm fully.
  const isSleeve = Math.abs(p.x) > torsoHalf * 1.02 && p.y > armpitY - height * 0.05
  const gate = isSleeve ? 1 : nearArm * aboveArmpit
  const w = THREE.MathUtils.clamp(gate * THREE.MathUtils.smoothstep(t, -0.15, 0.35), 0, 1)
  skinIndex.set([0, s.side < 0 ? 1 : 2, 0, 0], i * 4)
  skinWeight.set([1 - w, w, 0, 0], i * 4)
})
merged.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndex, 4))
merged.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeight, 4))
// Weld duplicate corners so normals average across faces (smooth fabric instead of facets).
const welded = mergeVertices(merged, 1e-4)
welded.computeVertexNormals()

const mesh = new THREE.SkinnedMesh(
  welded,
  new THREE.MeshStandardMaterial({ color: '#f5f5f5', roughness: 0.9, metalness: 0, side: THREE.DoubleSide }),
)
mesh.name = 'Fabric'
mesh.add(root)
mesh.bind(new THREE.Skeleton([root, ...bones]))
const scene = new THREE.Scene()
scene.add(mesh)

const glb = await new GLTFExporter().parseAsync(scene, { binary: true })
if (!(glb instanceof ArrayBuffer)) throw new Error('Expected GLB output')
await mkdir(path.dirname(output), { recursive: true })
await writeFile(output, Buffer.from(glb))

const bboxWidth = 1 // normalised above
const scaleMultiplier = bboxWidth / pivotSpan / DEFAULT_FIT_WIDTH
console.log(`✔ ${output} (${(glb.byteLength / 1024).toFixed(1)} KB, ${pos.count / 3} tris)`)
console.log(`  sleeves: rest dirs ${sleeves.map((s) => s.dir.toArray().map((n) => n.toFixed(2)).join(',')).join(' | ')}`)
console.log(`  pivot span ${pivotSpan.toFixed(3)} of width → ar_config.scaleMultiplier ≈ ${scaleMultiplier.toFixed(2)}`)
