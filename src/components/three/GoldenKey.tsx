import type { ThreeElements } from '@react-three/fiber'
import { useMemo } from 'react'
import * as THREE from 'three'

/** Antique golden key, built from primitives. Points along +X. */
export function GoldenKey(props: ThreeElements['group']) {
  const metal = useMemo(() => new THREE.MeshStandardMaterial({ color: '#d4af37', metalness: 0.9, roughness: 0.3 }), [])
  return (
    <group {...props}>
      {/* bow with a quatrefoil cut-out look */}
      <mesh material={metal} position={[-0.32, 0, 0]}>
        <torusGeometry args={[0.13, 0.03, 10, 28]} />
      </mesh>
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} material={metal} position={[-0.32 + Math.cos((i * Math.PI) / 2) * 0.05, Math.sin((i * Math.PI) / 2) * 0.05, 0]}>
          <torusGeometry args={[0.045, 0.014, 8, 16]} />
        </mesh>
      ))}
      {/* collar */}
      <mesh material={metal} position={[-0.16, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.045, 0.045, 0.05, 14]} />
      </mesh>
      {/* shaft */}
      <mesh material={metal} position={[0.1, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.024, 0.024, 0.5, 12]} />
      </mesh>
      {/* bit */}
      <mesh material={metal} position={[0.28, -0.07, 0]}>
        <boxGeometry args={[0.1, 0.12, 0.03]} />
      </mesh>
      <mesh material={metal} position={[0.22, -0.1, 0]}>
        <boxGeometry args={[0.035, 0.07, 0.03]} />
      </mesh>
    </group>
  )
}
