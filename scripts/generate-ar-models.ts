/**
 * Generates lightweight placeholder AR models (.glb) for the seed catalog.
 *
 * Conventions every generated model follows (and every uploaded model should follow):
 *   - Y up, front of the item faces +Z (towards the camera / viewer).
 *   - Origin = the anchor point the item hangs from:
 *       tops    -> centre of the shoulder line (base of the neck)
 *       glasses -> centre of the nose bridge
 *       hats    -> centre of the crown's inner rim (where it sits on the head)
 *   - Mesh names are used by `ar_config.colorTargetMeshes` for live recolouring.
 *
 * Usage: pnpm models:generate   (writes into supabase/storage/ar-models/)
 */
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import * as THREE from 'three'
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// GLTFExporter relies on the browser FileReader API when emitting binary output.
class NodeFileReader {
  result: ArrayBuffer | string | null = null
  onload: ((this: NodeFileReader) => void) | null = null
  onloadend: ((this: NodeFileReader) => void) | null = null
  readAsArrayBuffer(blob: Blob): void {
    void blob.arrayBuffer().then((buffer) => {
      this.result = buffer
      this.onload?.call(this)
      this.onloadend?.call(this)
    })
  }
  readAsDataURL(blob: Blob): void {
    void blob.arrayBuffer().then((buffer) => {
      this.result = `data:${blob.type};base64,${Buffer.from(buffer).toString('base64')}`
      this.onload?.call(this)
      this.onloadend?.call(this)
    })
  }
}
Object.assign(globalThis, { FileReader: NodeFileReader })

const OUTPUT_DIR = path.resolve(import.meta.dirname, '../supabase/storage/ar-models')

const fabric = (color: string, roughness = 0.9) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness: 0, side: THREE.DoubleSide })

function named<T extends THREE.Object3D>(object: T, name: string): T {
  object.name = name
  return object
}

// ---------------------------------------------------------------------------
// Tops
// ---------------------------------------------------------------------------
interface TeeShape {
  /** Half-width at the shoulder seams (model units; the origin is the neck base). */
  shoulderHalf: number
  /** Half-width of the body below the armpits. */
  bodyHalf: number
  /** Front-to-back depth as a fraction of the width (elliptical torso). */
  depthRatio: number
  length: number
  neckRadius: number
  sleeveLength: number
  sleeveRadius: number
  /** Sleeve angle below horizontal, degrees (relaxed arms ≈ 60–70°). */
  sleeveAngleDeg: number
}

/**
 * A skinned tee: an elliptical lathed torso shell (open neck, sloped shoulders)
 * merged with tube sleeves into one SkinnedMesh driven by three bones:
 *
 *   Root           at the neck base (model origin) — torso, collar
 *   UpperArmLeft   at the -X shoulder pivot — left sleeve (viewer's left in the mirror)
 *   UpperArmRight  at the +X shoulder pivot — right sleeve
 *
 * Arm bones carry `extras.restDirection` (unit vector, model space): the
 * direction the sleeve points in the bind pose. At runtime the bone is rotated
 * so that direction follows the user's shoulder→elbow vector.
 */
