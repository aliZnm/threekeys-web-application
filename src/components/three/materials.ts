import * as THREE from 'three'
import type { ChestStyle } from '../../types'
import { CHEST_PALETTES } from '../../lib/palettes'

/** Chest dimensions shared by every chest part (scene units). */
export const CHEST = {
  width: 2,
  depth: 1.3,
  height: 1.02,
  wall: 0.09,
  get lidRadius() {
    return this.depth / 2
  },
  strapX: 0.6,
} as const

function seeded(seed: number) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

const textureCache = new Map<string, THREE.Texture>()

/** Procedural wood grain with plank seams, generated once per palette. */
export function woodTexture(style: ChestStyle): THREE.Texture {
  const key = `wood-${style}`
  const cached = textureCache.get(key)
  if (cached) return cached
  const p = CHEST_PALETTES[style]
  const size = 512
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  const grad = ctx.createLinearGradient(0, 0, 0, size)
  grad.addColorStop(0, p.woodLight)
  grad.addColorStop(1, p.woodDark)
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, size, size)

  const rand = seeded(style.length * 977 + 13)
  const planks = 4
  const plankH = size / planks
  for (let pl = 0; pl < planks; pl += 1) {
    const y0 = pl * plankH
    // grain lines
    for (let i = 0; i < 26; i += 1) {
      const y = y0 + rand() * plankH
      const amp = 1 + rand() * 4
      const freq = 0.004 + rand() * 0.01
      const phase = rand() * Math.PI * 2
      ctx.strokeStyle = rand() < 0.5 ? 'rgba(0,0,0,0.16)' : 'rgba(255,240,210,0.07)'
      ctx.lineWidth = 0.6 + rand() * 1.8
      ctx.beginPath()
      for (let x = 0; x <= size; x += 8) {
        const yy = y + Math.sin(x * freq + phase) * amp + Math.sin(x * freq * 3.1) * amp * 0.3
        if (x === 0) ctx.moveTo(x, yy)
        else ctx.lineTo(x, yy)
      }
      ctx.stroke()
    }
    // a knot now and then
    if (rand() < 0.7) {
      const kx = rand() * size
      const ky = y0 + plankH * (0.3 + rand() * 0.4)
      for (let r = 10; r > 1; r -= 2.5) {
        ctx.strokeStyle = `rgba(0,0,0,${0.08 + (10 - r) * 0.02})`
        ctx.beginPath()
        ctx.ellipse(kx, ky, r * 2.2, r * 0.9, 0, 0, Math.PI * 2)
        ctx.stroke()
      }
    }
    // seam
    ctx.fillStyle = 'rgba(0,0,0,0.55)'
    ctx.fillRect(0, y0, size, 3)
    ctx.fillStyle = 'rgba(255,255,255,0.06)'
    ctx.fillRect(0, y0 + 3, size, 1)
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.anisotropy = 4
  textureCache.set(key, tex)
  return tex
}

