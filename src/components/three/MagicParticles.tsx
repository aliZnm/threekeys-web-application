import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'

interface Props {
  count: number
  /** Horizontal radius of the emitter. */
  radius?: number
  /** How high particles travel before fading. */
  height?: number
  /** Base y position of the emitter. */
  y?: number
  color?: string
  size?: number
  speed?: number
  /** Live 0..1 intensity (e.g. rig.particleLevel). */
  level?: { value: number }
  /** Static intensity when no `level` ref is given. */
  intensity?: number
  frozen?: boolean
}

const vertex = /* glsl */ `
  uniform float uTime;
  uniform float uHeight;
  uniform float uRadius;
  uniform float uSize;
  uniform float uPixelRatio;
  attribute vec4 aSeed;
  varying float vAlpha;
  void main() {
    float t = fract(aSeed.w + uTime * (0.08 + aSeed.z * 0.12));
    float angle = aSeed.x * 6.2831 + uTime * 0.25 * (aSeed.z - 0.5);
    float r = uRadius * sqrt(aSeed.y) * (0.6 + t * 0.6);
    vec3 p = vec3(cos(angle) * r, t * uHeight, sin(angle) * r);
    p.x += sin(uTime * 1.3 + aSeed.w * 12.0) * 0.06;
    vec4 mv = modelViewMatrix * vec4(position + p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * uPixelRatio * (0.5 + aSeed.z) * (1.0 / -mv.z);
    vAlpha = smoothstep(0.0, 0.15, t) * (1.0 - smoothstep(0.65, 1.0, t));
  }
`

const fragment = /* glsl */ `
  uniform vec3 uColor;
  uniform float uIntensity;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.0, d);
    a = pow(a, 1.6);
    gl_FragColor = vec4(uColor * (1.0 + a), a * vAlpha * uIntensity);
  }
`

/** GPU-animated golden motes. One draw call regardless of count. */
export function MagicParticles({ count, radius = 1, height = 2.5, y = 0, color = '#f4d98c', size = 60, speed = 1, level, intensity = 1, frozen = false }: Props) {
  const material = useRef<THREE.ShaderMaterial>(null)
  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry()
    const positions = new Float32Array(count * 3)
    const seeds = new Float32Array(count * 4)
    for (let i = 0; i < count; i += 1) {
      seeds[i * 4] = Math.random()
      seeds[i * 4 + 1] = Math.random()
      seeds[i * 4 + 2] = Math.random()
      seeds[i * 4 + 3] = Math.random()
    }
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    g.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4))
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, height / 2, 0), Math.max(radius * 2, height))
    return g
  }, [count, height, radius])

  const uniforms = useMemo(
    () => ({
      uTime: { value: Math.random() * 100 },
      uHeight: { value: height },
      uRadius: { value: radius },
      uSize: { value: size },
      uPixelRatio: { value: 1 },
      uColor: { value: new THREE.Color(color) },
      uIntensity: { value: intensity },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )

  useFrame((state, delta) => {
    const m = material.current
    if (!m) return
    if (!frozen) m.uniforms.uTime.value += delta * speed
    m.uniforms.uPixelRatio.value = state.gl.getPixelRatio()
    m.uniforms.uIntensity.value = level ? level.value : intensity
    m.uniforms.uHeight.value = height
    m.uniforms.uRadius.value = radius
  })

  return (
    <points geometry={geometry} position={[0, y, 0]} frustumCulled={false}>
      <shaderMaterial
        ref={material}
        vertexShader={vertex}
        fragmentShader={fragment}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  )
}
