import { RoundedBox } from '@react-three/drei'
import { forwardRef } from 'react'
import type * as THREE from 'three'
import type { ChestMaterials } from './materials'

interface Props {
  materials: ChestMaterials
  onShackle: (g: THREE.Group | null) => void
  position?: [number, number, number]
}

/** Padlock hanging on the chest front. The shackle lifts to unlock. */
export const GoldenLock = forwardRef<THREE.Group, Props>(function GoldenLock({ materials, onShackle, position = [0, 0, 0] }, ref) {
  return (
    <group ref={ref} position={position}>
      <RoundedBox args={[0.26, 0.24, 0.08]} radius={0.03} smoothness={3} material={materials.metal} castShadow />
      {/* engraved face plate */}
      <RoundedBox args={[0.2, 0.18, 0.02]} radius={0.015} smoothness={2} position={[0, -0.005, 0.042]} material={materials.metal} />
      {/* keyhole */}
      <mesh position={[0, 0.02, 0.055]} rotation={[Math.PI / 2, 0, 0]} material={materials.keyhole}>
        <cylinderGeometry args={[0.022, 0.022, 0.01, 16]} />
      </mesh>
      <mesh position={[0, -0.02, 0.055]} material={materials.keyhole}>
        <boxGeometry args={[0.018, 0.06, 0.01]} />
      </mesh>
      {/* shackle */}
      <group ref={onShackle} position={[0, 0.115, 0]}>
        <mesh material={materials.metal} castShadow>
          <torusGeometry args={[0.075, 0.02, 10, 24, Math.PI]} />
        </mesh>
        {[-0.075, 0.075].map((x) => (
          <mesh key={x} position={[x, -0.02, 0]} material={materials.metal}>
            <cylinderGeometry args={[0.02, 0.02, 0.05, 10]} />
          </mesh>
        ))}
      </group>
    </group>
  )
})
