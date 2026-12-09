import { describe, expect, it } from 'vitest'
import {
  ASSET_TIERS,
  TRANSFER_TIERS,
  growthScore,
  momentumScore,
  sat,
} from '../../src/legacy/growth'

describe('⑦ 成长分(spec §4.1 公式⑦ + §11.1 常量)', () => {
  it('sat:0.5 + x/(2k),clamp 0–1', () => {
    expect(sat(0, 2)).toBe(0.5)
    expect(sat(2, 2)).toBe(1)
    expect(sat(5.43, 2)).toBe(1)
    expect(sat(-2, 2)).toBe(0)
  })

  it('momentumScore(5.43, 2.23) ≈ 90(AI PM 脉脉 2025 实测定标锚)', () => {
    expect(momentumScore(5.43, 2.23)).toBeCloseTo(90, 1)
  })

  it('momentumScore(0, 2.23) ≈ 75(y≈0 项减半,供需项同锚)', () => {
    expect(momentumScore(0, 2.23)).toBeCloseTo(75, 1)
  })

  it('四档映射常量与 spec §11.1 逐项一致', () => {
    expect(TRANSFER_TIERS).toEqual([40, 60, 80, 95])
    expect(ASSET_TIERS).toEqual([30, 55, 75, 90])
  })

  it('growthScore(90, 4, 3) = 88.5(P1:0.5×90+0.3×95+0.2×75)', () => {
    expect(growthScore(90, 4, 3)).toBe(88.5)
  })

  it('growthScore(50, 2, 2) = 54(P2)', () => {
    expect(growthScore(50, 2, 2)).toBe(54)
  })

  it('growthScore(40, 2, 2) = 49(P3)', () => {
    expect(growthScore(40, 2, 2)).toBe(49)
  })
})
