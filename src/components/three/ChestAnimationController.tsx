import { useFrame, useThree } from '@react-three/fiber'
import gsap from 'gsap'
import { useEffect, useLayoutEffect, useRef } from 'react'
import * as THREE from 'three'
import type { ChestMood, ChestPhase } from '../../types'
import { LID_OPEN_ANGLE, type ChestRigRef } from './rig'

interface Props {
  rig: ChestRigRef
  phase: ChestPhase
  mood: ChestMood
  /** Jump straight to the end state of the current phase (no animation). */
  instant?: boolean
  reducedMotion: boolean
  /** Increment to fast-forward the running animation ("Skip animation"). */
  skipToken?: number
  /** Raise the letter out of the chest when opening. */
  showLetter: boolean
  /** Zoom the camera toward the chest when it opens. */
  focusOnOpen: boolean
  onPhaseDone?: (phase: ChestPhase) => void
}

interface Origin {
  lockPos: THREE.Vector3
  shackleY: number
}

/**
 * Drives every chest animation with GSAP timelines: unlocking, lid lift,
 * inner light, particles, the rising letter, sealing and the vanish. Also
 * owns the camera framing (responsive to aspect ratio) and mood transitions.
 */
export function ChestAnimationController({ rig, phase, mood, instant = false, reducedMotion, skipToken = 0, showLetter, focusOnOpen, onPhaseDone }: Props) {
  const { camera, size } = useThree()
  const tl = useRef<gsap.core.Timeline | null>(null)
  const origin = useRef<Origin | null>(null)
  const doneRef = useRef(onPhaseDone)
  doneRef.current = onPhaseDone
  // camera framing state, animated by GSAP and applied every frame
  const cam = useRef({ zoom: 0, lift: 0 })
  const mounted = useRef(false)

  useLayoutEffect(() => {
    const r = rig.current
    if (!r.lid || !r.lock || !r.shackle || !r.root || !r.innerLight || !r.glow) return
    if (!origin.current) origin.current = { lockPos: r.lock.position.clone(), shackleY: r.shackle.position.y }
    const o = origin.current
    const glowMat = r.glow.material as THREE.SpriteMaterial
    const letter = r.letter

    tl.current?.kill()
    const timeline = gsap.timeline({ paused: true, onComplete: () => doneRef.current?.(phase) })

    const setClosed = () => {
      r.root!.scale.setScalar(1)
      r.root!.rotation.set(0, 0, 0)
      r.lid!.rotation.x = 0
      r.lock!.position.copy(o.lockPos)
      r.lock!.rotation.set(0, 0, 0)
      r.lock!.scale.setScalar(1)
      r.shackle!.position.y = o.shackleY
      r.innerLight!.intensity = 0
      glowMat.opacity = 0
      r.glow!.scale.set(3.2, 2.6, 1)
      r.particleLevel.value = 0
      if (letter) {
        letter.visible = false
        letter.scale.setScalar(0.001)
      }
      cam.current.zoom = 0
      cam.current.lift = 0
    }

    if (phase === 'closed') {
      setClosed()
      timeline.to({}, { duration: 0.01 })
    } else if (phase === 'open') {
      if (!mounted.current) setClosed()
      if (focusOnOpen) timeline.to(cam.current, { zoom: 1, lift: 1, duration: 1.3, ease: 'power2.inOut' }, 0)
      timeline
        .to(r.shackle.position, { y: o.shackleY + 0.09, duration: 0.22, ease: 'back.out(3)' }, 0.2)
        .to(r.lock.rotation, { z: 0.6, duration: 0.4, ease: 'power2.in' }, 0.45)
        .to(r.lock.position, { y: o.lockPos.y - 0.35, duration: 0.42, ease: 'power2.in' }, 0.45)
        .to(r.lock.scale, { x: 0, y: 0, z: 0, duration: 0.3, ease: 'power2.in' }, 0.6)
        .to(r.particleLevel, { value: 0.5, duration: 0.3 }, 0.55)
        .to(r.lid.rotation, { x: LID_OPEN_ANGLE, duration: 1.3, ease: 'power3.inOut' }, 0.75)
        .to(r.innerLight, { intensity: 7, duration: 0.9, ease: 'power1.out' }, 0.95)
        .to(glowMat, { opacity: 0.85, duration: 1, ease: 'power1.out' }, 0.95)
        .to(r.particleLevel, { value: 1, duration: 0.8 }, 1.1)
      if (letter && showLetter) {
        timeline
          .set(letter, { visible: true }, 1.45)
          .fromTo(letter.position, { y: 0.35 }, { y: 1.78, duration: 1.3, ease: 'power2.out' }, 1.45)
          .fromTo(letter.scale, { x: 0.2, y: 0.2, z: 0.2 }, { x: 1, y: 1, z: 1, duration: 1.3, ease: 'power2.out' }, 1.45)
          .fromTo(letter.rotation, { y: -1.2 }, { y: 0, duration: 1.3, ease: 'power2.out' }, 1.45)
      }
    } else if (phase === 'seal') {
      if (letter && letter.visible) {
        timeline
          .to(letter.position, { y: 0.45, duration: 0.6, ease: 'power2.in' }, 0)
          .to(letter.scale, { x: 0.25, y: 0.25, z: 0.25, duration: 0.6, ease: 'power2.in' }, 0)
          .set(letter, { visible: false }, 0.6)
      }
      timeline
        .to(cam.current, { zoom: 0.4, lift: 0.3, duration: 1, ease: 'power2.inOut' }, 0)
        .to(r.lid.rotation, { x: 0.04, duration: 0.6, ease: 'power3.in' }, 0.5)
        .to(r.lid.rotation, { x: 0, duration: 0.18, ease: 'power2.out' }, 1.1)
        .to(r.innerLight, { intensity: 0, duration: 0.5 }, 0.6)
        .to(glowMat, { opacity: 0.25, duration: 0.5 }, 0.6)
        .to(r.particleLevel, { value: 0.25, duration: 0.5 }, 0.6)
        .set(r.lock.position, { x: o.lockPos.x, y: o.lockPos.y, z: o.lockPos.z }, 1.2)
        .set(r.lock.rotation, { z: 0 }, 1.2)
        .set(r.shackle.position, { y: o.shackleY + 0.09 }, 1.2)
        .fromTo(r.lock.scale, { x: 0, y: 0, z: 0 }, { x: 1, y: 1, z: 1, duration: 0.35, ease: 'back.out(2)' }, 1.25)
        // the click
        .to(r.shackle.position, { y: o.shackleY, duration: 0.12, ease: 'power4.in' }, 1.7)
        .to(r.lock.scale, { x: 1.18, y: 1.18, z: 1.18, duration: 0.08, yoyo: true, repeat: 1 }, 1.82)
        // brief glow
        .to(glowMat, { opacity: 1, duration: 0.25 }, 1.85)
        .to(r.glow.scale, { x: 4.6, y: 4, duration: 0.45, ease: 'power2.out' }, 1.85)
        .to(r.particleLevel, { value: 1, duration: 0.3 }, 2.05)
        // dissolve into particles
        .to(r.root.scale, { x: 0, y: 0, z: 0, duration: 0.75, ease: 'back.in(1.6)' }, 2.2)
        .to(r.root.rotation, { y: Math.PI * 1.5, duration: 0.75, ease: 'power2.in' }, 2.2)
        .to(glowMat, { opacity: 0, duration: 0.6 }, 2.6)
        .to(r.particleLevel, { value: 0, duration: 0.9 }, 2.7)
    } else if (phase === 'vanished') {
      setClosed()
      r.root.scale.setScalar(0)
      timeline.to({}, { duration: 0.01 })
    }

    tl.current = timeline
    mounted.current = true
    if (instant || reducedMotion) timeline.progress(1)
    else timeline.play()
    return () => {
      timeline.kill()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase])

  useEffect(() => {
    if (skipToken > 0) tl.current?.progress(1)
  }, [skipToken])

  // Mood transitions: solved glow, failed darkening, compartment lid.
  useEffect(() => {
    const r = rig.current
    if (!r.compartmentLid || !r.innerLight || !r.glow) return
    const glowMat = r.glow.material as THREE.SpriteMaterial
    const d = reducedMotion ? 0 : 1
    const isOpen = phase === 'open'
    if (mood === 'dim') {
      gsap.to(r.dimLevel, { value: 1, duration: 1.2 * d })
      gsap.to(r.compartmentLid.rotation, { x: 0, duration: 0.4 * d })
      if (isOpen) {
        gsap.to(r.innerLight, { intensity: 0.6, duration: 1.2 * d })
        gsap.to(glowMat, { opacity: 0.05, duration: 1.2 * d })
        gsap.to(r.particleLevel, { value: 0.05, duration: 1.2 * d })
      }
    } else if (mood === 'solved') {
      gsap.to(r.dimLevel, { value: 0, duration: 0.6 * d })
      gsap.to(r.compartmentLid.rotation, { x: -1.7, duration: 0.9 * d, ease: 'back.out(1.4)' })
      if (isOpen) {
        gsap.to(r.innerLight, { intensity: 11, duration: 0.8 * d })
        gsap.to(glowMat, { opacity: 1, duration: 0.8 * d })
        gsap.to(r.particleLevel, { value: 1.4, duration: 0.6 * d })
      }
    } else {
      gsap.to(r.dimLevel, { value: 0, duration: 0.6 * d })
      gsap.to(r.compartmentLid.rotation, { x: 0, duration: 0.4 * d })
    }
  }, [mood, phase, rig, reducedMotion])

  // Camera framing: pull back on tall/narrow screens so the chest fits.
  const target = useRef(new THREE.Vector3())
  useFrame((state) => {
    const aspect = size.width / Math.max(size.height, 1)
    const baseZ = aspect < 0.7 ? 9.4 : aspect < 1 ? 8 : 7
    const z = baseZ - cam.current.zoom * (baseZ * 0.22)
    const y = 2.3 + cam.current.lift * 0.3
    camera.position.x = THREE.MathUtils.lerp(camera.position.x, state.pointer.x * (reducedMotion ? 0 : 0.25), 0.05)
    camera.position.y = THREE.MathUtils.lerp(camera.position.y, y, 0.2)
    camera.position.z = THREE.MathUtils.lerp(camera.position.z, z, 0.2)
    target.current.set(0, 0.75 + cam.current.lift * 0.45, 0)
    camera.lookAt(target.current)

    // subtle pulse for unopened chests
    const r = rig.current
    if (mood === 'glow' && phase === 'closed' && r.glow) {
      ;(r.glow.material as THREE.SpriteMaterial).opacity = 0.22 + Math.sin(state.clock.elapsedTime * 1.8) * (reducedMotion ? 0 : 0.08)
    }
    // the letter bobs gently once it has risen
    if (r.letter?.visible && phase === 'open' && !reducedMotion && !tl.current?.isActive()) {
      r.letter.position.y = 1.78 + Math.sin(state.clock.elapsedTime * 1.4) * 0.05
      r.letter.rotation.z = Math.sin(state.clock.elapsedTime * 0.9) * 0.04
    }
  })

  return null
}
