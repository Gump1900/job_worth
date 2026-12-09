import { describe, expect, it } from 'vitest'
import {
  H_MARKET_PER_DAY,
  annualWorkDays,
  attendanceRatio,
  hYouAnnual,
  hYouPerDay,
} from '../../src/legacy/time-ledger'
import { personas } from '../../src/legacy/fixtures/personas'

const p1 = personas.find((x) => x.id === 'p1')!.profile

describe('② 时间记账 H_you(spec §4.1 公式②)', () => {
  it('H_MARKET_PER_DAY 官方锚 = 9.72 在司 + 1.0 通勤', () => {
    expect(H_MARKET_PER_DAY).toBe(10.72)
  })

  it('p1: annualWorkDays 240.2(260−5−13−病假3×0.6=1.8)', () => {
    expect(annualWorkDays(p1)).toBeCloseTo(240.2, 2)
  })

  it('p1: 无 WFH → attendanceRatio 1,hYouPerDay 7.83(8.5+0.33−1)', () => {
    expect(attendanceRatio(p1)).toBe(1)
    expect(hYouPerDay(p1)).toBeCloseTo(7.83, 2)
  })

  it('p1: hYouAnnual = 240.2 × 7.83 ≈ 1880.77', () => {
    expect(hYouAnnual(p1)).toBeCloseTo(1880.77, 1)
  })

  it('病假 0 → 年工作日 242(不扣)', () => {
    expect(annualWorkDays({ ...p1, sickLeave: 0 })).toBeCloseTo(242, 2)
  })

  it('p2(未在 fixtures 断言,此处直算): 在司10+通勤1−0.5 → 10.5', () => {
    const p2 = personas.find((x) => x.id === 'p2')!.profile
    expect(hYouPerDay(p2)).toBe(10.5)
  })

  it('WFH 满周:到岗比 0,通勤不计,仍 >0', () => {
    const wfhFull = { ...p1, wfhDays: 5 }
    expect(attendanceRatio(wfhFull)).toBe(0)
    expect(hYouPerDay(wfhFull)).toBe(7.5)
  })

  it('WFH 超周工作天数:到岗比 clamp 到 0', () => {
    expect(attendanceRatio({ ...p1, wfhDays: 7 })).toBe(0)
  })

  it('hYouPerDay ≤ 0 抛 RangeError(防强度除零)', () => {
    expect(() => hYouPerDay({ ...p1, hoursAtWork: 1, slackHours: 4 })).toThrow(RangeError)
  })
})
