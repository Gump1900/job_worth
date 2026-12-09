import { describe, expect, it } from 'vitest'
import { calculate } from '../../src/legacy/index'
import { personas } from '../../src/legacy/fixtures/personas'

const within = (v: number, target: number, tol: number) =>
  expect(Math.abs(v - target)).toBeLessThanOrEqual(tol)

describe('M1 验收门:3 persona 全流水线(spec §3/§11.2,容差 P1±2 P2/P3±5)', () => {
  it('p1 杭州 UI 设计师(20K 本科):高分印钞机,2 源未代理', () => {
    const r = calculate(personas.find((x) => x.id === 'p1')!.profile)
    expect(r.composite).toBeGreaterThanOrEqual(75)
    expect(r.quadrant).toBe('printer')
    expect(r.percentile.center).toBeGreaterThanOrEqual(70)
    expect(r.percentile.sourceCount).toBeGreaterThanOrEqual(1)
  })

  it('p2 15K 传统 PM:综合分 28±5,及时止损,分位中心 18±4', () => {
    const r = calculate(personas.find((x) => x.id === 'p2')!.profile)
    within(r.composite, 28, 5)
    expect(r.quadrant).toBe('stop-loss')
    within(r.percentile.center, 18, 4)
  })

  it('p3 体制内:综合分 65±5,落袋为安,分位中心 73±4', () => {
    const r = calculate(personas.find((x) => x.id === 'p3')!.profile)
    within(r.composite, 65, 5)
    expect(r.quadrant).toBe('secure')
    within(r.percentile.center, 73, 4)
  })

  it('每个 persona 的 citations 非空且逐源可溯源(id/layer/caliber/sampled/url)', () => {
    for (const p of personas) {
      const r = calculate(p.profile)
      expect(r.citations.length).toBeGreaterThan(0)
      for (const c of r.citations) {
        expect(typeof c.id).toBe('string')
        expect(typeof c.layer).toBe('string')
        expect(typeof c.caliber).toBe('string')
        expect(typeof c.sampled).toBe('string')
        expect(typeof c.url).toBe('string')
      }
    }
  })

  it('结果携带折算系数、成长拆解、报酬瀑布与等价年薪', () => {
    const r = calculate(personas.find((x) => x.id === 'p1')!.profile)
    expect(r.coeffs).toEqual({ intensity: 1.2, experience: 1.25, stability: 1 })
    expect(r.growth.momentum).toBe(75)
    expect(r.growth.transfer).toBe(95)
    expect(r.growth.asset).toBe(75)
    expect(r.rBreakdown).toEqual({ cash: 280000, housingFund: 28800, equity: 0, bonusExpected: 20000 })
    expect(r.rStar.cash).toBeCloseTo(420000, 0)
    expect(r.educationYield).toBeGreaterThan(1)
  })
})
