import { describe, expect, it } from 'vitest'
import { BOBBIN_SIZE, placeBobbin, TRAIL_WIDTH } from './trail.ts'

describe('placeBobbin', () => {
  it('keeps Bobbin on the trail beside every lamp', () => {
    for (let x = 40; x <= TRAIL_WIDTH - 40; x++) {
      const { left } = placeBobbin(x, false)
      expect(x + left, `lamp at ${x}`).toBeGreaterThanOrEqual(0)
      expect(x + left + BOBBIN_SIZE, `lamp at ${x}`).toBeLessThanOrEqual(TRAIL_WIDTH)
    }
    expect(TRAIL_WIDTH / 2 + placeBobbin(TRAIL_WIDTH / 2, true).left).toBeGreaterThanOrEqual(0)
  })
  it('never covers the lamp: beside it, or lower when there is no room', () => {
    expect(placeBobbin(166, false)).toEqual({ left: 42, top: -40 })
    expect(placeBobbin(132, false)).toEqual({ left: -112, top: -40 })
    expect(placeBobbin(244, false)).toEqual({ left: 2, top: 34 })
    expect(placeBobbin(88, false)).toEqual({ left: -88, top: 34 })
  })
})
