import { forwardRef, useMemo } from 'react'
import * as THREE from 'three'
import { CHEST, type ChestMaterials } from './materials'

interface Props {
  materials: ChestMaterials
}

/**
 * Curved (half-cylinder) lid. The returned group is the hinge: its origin
 * sits on the back top edge of the body, so rotating it on X opens the lid
 * like a real chest.
 */
export const TreasureChestLid = forwardRef<THREE.Group, Props>(function TreasureChestLid({ materials }, ref) {
  const R = CHEST.lidRadius
  const W = CHEST.width
  const geoms = useMemo(() => {
    const shell = new THREE.CylinderGeometry(R, R, W, 40, 1, false, 0, Math.PI)
    const band = new THREE.CylinderGeometry(R + 0.022, R + 0.022, 0.15, 40, 1, true, 0, Math.PI)
    const endBand = new THREE.CylinderGeometry(R + 0.018, R + 0.018, 0.05, 40, 1, true, 0, Math.PI)
    return { shell, band, endBand }
  }, [R, W])

  return (
    <group ref={ref} position={[0, CHEST.height, -CHEST.depth / 2]}>
      {/* the lid body, offset forward from the hinge */}
      <group position={[0, 0, R]}>
        <mesh geometry={geoms.shell} material={materials.wood} rotation={[0, 0, Math.PI / 2]} castShadow />
        {/* underside panel (visible when open) */}
        <mesh position={[0, 0.02, 0]} material={materials.woodInner}>
          <boxGeometry args={[W - 0.02, 0.04, CHEST.depth - 0.02]} />
        </mesh>
        {/* golden straps following the curve */}
        {[-CHEST.strapX, CHEST.strapX].map((x) => (
          <mesh key={x} geometry={geoms.band} material={materials.metal} position={[x, 0, 0]} rotation={[0, 0, Math.PI / 2]} />
        ))}
        {[-W / 2 + 0.03, W / 2 - 0.03].map((x) => (
          <mesh key={x} geometry={geoms.endBand} material={materials.metal} position={[x, 0, 0]} rotation={[0, 0, Math.PI / 2]} />
        ))}
        {/* front & back rims */}
        <mesh position={[0, 0.035, R + 0.012]} material={materials.metal}>
          <boxGeometry args={[W + 0.04, 0.07, 0.03]} />
        </mesh>
        <mesh position={[0, 0.035, -R - 0.012]} material={materials.metal}>
          <boxGeometry args={[W + 0.04, 0.07, 0.03]} />
        </mesh>
        {/* hasp that the lock's shackle passes through */}
        <group position={[0, -0.02, R + 0.04]}>
          <mesh material={materials.metal}>
            <boxGeometry args={[0.16, 0.16, 0.025]} />
          </mesh>
          <mesh position={[0, -0.075, 0.03]} material={materials.metal} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.035, 0.012, 8, 16]} />
          </mesh>
        </group>
        {/* rivets on the straps */}
        {[-CHEST.strapX, CHEST.strapX].flatMap((x) =>
          [0.45, 1.0, 1.55, 2.1, 2.65].map((a) => (
            <mesh key={`${x}-${a}`} position={[x, Math.sin(a) * (R + 0.03), Math.cos(a) * (R + 0.03)]} material={materials.metal}>
              <sphereGeometry args={[0.022, 8, 6]} />
            </mesh>
          )),
        )}
      </group>
    </group>
  )
})
