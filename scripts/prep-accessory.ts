/**
 * Normalises a downloaded glasses / hat model (.glb) to the AR Studio conventions
 * (Y up, front = +Z, origin at the anchor point, unit width) and splits it into
 * one named mesh per material so `ar_config.colorTargetMeshes` can target parts.
 *
 *   pnpm models:prep <input.glb> <output.glb> --type=glasses|hat
 *        --names=Frame,Lens          name for each material slot, in order
 *        [--lens=Lens:#1a1a1a:0.85]  make a part a tinted, see-through lens (colour:opacity)
 *
 * Origin: glasses → centre of the lenses, in the lens plane (ANCHORS.nose_bridge);
 *         hats    → centre of the crown's bottom rim (ANCHORS.forehead / head_top).
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import * as THREE from 'three'
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/** Must match ANCHORS.nose_bridge.fitWidth (cm) in src/core/ai/trackingConfig.ts. */
const GLASSES_FIT_WIDTH_CM = 16
/** Typical frame-front width (cm) the lenses should span on an adult face. */
const GLASSES_FRONT_WIDTH_CM = 14.5

class NodeFileReader {
  result: ArrayBuffer | null = null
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

const args = process.argv.slice(2)
const [input, output] = args
const flag = (name: string) => args.find((a) => a.startsWith(`--${name}=`))?.split('=').slice(1).join('=')
const type = flag('type')
if (!input || !output || (type !== 'glasses' && type !== 'hat')) {
  console.error('Usage: pnpm models:prep <in.glb> <out.glb> --type=glasses|hat --names=A,B [--lens=Lens:#hex:opacity]')
  process.exit(1)
}
const names = (flag('names') ?? '').split(',').filter(Boolean)
const lensSpec = flag('lens')?.split(':')

const bytes = await readFile(input)
const gltf = await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '')
gltf.scene.updateMatrixWorld(true)

// Collect world-space geometry per material slot ------------------------------
const slots: { material: THREE.Material; parts: THREE.BufferGeometry[] }[] = []
const slotOf = new Map<THREE.Material, number>()
gltf.scene.traverse((node) => {
  if (!(node instanceof THREE.Mesh)) return
  const materials: THREE.Material[] = Array.isArray(node.material) ? node.material : [node.material]
  const geometry = (node.geometry.index ? node.geometry.toNonIndexed() : node.geometry.clone()).applyMatrix4(node.matrixWorld)
  const groups = geometry.groups.length > 0 ? geometry.groups : [{ start: 0, count: geometry.getAttribute('position').count, materialIndex: 0 }]
  for (const group of groups) {
    const material = materials[group.materialIndex ?? 0]!
    if (!slotOf.has(material)) {
      slotOf.set(material, slots.length)
      slots.push({ material, parts: [] })
    }
    const src = geometry.getAttribute('position')
    const part = new THREE.BufferGeometry()
    part.setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: group.count * 3 }, (_, i) => src.array[group.start * 3 + i]!), 3))
    slots[slotOf.get(material)!]!.parts.push(part)
  }
})
const geometries = slots.map((s) => mergeGeometries(s.parts)!)
const all = mergeGeometries(geometries)!
const points: THREE.Vector3[] = []
{
  const p = all.getAttribute('position')
  for (let i = 0; i < p.count; i++) points.push(new THREE.Vector3().fromBufferAttribute(p, i))
}
const transform = new THREE.Matrix4()
const box = new THREE.Box3().setFromPoints(points)
const size = box.getSize(new THREE.Vector3())

