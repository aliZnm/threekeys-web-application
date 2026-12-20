import type * as THREE from 'three'
import type { MutableRefObject } from 'react'

/**
 * Handles to every animatable part of a chest. TreasureChest fills it in;
 * ChestAnimationController drives it. Replacing the procedural chest with a
 * GLB model only requires filling the same handles from the loaded scene
 * (see README: "Replacing the procedural chest").
 */
export interface ChestRig {
  root: THREE.Group | null
  lid: THREE.Group | null
  lock: THREE.Group | null
  shackle: THREE.Object3D | null
  compartmentLid: THREE.Group | null
  innerLight: THREE.PointLight | null
  glow: THREE.Sprite | null
  letter: THREE.Group | null
  /** 0..1 intensity of the particles rising from the chest. */
  particleLevel: { value: number }
  /** 0..1 darkening for the "failed" mood. */
  dimLevel: { value: number }
}

export type ChestRigRef = MutableRefObject<ChestRig>

export function createRig(): ChestRig {
  return {
    root: null,
    lid: null,
    lock: null,
    shackle: null,
    compartmentLid: null,
    innerLight: null,
    glow: null,
    letter: null,
    particleLevel: { value: 0 },
    dimLevel: { value: 0 },
  }
}

/** Lid angle (radians) when fully open: tipped back past vertical. */
export const LID_OPEN_ANGLE = -1.95
