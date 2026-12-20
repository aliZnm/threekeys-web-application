import type { ChestStyle } from '../types'

/** Colour sets for the three chest designs (shared by SVG and 3D chests). */
export interface ChestPalette {
  woodLight: string
  woodDark: string
  plank: string
  metal: string
  metalLight: string
  metalDark: string
  interior: string
  glow: string
}

export const CHEST_PALETTES: Record<ChestStyle, ChestPalette> = {
  classic: {
    woodLight: '#93602f',
    woodDark: '#552f14',
    plank: '#3a200c',
    metal: '#d4af37',
    metalLight: '#f4d98c',
    metalDark: '#8f6d17',
    interior: '#3b0f1f',
    glow: '#f4d98c',
  },
  royal: {
    woodLight: '#5b3490',
    woodDark: '#2a1550',
    plank: '#190a33',
    metal: '#d4af37',
    metalLight: '#f8e2a0',
    metalDark: '#8f6d17',
    interior: '#170828',
    glow: '#e9c8ff',
  },
  midnight: {
    woodLight: '#30333f',
    woodDark: '#111219',
    plank: '#050609',
    metal: '#c8ccd6',
    metalLight: '#f2f4f8',
    metalDark: '#6c7383',
    interior: '#0a1530',
    glow: '#bcd4ff',
  },
}