// Orientation: rotate about Y so the front faces +Z ----------------------------
let yaw = 0
if (type === 'glasses') {
  // The frame front is far denser than the temple tips.
  const slab = size.z * 0.15
  const nearMax = points.filter((p) => p.z > box.max.z - slab).length
  const nearMin = points.filter((p) => p.z < box.min.z + slab).length
  if (nearMin > nearMax) yaw = Math.PI
} else {
  // The brim is the low part sticking out furthest from the crown's centre.
  const height = size.y
  const crown = points.filter((p) => p.y > box.min.y + height * 0.35)
  const cc = crown.reduce((a, p) => a.add(p), new THREE.Vector3()).divideScalar(crown.length)
  const low = points.filter((p) => p.y < box.min.y + height * 0.25)
  const far = low
    .map((p) => ({ p, d: Math.hypot(p.x - cc.x, p.z - cc.z) }))
    .sort((a, b) => b.d - a.d)
    .slice(0, Math.max(5, Math.floor(low.length * 0.1)))
  const bc = far.reduce((a, { p }) => a.add(p), new THREE.Vector3()).divideScalar(far.length)
  yaw = Math.atan2(bc.x - cc.x, bc.z - cc.z) // angle of the brim from +Z
  yaw = -yaw
}
transform.makeRotationY(yaw)
points.forEach((p) => p.applyMatrix4(transform))
console.log(`rotated ${THREE.MathUtils.radToDeg(yaw).toFixed(0)}° about Y`)

// Origin + scale -----------------------------------------------------------------
const box2 = new THREE.Box3().setFromPoints(points)
const size2 = box2.getSize(new THREE.Vector3())
const origin = new THREE.Vector3()
let suggestedScale = 1
if (type === 'glasses') {
  const front = points.filter((p) => p.z > box2.max.z - size2.z * 0.12)
  const fb = new THREE.Box3().setFromPoints(front)
  origin.set((fb.min.x + fb.max.x) / 2, (fb.min.y + fb.max.y) / 2, (fb.min.z + fb.max.z) / 2)
  const ratio = (fb.max.x - fb.min.x) / size2.x
  suggestedScale = GLASSES_FRONT_WIDTH_CM / (GLASSES_FIT_WIDTH_CM * ratio)
} else {
  const crown = points.filter((p) => p.y > box2.min.y + size2.y * 0.35)
  const cc = crown.reduce((a, p) => a.add(p), new THREE.Vector3()).divideScalar(crown.length)
  // Rim height from the back half only: the brim usually curves lower than the rim.
  const rimY = Math.min(...points.filter((p) => p.z < cc.z).map((p) => p.y))
  origin.set(cc.x, rimY, cc.z)
}
transform.premultiply(new THREE.Matrix4().makeTranslation(-origin.x, -origin.y, -origin.z))
transform.premultiply(new THREE.Matrix4().makeScale(1 / size2.x, 1 / size2.x, 1 / size2.x))

// Output: one named mesh per material ----------------------------------------------
const scene = new THREE.Scene()
geometries.forEach((geometry, i) => {
  geometry.applyMatrix4(transform)
  const welded = mergeVertices(geometry, 1e-5)
  welded.computeVertexNormals()
  const source = slots[i]!.material as THREE.MeshStandardMaterial
  const name = names[i] ?? `Part${i}`
  const material = new THREE.MeshStandardMaterial({
    color: source.color ?? new THREE.Color('#cccccc'),
    roughness: source.roughness ?? 0.6,
    metalness: source.metalness ?? 0,
    side: THREE.DoubleSide,
  })
  if (lensSpec && lensSpec[0] === name) {
    material.color = new THREE.Color(lensSpec[1] ?? '#222222')
    material.transparent = true
    material.opacity = Number(lensSpec[2] ?? 0.6)
    material.roughness = 0.05
    material.metalness = 0.2
    material.depthWrite = false
  }
  material.name = name
  const mesh = new THREE.Mesh(welded, material)
  mesh.name = name
  scene.add(mesh)
})

const glb = await new GLTFExporter().parseAsync(scene, { binary: true })
if (!(glb instanceof ArrayBuffer)) throw new Error('Expected GLB')
await mkdir(path.dirname(output), { recursive: true })
await writeFile(output, Buffer.from(glb))
console.log(`✔ ${output} (${(glb.byteLength / 1024).toFixed(1)} KB) parts: ${geometries.map((_, i) => names[i] ?? `Part${i}`).join(', ')}`)
if (type === 'glasses') console.log(`  frame front = ${(100 / suggestedScale / (GLASSES_FIT_WIDTH_CM / GLASSES_FRONT_WIDTH_CM)).toFixed(0)}% of width → ar_config.scaleMultiplier ≈ ${suggestedScale.toFixed(2)}`)
