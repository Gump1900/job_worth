import { describe, expect, it } from 'vitest'
import { personas } from '../../src/legacy/fixtures/personas'

describe('persona fixtures (spec §11.2)', () => {
  it('has exactly 3 personas', () => {
    expect(personas).toHaveLength(3)
  })

  it('p1 杭州 UI 设计师(20K 本科) 字段逐项一致', () => {
    const p = personas.find((x) => x.id === 'p1')!.profile
    expect(p).toMatchObject({
      monthlySalary: 20000,
      salaryMonths: 13,
      bonusMonths: 1,
      hfMonthly: 2400,
      equityValue: 0,
      weeklyWorkDays: 5,
      wfhDays: 0,
      annualLeave: 5,
      publicHolidays: 13,
      sickLeave: 3,
      hoursAtWork: 8.5,
      commuteHours: 0.33,
      slackHours: 2,
      leaderFactor: 1.15,
      teamFactor: 1.1,
      envFactor: 1.05,
      orgType: 'mature',
      edu: 'bachelor',
      age: 29,
      city: 'hangzhou',
      roleFamily: 'design',
      isAi: false,
      expBand: '3-5y',
      transferTier: 4,
      assetTier: 3,
      momentumOverride: 75,
    })
  })

  it('p2 15K 传统 PM 字段与 spec §11.2 逐项一致(未给字段用默认)', () => {
    const p = personas.find((x) => x.id === 'p2')!.profile
    expect(p).toMatchObject({
      monthlySalary: 15000,
      salaryMonths: 13,
      bonusMonths: 0.5,
      hfMonthly: 1800,
      equityValue: 0,
      weeklyWorkDays: 5,
      wfhDays: 0,
      annualLeave: 5,
      publicHolidays: 13,
      sickLeave: 3,
      hoursAtWork: 10,
      commuteHours: 1,
      slackHours: 1,
      leaderFactor: 1.0,
      teamFactor: 1.0,
      envFactor: 1.0,
      orgType: 'mature',
      edu: 'bachelor',
      age: 28,
      city: 'hangzhou',
      roleFamily: 'pm',
      isAi: false,
      expBand: '3-5y',
      transferTier: 2,
      assetTier: 2,
      momentumOverride: 50,
    })
  })

  it('p3 体制内职能 字段与 spec §11.2 逐项一致(现金 15w ≈ 10.7k×14)', () => {
    const p = personas.find((x) => x.id === 'p3')!.profile
    expect(p).toMatchObject({
      monthlySalary: 10700,
      salaryMonths: 14,
      bonusMonths: 0,
      hfMonthly: 1330,
      equityValue: 0,
      weeklyWorkDays: 5,
      wfhDays: 0,
      annualLeave: 5,
      publicHolidays: 13,
      sickLeave: 3,
      hoursAtWork: 8,
      commuteHours: 0.5,
      slackHours: 2,
      leaderFactor: 1.0,
      teamFactor: 1.0,
      envFactor: 1.0,
      orgType: 'gov',
      edu: 'bachelor',
      age: 30,
      city: 'hangzhou',
      roleFamily: 'func',
      isAi: false,
      expBand: '3-5y',
      transferTier: 2,
      assetTier: 2,
      momentumOverride: 40,
    })
  })

  it('expect 值为计划重算值(§11.1 常量精确推导)', () => {
    expect(personas.find((x) => x.id === 'p1')!.expect).toEqual({
      growthScore: 81,
      percentileCenter: 80,
      composite: 82,
      quadrant: 'printer',
    })
    expect(personas.find((x) => x.id === 'p2')!.expect).toEqual({
      growthScore: 54,
      percentileCenter: 18,
      composite: 32,
      quadrant: 'stop-loss',
    })
    expect(personas.find((x) => x.id === 'p3')!.expect).toEqual({
      growthScore: 49,
      percentileCenter: 73,
      composite: 63.9,
      quadrant: 'secure',
    })
  })
})
