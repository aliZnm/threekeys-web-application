import { RoundedBox } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import type { ChestStyle } from '../../types'
import { GoldenLock } from './GoldenLock'
import { CHEST, createChestMaterials, disposeChestMaterials, glowTexture } from './materials'
import type { ChestRigRef } from './rig'
import { TreasureChestLid } from './TreasureChestLid'

interface Props {
  style: ChestStyle
  rig: ChestRigRef
}

/**
 * Procedural treasure chest: hollow wooden body with golden straps, corner
 * guards, rims and rivets; a hinged curved lid; a padlock; a velvet interior
 * with a small identity compartment; and an inner light for the opening glow.
 *
 * To use a licensed GLB instead, load it with useGLTF and populate the same
 * `rig` handles (lid hinge group, lock, shackle, etc.). Nothing else changes.
 */
export function TreasureChest({ style, rig }: Props) {
  const materials = useMemo(() => createChestMaterials(style), [style])
  useEffect(() => () => disposeChestMaterials(materials), [materials])

  const W = CHEST.width
  const D = CHEST.depth
  const H = CHEST.height
  const t = CHEST.wall

  const dimTarget = useMemo(() => new THREE.Color('#5d606a'), [])
  const lastDim = useMemo(() => ({ value: -1 }), [])
  const glowMaterial = useMemo(
    () =>
      new THREE.SpriteMaterial({
        map: glowTexture(),
        color: style === 'royal' ? '#f3d9ff' : style === 'midnight' ? '#d6e4ff' : '#ffe9b0',
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [style],
  )
  useEffect(() => () => glowMaterial.dispose(), [glowMaterial])

  // Darken / restore materials for the "failed" mood (only when it changes).
  useFrame(() => {
    const d = rig.current.dimLevel.value
    if (Math.abs(d - lastDim.value) < 0.001) return
    lastDim.value = d
    const f = 1 - d * 0.62
    materials.wood.color.copy(materials.base.wood).multiplyScalar(f)
    materials.woodInner.color.copy(materials.base.woodInner).multiplyScalar(f)
    materials.metal.color.copy(materials.base.metal).lerp(dimTarget, d * 0.8)
    materials.interior.color.copy(materials.base.interior).multiplyScalar(1 - d * 0.5)
  })

  const strapZs: [number, number][] = [
    [D / 2 + 0.014, 1],
    [-D / 2 - 0.014, -1],
  ]

  return (
    <group
      ref={(g) => {
        rig.current.root = g
      }}
    >
      {/* --- body walls (hollow) --- */}
      <mesh position={[0, t / 2, 0]} material={materials.wood} castShadow receiveShadow>
        <boxGeometry args={[W, t, D]} />
      </mesh>
      <mesh position={[0, H / 2, D / 2 - t / 2]} material={materials.wood} castShadow>
        <boxGeometry args={[W, H, t]} />
      </mesh>
      <mesh position={[0, H / 2, -D / 2 + t / 2]} material={materials.wood} castShadow>
        <boxGeometry args={[W, H, t]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (W / 2 - t / 2), H / 2, 0]} material={materials.wood} castShadow>
          <boxGeometry args={[t, H, D - 2 * t]} />
        </mesh>
      ))}

      {/* --- velvet interior --- */}
      <mesh position={[0, t + 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]} material={materials.interior}>
        <planeGeometry args={[W - 2 * t, D - 2 * t]} />
      </mesh>

      {/* --- identity compartment (small box with its own hinged lid) --- */}
      <group position={[0, t, -D / 2 + t + 0.2]}>
        <RoundedBox args={[0.56, 0.3, 0.36]} radius={0.03} smoothness={2} position={[0, 0.15, 0]} material={materials.wood} />
        <mesh position={[0, 0.15, 0.182]} material={materials.metal}>
          <boxGeometry args={[0.58, 0.035, 0.01]} />
        </mesh>
        <group
          ref={(g) => {
            rig.current.compartmentLid = g
          }}
          position={[0, 0.3, -0.18]}
        >
          <RoundedBox args={[0.58, 0.05, 0.38]} radius={0.02} smoothness={2} position={[0, 0.025, 0.18]} material={materials.metal} />
          <mesh position={[0, 0.06, 0.18]} material={materials.keyhole}>
            <cylinderGeometry args={[0.035, 0.035, 0.01, 16]} />
          </mesh>
        </group>
      </group>

      {/* --- golden straps, rims and corner guards --- */}
      {[-CHEST.strapX, CHEST.strapX].map((x) =>
        strapZs.map(([z, dir]) => (
          <group key={`${x}-${z}`}>
            <mesh position={[x, H / 2, z]} material={materials.metal}>
              <boxGeometry args={[0.15, H, 0.028]} />
            </mesh>
            {[0.2, 0.5, 0.8].map((fy) => (
              <mesh key={fy} position={[x, H * fy, z + dir * 0.018]} material={materials.metal}>
                <sphereGeometry args={[0.024, 8, 6]} />
              </mesh>
            ))}
          </group>
        )),
      )}
      {[H - 0.05, 0.06].map((y) => (
        <group key={y}>
          <mesh position={[0, y, D / 2 + 0.016]} material={materials.metal}>
            <boxGeometry args={[W + 0.04, 0.1, 0.032]} />
          </mesh>
          <mesh position={[0, y, -D / 2 - 0.016]} material={materials.metal}>
            <boxGeometry args={[W + 0.04, 0.1, 0.032]} />
          </mesh>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * (W / 2 + 0.016), y, 0]} material={materials.metal}>
              <boxGeometry args={[0.032, 0.1, D + 0.04]} />
            </mesh>
          ))}
        </group>
      ))}
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => (
          <RoundedBox
            key={`${sx}${sz}`}
            args={[0.13, H + 0.04, 0.13]}
            radius={0.025}
            smoothness={2}
            position={[sx * (W / 2 - 0.045), H / 2, sz * (D / 2 - 0.045)]}
            material={materials.metal}
          />
        )),
      )}
      {/* feet */}
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => (
          <mesh key={`f${sx}${sz}`} position={[sx * (W / 2 - 0.1), -0.03, sz * (D / 2 - 0.1)]} material={materials.metal}>
            <sphereGeometry args={[0.07, 12, 8]} />
          </mesh>
        )),
      )}
      {/* side handles */}
      {[-1, 1].map((s) => (
        <mesh key={`h${s}`} position={[s * (W / 2 + 0.05), H * 0.62, 0]} rotation={[0, Math.PI / 2, 0]} material={materials.metal}>
          <torusGeometry args={[0.13, 0.022, 8, 20, Math.PI]} />
        </mesh>
      ))}

      {/* --- lock --- */}
      <GoldenLock
        ref={(g) => {
          rig.current.lock = g
        }}
        onShackle={(g) => {
          rig.current.shackle = g
        }}
        materials={materials}
        position={[0, H - 0.22, D / 2 + 0.07]}
      />

      {/* --- hinged lid --- */}
      <TreasureChestLid
        ref={(g) => {
          rig.current.lid = g
        }}
        materials={materials}
      />

      {/* --- light from inside --- */}
      <pointLight
        ref={(l) => {
          rig.current.innerLight = l
        }}
        position={[0, H * 0.75, 0.05]}
        color={style === 'midnight' ? '#cfe0ff' : '#ffd88a'}
        intensity={0}
        distance={4.5}
        decay={1.6}
      />
      <sprite
        ref={(s) => {
          rig.current.glow = s
        }}
        material={glowMaterial}
        position={[0, H + 0.25, 0]}
        scale={[3.2, 2.6, 1]}
      />
    </group>
  )
}