function buildTee(shape: TeeShape): THREE.Group {
  const { shoulderHalf, bodyHalf, depthRatio, length, neckRadius, sleeveLength, sleeveRadius, sleeveAngleDeg } = shape
  const shoulderY = -0.14
  const profile = [
    new THREE.Vector2(neckRadius, 0.01),
    new THREE.Vector2(neckRadius + 0.08, -0.03),
    new THREE.Vector2(shoulderHalf * 0.82, -0.09),
    new THREE.Vector2(shoulderHalf, shoulderY),
    new THREE.Vector2(shoulderHalf * 0.99, -0.3),
    new THREE.Vector2(bodyHalf, -0.55),
    new THREE.Vector2(bodyHalf * 0.97, -0.9),
    new THREE.Vector2(bodyHalf, -length),
  ]
  const torso = new THREE.LatheGeometry(new THREE.SplineCurve(profile).getPoints(48), 64)
  torso.scale(1, 1, depthRatio)

  // Bones -------------------------------------------------------------------
  const ROOT = 0
  const root = new THREE.Bone()
  root.name = 'Root'
  const angle = THREE.MathUtils.degToRad(90 - sleeveAngleDeg)
  const arms: Array<{ side: number; bone: THREE.Bone; index: number; pivot: THREE.Vector3; dir: THREE.Vector3 }> = []
  for (const side of [-1, 1]) {
    const pivot = new THREE.Vector3(side * (shoulderHalf - sleeveRadius * 0.55), shoulderY - sleeveRadius * 0.45, 0)
    const dir = new THREE.Vector3(side * Math.sin(angle), -Math.cos(angle), 0).normalize()
    const bone = new THREE.Bone()
    bone.name = side < 0 ? 'UpperArmLeft' : 'UpperArmRight'
    bone.position.copy(pivot)
    bone.userData = { restDirection: dir.toArray() }
    root.add(bone)
    arms.push({ side, bone, index: arms.length + 1, pivot, dir })
  }

  // Skin weights --------------------------------------------------------------
  const smooth = (a: number, b: number, x: number) => THREE.MathUtils.smoothstep(x, a, b)
  const applySkin = (geometry: THREE.BufferGeometry, weightFor: (v: THREE.Vector3) => [number, number]) => {
    const position = geometry.getAttribute('position')
    const indices = new Uint16Array(position.count * 4)
    const weights = new Float32Array(position.count * 4)
    const v = new THREE.Vector3()
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i)
      const [boneIndex, armWeight] = weightFor(v)
      indices.set([ROOT, boneIndex, 0, 0], i * 4)
      weights.set([1 - armWeight, armWeight, 0, 0], i * 4)
    }
    geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(indices, 4))
    geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4))
  }

  // Torso: mostly rigid; the armhole region follows the arm a little so the seam doesn't tear.
  applySkin(torso, (v) => {
    const arm = v.x < 0 ? arms[0]! : arms[1]!
    const w = 0.35 * smooth(shoulderHalf * 0.8, shoulderHalf, Math.abs(v.x)) * smooth(-0.45, -0.25, v.y)
    return [arm.index, w]
  })

  const parts: THREE.BufferGeometry[] = [torso]
  for (const arm of arms) {
    const sleeve = new THREE.CylinderGeometry(sleeveRadius * 0.9, sleeveRadius, sleeveLength, 32, 8, true)
    sleeve.scale(1, 1, 0.85)
    // Tube axis is +Y: hang it from the pivot along the rest direction.
    sleeve.rotateZ(arm.side * angle)
    sleeve.translate(
      arm.pivot.x + (arm.dir.x * sleeveLength) / 2,
      arm.pivot.y + (arm.dir.y * sleeveLength) / 2,
      0,
    )
    const toVertex = new THREE.Vector3()
    applySkin(sleeve, (v) => {
      const t = toVertex.subVectors(v, arm.pivot).dot(arm.dir)
      return [arm.index, 0.35 + 0.65 * smooth(0, sleeveLength * 0.35, t)]
    })
    parts.push(sleeve)
  }

  const geometry = mergeGeometries(parts)
  if (!geometry) throw new Error('Failed to merge tee geometry')
  geometry.computeVertexNormals()

  const mesh = new THREE.SkinnedMesh(geometry, fabric('#f5f5f5'))
  mesh.name = 'Fabric'
  mesh.add(root)
  mesh.bind(new THREE.Skeleton([root, ...arms.map((a) => a.bone)]))

  const group = new THREE.Group()
  group.add(mesh)

  const collarGeometry = new THREE.TorusGeometry(neckRadius, 0.022, 10, 48)
  collarGeometry.rotateX(Math.PI / 2)
  collarGeometry.scale(1, 1, depthRatio * 1.25)
  const collar = new THREE.Mesh(collarGeometry, fabric('#e5e5e5'))
  collar.position.y = 0.01
  group.add(named(collar, 'Collar'))
  return group
}

