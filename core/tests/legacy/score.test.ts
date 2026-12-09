import { describe, expect, it } from 'vitest'
import { QUADRANT_THRESHOLD, composite, quadrant } from '../../src/legacy/score'

describe('⑨ 综合分(spec §4.1 公式⑨)', () => {
  it('P1: composite(85.2, 88.5, 33) ≈ 86.3(0.66×85.2 + 0.34×88.5)', () => {
    expect(composite(85.2, 88.5, 33)).toBeCloseTo(86.3, 1)
  })

  it('P3: composite(73, 49, 30) = 63.85(0.61875×73 + 0.38125×49)', () => {
    expect(composite(73, 49, 30)).toBeCloseTo(63.85, 2)
  })
})

describe('⑩ 象限(spec §4.1 公式⑩,阈值 70/70)', () => {
  it('QUADRANT_THRESHOLD = 70(审查后 75→70)', () => {
    expect(QUADRANT_THRESHOLD).toBe(70)
  })

  it('四象限映射', () => {
    expect(quadrant(85, 88)).toBe('printer')
    expect(quadrant(73, 49)).toBe('secure')
    expect(quadrant(50, 80)).toBe('potential')
    expect(quadrant(18, 54)).toBe('stop-loss')
  })

  it('阈值边界含 70 本身', () => {
    expect(quadrant(70, 70)).toBe('printer')
    expect(quadrant(69.9, 70)).toBe('potential')
    expect(quadrant(70, 69.9)).toBe('secure')
  })
})
