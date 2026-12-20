import { Canvas, useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import * as THREE from 'three'
import { detectQuality, type Quality } from '../../lib/device'
import type { ChestMood, ChestPhase, ChestStyle } from '../../types'
import { ChestAnimationController } from './ChestAnimationController'
import { ChestPlatform } from './ChestPlatform'
import { FloatingLetter } from './FloatingLetter'
import { GoldenKey } from './GoldenKey'
import { MagicParticles } from './MagicParticles'
import { createRig } from './rig'
import { SceneLighting } from './SceneLighting'
import { TreasureChest } from './TreasureChest'

export interface ChestStageProps {
  style: ChestStyle
  phase: ChestPhase
  mood?: ChestMood
  instant?: boolean
  interactive?: boolean
  showKeys?: boolean
  showLetter?: boolean
  showPlatform?: boolean
  focusOnOpen?: boolean
  skipToken?: number
  reducedMotion?: boolean
  quality?: Quality
  label: string
  className?: string
  onPhaseDone?: (phase: ChestPhase) => void
  onContextLost?: () => void
}

interface DragState {
  target: number
  dragging: boolean
  lastX: number
}

const PARTICLES: Record<Quality, { ambient: number; chest: number }> = {
  high: { ambient: 120, chest: 160 },
  medium: { ambient: 70, chest: 100 },
  low: { ambient: 30, chest: 50 },
}

/** Rotates with drag, sways when idle and floats above the platform. */
function MotionGroup({ drag, idle, children }: { drag: React.MutableRefObject<DragState>; idle: boolean; children: ReactNode }) {
  const ref = useRef<THREE.Group>(null)
  useFrame((state) => {
    const g = ref.current
    if (!g) return
    const t = state.clock.elapsedTime
    const sway = idle && !drag.current.dragging ? Math.sin(t * 0.45) * 0.22 : 0
    g.rotation.y = THREE.MathUtils.lerp(g.rotation.y, drag.current.target + sway - 0.18, 0.08)
    g.position.y = 0.14 + (idle ? Math.sin(t * 1.25) * 0.045 : 0)
  })
  return <group ref={ref}>{children}</group>
}

function OrbitingKeys({ idle }: { idle: boolean }) {
  const ref = useRef<THREE.Group>(null)
  useFrame((state, delta) => {
    const g = ref.current
    if (!g) return
    if (idle) g.rotation.y += delta * 0.25
    g.children.forEach((k, i) => {
      k.position.y = 1.05 + Math.sin(state.clock.elapsedTime * 1.2 + i * 2.1) * (idle ? 0.12 : 0)
    })
  })
  return (
    <group ref={ref}>
      {[0, 1, 2].map((i) => {
        const a = (i / 3) * Math.PI * 2
        return (
          <group key={i} position={[Math.cos(a) * 1.75, 1.05, Math.sin(a) * 1.75]} rotation={[0, -a + Math.PI / 2, 0.5]}>
            <GoldenKey scale={0.8} />
          </group>
        )
      })}
    </group>
  )
}

/**
 * The interactive 3D scene. Loaded lazily (three.js is a separate chunk) and
 * paused when scrolled off-screen. Drag horizontally or use arrow keys to turn.
 */
export default function ChestStage({
  style,
  phase,
  mood = 'normal',
  instant = false,
  interactive = false,
  showKeys = false,
  showLetter = true,
  showPlatform = true,
  focusOnOpen = true,
  skipToken = 0,
  reducedMotion = false,
  quality: qualityProp,
  label,
  className = '',
  onPhaseDone,
  onContextLost,
}: ChestStageProps) {
  const quality = useMemo(() => qualityProp ?? detectQuality(), [qualityProp])
  const rig = useRef(createRig())
  const drag = useRef<DragState>({ target: 0, dragging: false, lastX: 0 })
  const wrapper = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(true)
  const counts = PARTICLES[quality]

  useEffect(() => {
    const el = wrapper.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.01 })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!interactive) return
    drag.current.dragging = true
    drag.current.lastX = e.clientX
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!interactive || !drag.current.dragging) return
    const dx = e.clientX - drag.current.lastX
    drag.current.lastX = e.clientX
    drag.current.target += dx * 0.012
  }
  const endDrag = () => {
    drag.current.dragging = false
  }
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!interactive) return
    if (e.key === 'ArrowLeft') drag.current.target -= 0.35
    else if (e.key === 'ArrowRight') drag.current.target += 0.35
    else return
    e.preventDefault()
  }

  return (
    <div
      ref={wrapper}
      className={`relative ${interactive ? 'cursor-grab active:cursor-grabbing' : ''} ${className}`}
      style={{ touchAction: interactive ? 'pan-y' : 'auto' }}
      role="img"
      aria-label={label}
      tabIndex={interactive ? 0 : undefined}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onKeyDown={onKeyDown}
    >
      <Canvas
        dpr={quality === 'high' ? [1, 2] : quality === 'medium' ? [1, 1.5] : 1}
        shadows={quality === 'high'}
        frameloop={visible ? 'always' : 'never'}
        camera={{ position: [0, 2.1, 5.6], fov: 36, near: 0.1, far: 50 }}
        gl={{ antialias: quality !== 'low', alpha: true, powerPreference: 'high-performance' }}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping
          gl.toneMappingExposure = 1.05
          gl.domElement.addEventListener('webglcontextlost', (ev) => {
            ev.preventDefault()
            onContextLost?.()
          })
        }}
        aria-hidden
      >
        <SceneLighting quality={quality} />
        <MotionGroup drag={drag} idle={!reducedMotion}>
          <TreasureChest style={style} rig={rig} />
          {showLetter && <FloatingLetter rig={rig} />}
        </MotionGroup>
        {showPlatform && <ChestPlatform y={0} />}
        <MagicParticles count={counts.ambient} radius={2.8} height={3.6} y={-0.3} intensity={0.5} size={42} speed={0.6} frozen={reducedMotion} />
        <MagicParticles count={counts.chest} radius={0.6} height={2.6} y={0.95} level={rig.current.particleLevel} size={70} speed={1.5} frozen={reducedMotion} />
        {showKeys && <OrbitingKeys idle={!reducedMotion} />}
        <ChestAnimationController
          rig={rig}
          phase={phase}
          mood={mood}
          instant={instant}
          reducedMotion={reducedMotion}
          skipToken={skipToken}
          showLetter={showLetter}
          focusOnOpen={focusOnOpen}
          onPhaseDone={onPhaseDone}
        />
      </Canvas>
    </div>
  )
}
