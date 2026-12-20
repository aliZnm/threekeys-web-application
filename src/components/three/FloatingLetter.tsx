import { useMemo } from 'react'
import * as THREE from 'three'
import { parchmentTexture } from './materials'
import type { ChestRigRef } from './rig'

/**
 * Gently curved parchment that rises from the chest. Purely decorative: the
 * readable message is always rendered as accessible HTML on top.
 */
export function FloatingLetter({ rig }: { rig: ChestRigRef }) {
  const geometry = useMemo(() => {
    const g = new THREE.PlaneGeometry(0.9, 1.12, 16, 4)
    const pos = g.attributes.position
    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i)
      pos.setZ(i, -Math.pow(x / 0.45, 2) * 0.06)
    }
    g.computeVertexNormals()
    return g
  }, [])
  const material = useMemo(
    () => new THREE.MeshStandardMaterial({ map: parchmentTexture(), side: THREE.DoubleSide, roughness: 0.9, emissive: '#3a2a10', emissiveIntensity: 0.35 }),
    [],
  )
  return (
    <group
      ref={(g) => {
        rig.current.letter = g
      }}
      position={[0, 0.3, 0.1]}
      scale={0.001}
      visible={false}
    >
      <mesh geometry={geometry} material={material} castShadow />
    </group>
  )
}
