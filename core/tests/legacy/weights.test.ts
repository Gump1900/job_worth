import { describe, expect, it } from 'vitest'
import { WEIGHT_TABLE, futureWeight } from '../../src/legacy/weights'

describe('⑧ 年龄自适应权重(spec §4.1 公式⑧,收入流久期推导)', () => {
  it('权重表锚点与 spec 逐项一致', () => {
    expect(WEIGHT_TABLE).toEqual([
      [25, 0.45],
      [33, 0.34],
      [35, 0.32],
      [45, 0.15],
      [55, 0.03],
    ])
  })

  it('锚点精确命中', () => {
    expect(futureWeight(25)).toBeCloseTo(0.45, 6)
    expect(futureWeight(33)).toBeCloseTo(0.34, 6)
    expect(futureWeight(35)).toBeCloseTo(0.32, 6)
    expect(futureWeight(55)).toBeCloseTo(0.03, 6)
  })

  it('分段线性插值:P2 年龄 28 → 0.40875,P3 年龄 30 → 0.38125,中点 29 → 0.395', () => {
    expect(futureWeight(28)).toBeCloseTo(0.40875, 6)
    expect(futureWeight(30)).toBeCloseTo(0.38125, 6)
    expect(futureWeight(29)).toBeCloseTo(0.395, 6)
  })

  it('端点外 clamp:<25 → 0.45,>55 → 0.03', () => {
    expect(futureWeight(20)).toBe(0.45)
    expect(futureWeight(60)).toBe(0.03)
  })
})
