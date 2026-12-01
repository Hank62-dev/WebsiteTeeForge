import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { Bone, Box3, Color, Group, Material, MathUtils, Mesh, Quaternion, Vector3, type Object3D } from 'three'
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { degreesToEuler } from '@/core/ai/mathUtils'
import { ARM_CONFIG, SMOOTHING_ALPHA } from '@/core/ai/trackingConfig'
import type { ArConfig } from '@/schemas/arConfig.schema'
import type { ArmTargets } from './rigTypes'

export const ITEM_RENDER_ORDER = 2
/** Per-frame blend factor for smooth colour transitions. */
const COLOR_BLEND = 0.15

interface TintTarget {
  material: Material & { color: Color }
  original: Color
}

interface ArmBone {
  bone: Bone
  rest: Vector3
  side: 'left' | 'right'
}

/** Bones exported with `extras.restDirection` (see scripts/generate-ar-models.ts) are sleeve/arm bones. */
function findArmBones(root: Object3D): ArmBone[] {
  const bones: ArmBone[] = []
  root.traverse((node) => {
    const rest: unknown = node.userData.restDirection
    if (!(node instanceof Bone) || !Array.isArray(rest) || rest.length !== 3) return
    const vector = new Vector3().fromArray(rest as number[]).normalize()
    bones.push({ bone: node, rest: vector, side: vector.x < 0 ? 'left' : 'right' })
  })
  return bones
}

const MAX_SWING = MathUtils.degToRad(ARM_CONFIG.maxSwingDeg)
const IDENTITY = new Quaternion()
const _parentQuat = new Quaternion()
const _local = new Vector3()
const _target = new Quaternion()
const _clamped = new Quaternion()

/** Rotates an arm bone so its rest direction follows a camera-space direction (or relaxes to rest). */
function driveArmBone({ bone, rest }: ArmBone, direction: Vector3 | null): void {
  if (!direction || !bone.parent) {
    bone.quaternion.slerp(IDENTITY, SMOOTHING_ALPHA)
    return
  }
  bone.parent.updateWorldMatrix(true, false)
  bone.parent.getWorldQuaternion(_parentQuat).invert()
  _local.copy(direction).applyQuaternion(_parentQuat).normalize()
  _target.setFromUnitVectors(rest, _local)
  const angle = 2 * Math.acos(MathUtils.clamp(Math.abs(_target.w), -1, 1))
  if (angle > MAX_SWING) _target.copy(_clamped.copy(IDENTITY).slerp(_target, MAX_SWING / angle))
  bone.quaternion.slerp(_target, SMOOTHING_ALPHA)
}

const hasColor = (material: Material): material is Material & { color: Color } =>
  'color' in material && (material as { color?: unknown }).color instanceof Color

function isTargetMesh(mesh: Object3D, targets: string[] | undefined): boolean {
  if (targets === undefined) return true
  if (targets.length === 0) return false
  for (let node: Object3D | null = mesh; node; node = node.parent) {
    if (targets.includes(node.name)) return true
  }
  return false
}

interface ARItemModelProps {
  url: string
  config: ArConfig
  /** Width (in parent units) the unit-normalised model is fitted to. */
  fitWidth: number
  colorHex: string | null
  /** Live arm directions for skinned garments (ignored by models without arm bones). */
  armTargets?: ArmTargets
}

/**
 * Loads a .glb once (cached by useGLTF), clones it with its own materials,
 * normalises it to unit width, applies `ar_config` offsets, and smoothly
 * recolours target meshes without re-downloading the asset.
 */
export function ARItemModel({ url, config, fitWidth, colorHex, armTargets }: ARItemModelProps) {
  const gltf = useGLTF(url)
  const targetsKey = JSON.stringify(config.colorTargetMeshes ?? null)

  const { root, tintTargets, armBones } = useMemo(() => {
    // SkeletonUtils.clone rebinds skinned meshes to the cloned bones.
    const clone = cloneSkinned(gltf.scene)
    const tints: TintTarget[] = []
    clone.traverse((node) => {
      if (!(node instanceof Mesh)) return
      node.renderOrder = ITEM_RENDER_ORDER
      node.frustumCulled = false
      const materials = (Array.isArray(node.material) ? node.material : [node.material]).map((m: Material) => m.clone())
      node.material = Array.isArray(node.material) ? materials : materials[0]
      if (!isTargetMesh(node, (JSON.parse(targetsKey) as string[] | null) ?? undefined)) return
      for (const material of materials) {
        if (hasColor(material)) tints.push({ material, original: material.color.clone() })
      }
    })

    const box = new Box3().setFromObject(clone)
    const size = box.getSize(new Vector3())
    const normalized = new Group()
    normalized.add(clone)
    normalized.scale.setScalar(size.x > 0 ? 1 / size.x : 1)
    return { root: normalized, tintTargets: tints, armBones: findArmBones(clone) }
    // A new colorTargetMeshes list requires a fresh material split.
  }, [gltf.scene, targetsKey])

  useEffect(
    () => () => {
      root.traverse((node) => {
        if (node instanceof Mesh) {
          const materials: Material[] = Array.isArray(node.material) ? node.material : [node.material]
          materials.forEach((m) => m.dispose())
        }
      })
    },
    [root],
  )

  const targetColor = useMemo(() => (colorHex ? new Color(colorHex) : null), [colorHex])

  useFrame(() => {
    for (const { material, original } of tintTargets) {
      material.color.lerp(targetColor ?? original, COLOR_BLEND)
    }
    for (const armBone of armBones) {
      const valid = armBone.side === 'left' ? armTargets?.leftValid : armTargets?.rightValid
      driveArmBone(armBone, valid && armTargets ? armTargets[armBone.side] : null)
    }
  })

  const fitted = fitWidth * config.scaleMultiplier
  const [px, py, pz] = config.positionOffset
  const rotation = useMemo(() => degreesToEuler(config.rotationOffset), [config.rotationOffset])

  return (
    <group position={[px * fitted, py * fitted, pz * fitted]} rotation={rotation}>
      <group scale={fitted}>
        <primitive object={root} />
      </group>
    </group>
  )
}