// ---------------------------------------------------------------------------
// Glasses
// ---------------------------------------------------------------------------
function buildGlasses(opts: { rimShape: 'round' | 'square'; lensTint: string; frame: string }): THREE.Group {
  const group = new THREE.Group()
  const frameMat = new THREE.MeshStandardMaterial({ color: opts.frame, roughness: 0.3, metalness: 0.6 })
  const lensMat = new THREE.MeshPhysicalMaterial({
    color: opts.lensTint,
    roughness: 0.05,
    metalness: 0,
    transmission: 0.2,
    transparent: true,
    opacity: 0.55,
  })
  const lensHalfGap = 0.105
  const radius = 0.085

  for (const side of [-1, 1]) {
    const x = side * (lensHalfGap + radius * 0.55)
    let rimGeometry: THREE.BufferGeometry
    let lensGeometry: THREE.BufferGeometry
    if (opts.rimShape === 'round') {
      rimGeometry = new THREE.TorusGeometry(radius, 0.009, 12, 48)
      lensGeometry = new THREE.CircleGeometry(radius, 48)
    } else {
      const outline = new THREE.Shape()
      const w = radius * 1.15
      const h = radius * 0.85
      outline.moveTo(-w, h)
      outline.lineTo(w, h)
      outline.quadraticCurveTo(w, -h, 0, -h)
      outline.quadraticCurveTo(-w, -h, -w, h)
      const points = outline.getSpacedPoints(64).map((p) => new THREE.Vector3(p.x, p.y, 0))
      rimGeometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, true), 96, 0.011, 8, true)
      lensGeometry = new THREE.ShapeGeometry(outline, 24)
    }
    const rim = new THREE.Mesh(rimGeometry, frameMat)
    rim.position.set(x, 0, 0)
    group.add(named(rim, side < 0 ? 'FrameRimLeft' : 'FrameRimRight'))

    const lens = new THREE.Mesh(lensGeometry, lensMat)
    lens.position.set(x, 0, -0.002)
    group.add(named(lens, side < 0 ? 'LensLeft' : 'LensRight'))

    // Temple arm: from the outer edge of the rim straight back towards the ears.
    const armLength = 0.42
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.022, armLength), frameMat)
    const outerX = side * (lensHalfGap + radius * 1.6)
    arm.position.set(outerX, 0.03, -armLength / 2)
    group.add(named(arm, side < 0 ? 'FrameTempleLeft' : 'FrameTempleRight'))

    const hinge = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.03), frameMat)
    hinge.position.set(outerX - side * 0.012, 0.03, 0)
    group.add(named(hinge, side < 0 ? 'FrameHingeLeft' : 'FrameHingeRight'))
  }

  const bridge = new THREE.Mesh(new THREE.TorusGeometry(lensHalfGap * 0.55, 0.008, 8, 24, Math.PI), frameMat)
  bridge.position.set(0, 0.02, 0)
  group.add(named(bridge, 'FrameBridge'))
  return group
}

// ---------------------------------------------------------------------------
// Hats
// ---------------------------------------------------------------------------
function buildCap(opts: { crown: string; brim: string; mesh?: boolean }): THREE.Group {
  const group = new THREE.Group()
  const crownRadius = 0.5
  const crown = new THREE.Mesh(
    new THREE.SphereGeometry(crownRadius, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2),
    fabric(opts.crown, 0.85),
  )
  crown.scale.set(1, 0.78, 1.08)
  group.add(named(crown, 'Crown'))

  if (opts.mesh) {
    const back = new THREE.Mesh(
      // three.js sphere: phi = 3π/2 faces -Z (the back of the head).
      new THREE.SphereGeometry(crownRadius * 1.005, 48, 24, Math.PI * 1.1, Math.PI * 0.8, Math.PI * 0.12, Math.PI * 0.38),
      new THREE.MeshStandardMaterial({ color: '#f0f0f0', roughness: 1, wireframe: true }),
    )
    back.scale.copy(crown.scale)
    group.add(named(back, 'MeshBack'))
  }

  const brimShape = new THREE.Shape()
  brimShape.absarc(0, 0, crownRadius * 1.02, Math.PI * 0.05, Math.PI * 0.95, false)
  brimShape.quadraticCurveTo(0, crownRadius * 2.05, crownRadius * Math.cos(Math.PI * 0.05), crownRadius * Math.sin(Math.PI * 0.05))
  const brimGeometry = new THREE.ExtrudeGeometry(brimShape, { depth: 0.02, bevelEnabled: false, curveSegments: 32 })
  brimGeometry.rotateX(Math.PI / 2)
  const brim = new THREE.Mesh(brimGeometry, fabric(opts.brim, 0.8))
  brim.position.set(0, 0.02, 0.04)
  brim.rotation.x = -0.12
  group.add(named(brim, 'Brim'))

  const button = new THREE.Mesh(new THREE.SphereGeometry(0.035, 16, 8), fabric(opts.crown, 0.7))
  button.position.set(0, crownRadius * 0.78, 0)
  group.add(named(button, 'Button'))
  return group
}

