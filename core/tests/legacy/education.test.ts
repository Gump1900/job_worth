import { describe, expect, it } from 'vitest'
import { EDU_UPLIFT, educationYield, mincerMedian } from '../../src/legacy/education'
import { personas } from '../../src/legacy/fixtures/personas'

const p1 = personas.find((x) => x.id === 'p1')!.profile

describe('⑥ 教育兑现率(spec §4.1 公式⑥,诊断展示不进分数)', () => {
  it('EDU_UPLIFT 常量:本科 1,硕士 1.25(Mincer 10%/年 × 2.5 年,先验)', () => {
    expect(EDU_UPLIFT).toEqual({ bachelor: 1, masters: 1.25 })
  })

  it('mincerMedian(289600, masters) = 362000', () => {
    expect(mincerMedian(289600, 'masters')).toBeCloseTo(362000, 0)
  })

  it('mincerMedian(289600, bachelor) = 289600(×1)', () => {
    expect(mincerMedian(289600, 'bachelor')).toBe(289600)
  })

  it('p1: educationYield ≈ 1.07(308800 ÷ 289600)', () => {
    expect(educationYield(p1, 289600)).toBeCloseTo(1.07, 2)
  })
})
