import { describe, expect, it } from 'vitest'
import { computeRStar, experience, intensity, stability } from '../../src/legacy/coefficients'
import { personas } from '../../src/legacy/fixtures/personas'

const p1 = personas.find((x) => x.id === 'p1')!.profile
const p2 = personas.find((x) => x.id === 'p2')!.profile
const p3 = personas.find((x) => x.id === 'p3')!.profile

describe('③ 折算系数(spec §4.1 公式③)', () => {
  it('p1: 强度 10.72/7.83=1.369 → 触顶 1.20', () => {
    expect(intensity(p1)).toBe(1.2)
  })

  it('p1: 体验 1.15×1.10×1.05=1.328 → 触顶 1.25', () => {
    expect(experience(p1)).toBe(1.25)
  })

  it('p2: 体验全 1.0 → 1.0', () => {
    expect(experience(p2)).toBe(1.0)
  })

  it('体验因子先各自 clamp,乘积再 clamp:0.7/0.85/0.9 → 0.85×0.90×0.95=0.727 → 触底 0.8', () => {
    expect(experience({ ...p1, leaderFactor: 1.3, teamFactor: 1.0, envFactor: 1.0 })).toBe(1.15)
    expect(experience({ ...p1, leaderFactor: 0.7, teamFactor: 0.85, envFactor: 0.9 })).toBe(0.8)
  })

  it('稳定系数:体制内 1.10 / 成熟 1.00 / 初创 0.95', () => {
    expect(stability('gov')).toBe(1.1)
    expect(stability('mature')).toBe(1.0)
    expect(stability('startup')).toBe(0.95)
  })

  it('强度下限:hYouPerDay=12.7 → 10.72/12.7=0.844 → clamp 0.85', () => {
    const longDay = { ...p1, hoursAtWork: 13.2, commuteHours: 0, slackHours: 1 }
    expect(intensity(longDay)).toBe(0.85)
  })
})

describe('④ 等价年薪 R*(spec §4.1 公式④)', () => {
  it('p1: rStarTotal ≈463200(308800×1.5),rStarCash ≈420000(280000×1.5)', () => {
    const r = computeRStar(p1)
    expect(r.coeffs).toEqual({ intensity: 1.2, experience: 1.25, stability: 1 })
    expect(r.rStarTotal).toBeCloseTo(463200, 0)
    expect(r.rStarCash).toBeCloseTo(420000, 0)
  })

  it('p2: intensity ≈1.0210,rStarCash ≈206743', () => {
    const r = computeRStar(p2)
    expect(r.coeffs.intensity).toBeCloseTo(1.021, 2)
    expect(r.rStarCash).toBeCloseTo(206743, 0)
  })

  it('p3: intensity 1.20,rStarCash 197736(149800×1.2×1.1)', () => {
    const r = computeRStar(p3)
    expect(r.coeffs.intensity).toBe(1.2)
    expect(r.rStarCash).toBeCloseTo(197736, 0)
  })
})
