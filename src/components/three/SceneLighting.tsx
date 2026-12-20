import { useThree } from '@react-three/fiber'
import { useEffect } from 'react'
import * as THREE from 'three'
import type { Quality } from '../../lib/device'

/**
 * Builds a tiny procedural environment map (a few glowing panels baked with
 * PMREM) so metals get warm reflections without downloading an HDR file.
 */
function ProceduralEnvironment({ resolution }: { resolution: number }) {
  const { gl, scene } = useThree()
  useEffect(() => {
    const envScene = new THREE.Scene()
    envScene.background = new THREE.Color('#120f22')
    const panel = (color: string, intensity: number, w: number, h: number, pos: [number, number, number], rot: [number, number, number]) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide }),
      )
      m.position.set(...pos)
      m.rotation.set(...rot)
      envScene.add(m)
    }
    panel('#ffe7bd', 3, 10, 4, [0, 5, 3], [Math.PI / 2.4, 0, 0])
    panel('#fff0d0', 1.6, 10, 3, [0, 1.5, 6], [0, 0, 0])
    panel('#7c5cff', 1.3, 5, 4, [-5, 1, 0], [0, Math.PI / 2, 0])
    panel('#ffd27a', 1.2, 5, 4, [5, 1, -2], [0, -Math.PI / 2, 0])
    panel('#3a2a66', 1.5, 6, 6, [0, -4, 0], [Math.PI / 2, 0, 0])
    const pmrem = new THREE.PMREMGenerator(gl)
    const rt = pmrem.fromScene(envScene, 0.04, 0.1, 100, { size: resolution })
    scene.environment = rt.texture
    envScene.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose()
        ;(o.material as THREE.Material).dispose()
      }
    })
    pmrem.dispose()
    return () => {
      scene.environment = null
      rt.dispose()
    }
  }, [gl, scene, resolution])
  return null
}

/** Soft magical lighting: warm key light, violet rim and a cool fill. */
export function SceneLighting({ quality }: { quality: Quality }) {
  return (
    <>
      <ambientLight intensity={0.28} color="#b9a8ff" />
      <hemisphereLight intensity={0.45} color="#6b5aa8" groundColor="#0b0d17" />
      <directionalLight
        position={[3.5, 5.5, 4]}
        intensity={2.3}
        color="#ffe2b0"
        castShadow={quality === 'high'}
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-3}
        shadow-camera-right={3}
        shadow-camera-top={3}
        shadow-camera-bottom={-3}
        shadow-bias={-0.0004}
      />
      <directionalLight position={[-4, 3, -4]} intensity={1.6} color="#8f6cff" />
      <pointLight position={[-2.5, 1.2, 2.5]} intensity={6} distance={7} color="#6d8cff" />
      <ProceduralEnvironment resolution={quality === 'low' ? 64 : 128} />
    </>
  )
}
