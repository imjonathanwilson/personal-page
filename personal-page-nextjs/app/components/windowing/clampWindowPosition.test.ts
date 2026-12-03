import { describe, expect, it } from 'vitest'
import { clampWindowPosition } from './clampWindowPosition'

const viewport = { width: 1280, height: 800 }
const size = { width: 400, height: 300 }

describe('clampWindowPosition', () => {
  it('leaves a position that is already inside the viewport alone', () => {
    expect(clampWindowPosition({ left: 100, top: 50 }, size, viewport)).toEqual({ left: 100, top: 50 })
  })

  it('accepts a window flush against every edge', () => {
    expect(clampWindowPosition({ left: 0, top: 0 }, size, viewport)).toEqual({ left: 0, top: 0 })
    expect(clampWindowPosition({ left: 880, top: 500 }, size, viewport)).toEqual({ left: 880, top: 500 })
  })

  it('pulls a window that passed the right or bottom edge back inside', () => {
    expect(clampWindowPosition({ left: 2000, top: 2000 }, size, viewport)).toEqual({ left: 880, top: 500 })
  })

  it('pulls a window that passed the left or top edge back inside', () => {
    expect(clampWindowPosition({ left: -300, top: -40 }, size, viewport)).toEqual({ left: 0, top: 0 })
  })

  it('clamps each axis independently', () => {
    expect(clampWindowPosition({ left: 100, top: 2000 }, size, viewport)).toEqual({ left: 100, top: 500 })
    expect(clampWindowPosition({ left: -5, top: 120 }, size, viewport)).toEqual({ left: 0, top: 120 })
  })

  it('pins a window larger than the viewport to the top-left corner', () => {
    const oversized = { width: 1500, height: 900 }
    expect(clampWindowPosition({ left: 200, top: 200 }, oversized, viewport)).toEqual({ left: 0, top: 0 })
    expect(clampWindowPosition({ left: -200, top: -200 }, oversized, viewport)).toEqual({ left: 0, top: 0 })
  })
})
