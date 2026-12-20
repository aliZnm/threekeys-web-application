import { useMemo } from 'react'
import * as THREE from 'three'
import { runeTexture } from './materials'

/** Stone pedestal with a golden rim and a faint rune circle. */
export function ChestPlatform({ y = 0 }: { y?: number }) {
  const runes = useMemo(() => runeTexture(), [])
  const shadow = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 128
    c.height = 128
    const ctx = c.getContext('2d')!
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, 'rgba(0,0,0,0.75)')
    g.addColorStop(0.55, 'rgba(0,0,0,0.35)')
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 128, 128)
    const t = new THREE.CanvasTexture(c)
    return t
  }, [])
  return (
    <group position={[0, y, 0]}>
      <mesh position={[0, -0.16, 0]} receiveShadow>
        <cylinderGeometry args={[1.75, 1.9, 0.32, 56]} />
        <meshStandardMaterial color="#231c3a" roughness={0.85} metalness={0.1} />
      </mesh>
      <mesh position={[0, -0.42, 0]}>
        <cylinderGeometry args={[1.95, 2.05, 0.2, 56]} />
        <meshStandardMaterial color="#17132a" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.75, 0.03, 10, 80]} />
        <meshStandardMaterial color="#d4af37" metalness={1} roughness={0.3} />
      </mesh>
      <mesh position={[0, -0.32, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.9, 0.02, 8, 80]} />
        <meshStandardMaterial color="#b8932a" metalness={1} roughness={0.4} />
      </mesh>
      {/* rune circle */}
      <mesh position={[0, 0.003, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[3.3, 3.3]} />
        <meshBasicMaterial map={runes} transparent opacity={0.35} depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>
      {/* cheap blob shadow under the chest */}
      <mesh position={[0, 0.006, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2.9, 2.2]} />
        <meshBasicMaterial map={shadow} transparent depthWrite={false} />
      </mesh>
    </group>
  )
}