/** Soft radial glow used for the light spilling out of the chest. */
export function glowTexture(): THREE.Texture {
  const cached = textureCache.get('glow')
  if (cached) return cached
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  g.addColorStop(0, 'rgba(255,246,214,1)')
  g.addColorStop(0.25, 'rgba(244,217,140,0.55)')
  g.addColorStop(0.6, 'rgba(212,175,55,0.12)')
  g.addColorStop(1, 'rgba(212,175,55,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  textureCache.set('glow', tex)
  return tex
}

/** Parchment letter with faint "ink" lines and a wax seal. Text is decorative: the real message is HTML. */
export function parchmentTexture(): THREE.Texture {
  const cached = textureCache.get('parchment')
  if (cached) return cached
  const w = 384
  const h = 480
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  const bg = ctx.createRadialGradient(w / 2, h * 0.4, 40, w / 2, h / 2, w * 0.8)
  bg.addColorStop(0, '#fbf2dc')
  bg.addColorStop(0.7, '#f0dfba')
  bg.addColorStop(1, '#cfae76')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, w, h)
  const rand = seeded(7)
  for (let i = 0; i < 400; i += 1) {
    ctx.fillStyle = `rgba(120,80,30,${rand() * 0.06})`
    ctx.fillRect(rand() * w, rand() * h, 2 + rand() * 6, 1 + rand() * 3)
  }
  ctx.strokeStyle = 'rgba(70,45,20,0.42)'
  ctx.lineCap = 'round'
  for (let line = 0; line < 9; line += 1) {
    const y = 80 + line * 34
    const len = line === 8 ? 140 : 250 + rand() * 40
    ctx.lineWidth = 2.2
    ctx.beginPath()
    let x = 64
    ctx.moveTo(x, y)
    while (x < 64 + len) {
      const seg = 8 + rand() * 26
      x += seg
      ctx.lineTo(x, y + (rand() - 0.5) * 3)
      if (rand() < 0.2) {
        x += 8
        ctx.moveTo(x, y)
      }
    }
    ctx.stroke()
  }
  // wax seal
  ctx.fillStyle = '#8c1d24'
  ctx.beginPath()
  ctx.arc(w / 2, h - 70, 34, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#b02a33'
  ctx.beginPath()
  ctx.arc(w / 2 - 4, h - 74, 26, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,215,160,0.55)'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.arc(w / 2 - 12, h - 74, 7, 0, Math.PI * 2)
  ctx.moveTo(w / 2 - 5, h - 74)
  ctx.lineTo(w / 2 + 14, h - 74)
  ctx.moveTo(w / 2 + 8, h - 74)
  ctx.lineTo(w / 2 + 8, h - 66)
  ctx.stroke()
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  textureCache.set('parchment', tex)
  return tex
}

/** Faint golden rune circle drawn on the platform top. */
export function runeTexture(): THREE.Texture {
  const cached = textureCache.get('runes')
  if (cached) return cached
  const size = 512
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, size, size)
  ctx.translate(size / 2, size / 2)
  ctx.strokeStyle = 'rgba(244,217,140,0.9)'
  for (const [r, wdt] of [
    [240, 3],
    [226, 1.2],
    [170, 1.5],
    [160, 0.8],
  ] as const) {
    ctx.lineWidth = wdt
    ctx.beginPath()
    ctx.arc(0, 0, r, 0, Math.PI * 2)
    ctx.stroke()
  }
  const rand = seeded(21)
  for (let i = 0; i < 36; i += 1) {
    const a = (i / 36) * Math.PI * 2
    ctx.save()
    ctx.rotate(a)
    ctx.translate(0, -198)
    ctx.lineWidth = 2
    ctx.beginPath()
    const kind = Math.floor(rand() * 4)
    if (kind === 0) {
      ctx.moveTo(-6, 8)
      ctx.lineTo(0, -8)
      ctx.lineTo(6, 8)
    } else if (kind === 1) {
      ctx.moveTo(0, -8)
      ctx.lineTo(0, 8)
      ctx.moveTo(-6, -2)
      ctx.lineTo(6, 2)
    } else if (kind === 2) {
      ctx.arc(0, 0, 6, 0, Math.PI * 1.5)
    } else {
      ctx.moveTo(-6, -8)
      ctx.lineTo(6, 8)
      ctx.moveTo(6, -8)
      ctx.lineTo(-6, 8)
    }
    ctx.stroke()
    ctx.restore()
  }
  for (let k = 0; k < 3; k += 1) {
    ctx.save()
    ctx.rotate((k / 3) * Math.PI * 2)
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.moveTo(0, -160)
    ctx.lineTo(0, -226)
    ctx.stroke()
    ctx.restore()
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  textureCache.set('runes', tex)
  return tex
}

export interface ChestMaterials {
  wood: THREE.MeshStandardMaterial
  woodInner: THREE.MeshStandardMaterial
  metal: THREE.MeshStandardMaterial
  interior: THREE.MeshStandardMaterial
  keyhole: THREE.MeshStandardMaterial
  /** Base colours, used to darken/restore for the "failed" mood. */
  base: { wood: THREE.Color; woodInner: THREE.Color; metal: THREE.Color; interior: THREE.Color }
}

/** Creates a fresh material set per chest instance so moods do not leak between chests. */
export function createChestMaterials(style: ChestStyle): ChestMaterials {
  const p = CHEST_PALETTES[style]
  const tex = woodTexture(style)
  const isMidnight = style === 'midnight'
  const wood = new THREE.MeshStandardMaterial({
    map: tex,
    color: new THREE.Color('#ffffff'),
    roughness: isMidnight ? 0.38 : 0.72,
    metalness: isMidnight ? 0.15 : 0.02,
  })
  const woodInner = new THREE.MeshStandardMaterial({ map: tex, color: new THREE.Color('#8a7a70'), roughness: 0.9 })
  const metal = new THREE.MeshStandardMaterial({
    color: new THREE.Color(p.metal),
    metalness: 0.88,
    roughness: isMidnight ? 0.26 : 0.32,
    envMapIntensity: 1.6,
  })
  const interior = new THREE.MeshStandardMaterial({ color: new THREE.Color(p.interior), roughness: 1, metalness: 0 })
  const keyhole = new THREE.MeshStandardMaterial({ color: '#120b05', roughness: 0.8 })
  return {
    wood,
    woodInner,
    metal,
    interior,
    keyhole,
    base: { wood: wood.color.clone(), woodInner: woodInner.color.clone(), metal: metal.color.clone(), interior: interior.color.clone() },
  }
}

export function disposeChestMaterials(m: ChestMaterials) {
  m.wood.dispose()
  m.woodInner.dispose()
  m.metal.dispose()
  m.interior.dispose()
  m.keyhole.dispose()
}