function buildFedora(opts: { felt: string; band: string }): THREE.Group {
  const group = new THREE.Group()
  const profile = [
    new THREE.Vector2(0.0, 0.62),
    new THREE.Vector2(0.18, 0.6),
    new THREE.Vector2(0.38, 0.55),
    new THREE.Vector2(0.48, 0.42),
    new THREE.Vector2(0.5, 0.15),
    new THREE.Vector2(0.52, 0.0),
  ]
  const crown = new THREE.Mesh(new THREE.LatheGeometry(profile, 48), fabric(opts.felt, 0.95))
  crown.scale.set(1, 1, 1.12)
  group.add(named(crown, 'Crown'))

  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.02, 64), fabric(opts.felt, 0.95))
  brim.scale.set(1, 1, 1.08)
  brim.position.y = 0.01
  group.add(named(brim, 'Brim'))

  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.515, 0.525, 0.1, 48, 1, true), fabric(opts.band, 0.6))
  band.scale.set(1, 1, 1.12)
  band.position.y = 0.07
  group.add(named(band, 'Band'))
  return group
}

// ---------------------------------------------------------------------------
async function exportGlb(object: THREE.Object3D, relativePath: string): Promise<void> {
  const scene = new THREE.Scene()
  scene.add(object)
  const exporter = new GLTFExporter()
  const result = await exporter.parseAsync(scene, { binary: true })
  if (!(result instanceof ArrayBuffer)) throw new Error('Expected binary GLB output')
  const target = path.join(OUTPUT_DIR, relativePath)
  await mkdir(path.dirname(target), { recursive: true })
  await writeFile(target, Buffer.from(result))
  const size = new THREE.Box3().setFromObject(object).getSize(new THREE.Vector3())
  console.log(`✔ ${relativePath} (${(result.byteLength / 1024).toFixed(1)} KB, width ${size.x.toFixed(3)})`)
}

const MODELS: Array<[string, () => THREE.Object3D]> = [
  ['tops/classic-tee.glb', () => buildTee({ shoulderHalf: 0.5, bodyHalf: 0.45, depthRatio: 0.55, length: 1.35, neckRadius: 0.16, sleeveLength: 0.34, sleeveRadius: 0.15, sleeveAngleDeg: 65 })],
  ['tops/oversized-tee.glb', () => buildTee({ shoulderHalf: 0.56, bodyHalf: 0.54, depthRatio: 0.58, length: 1.45, neckRadius: 0.17, sleeveLength: 0.4, sleeveRadius: 0.18, sleeveAngleDeg: 68 })],
  ['glasses/round-optic.glb', () => buildGlasses({ rimShape: 'round', lensTint: '#dfe7ef', frame: '#c9a227' })],
  ['glasses/square-frame.glb', () => buildGlasses({ rimShape: 'square', lensTint: '#2b2b2b', frame: '#151515' })],
  ['hats/dad-cap.glb', () => buildCap({ crown: '#4b5563', brim: '#4b5563' })],
  ['hats/trucker-cap.glb', () => buildCap({ crown: '#f5f5f5', brim: '#f5f5f5', mesh: true })],
  ['hats/fedora.glb', () => buildFedora({ felt: '#5b7f8c', band: '#111111' })],
]

for (const [file, build] of MODELS) {
  await exportGlb(build(), file)
}
