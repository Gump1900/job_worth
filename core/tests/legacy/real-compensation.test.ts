import { describe, expect, it } from 'vitest'
import { computeR } from '../../src/legacy/real-compensation'
import { personas } from '../../src/legacy/fixtures/personas'

const p1 = personas.find((x) => x.id === 'p1')!.profile
const p2 = personas.find((x) => x.id === 'p2')!.profile
const p3 = personas.find((x) => x.id === 'p3')!.profile

describe('① 真实报酬 R(spec §4.1 公式①)', () => {
  it('p1: rTotal 308800, rCash 280000, housingFund 28800, equity 0', () => {
    const r = computeR(p1)
    expect(r.rTotal).toBe(308800)
    expect(r.rCash).toBe(280000)
    expect(r.housingFund).toBe(28800)
    expect(r.equity).toBe(0)
    expect(r.bonusExpected).toBe(20000)
  })

  it('p2: rCash 202500(15k×13 + 0.5×15k)', () => {
    const r = computeR(p2)
    expect(r.rCash).toBe(202500)
    expect(r.bonusExpected).toBe(7500)
  })

  it('p3: rCash 149800(10.7k×14,奖金 0)', () => {
    const r = computeR(p3)
    expect(r.rCash).toBe(149800)
    expect(r.bonusExpected).toBe(0)
  })

  it('bonus 区间取中点:{min:1,max:2} 月 × 月薪 20000 → 30000', () => {
    const r = computeR({ ...p1, monthlySalary: 20000, bonusMonths: { min: 1, max: 2 } })
    expect(r.bonusExpected).toBe(30000)
  })

  it('bonus 单值按点值:1.5 月 × 月薪 20000 → 30000', () => {
    const r = computeR({ ...p1, monthlySalary: 20000, bonusMonths: 1.5 })
    expect(r.bonusExpected).toBe(30000)
  })
})
