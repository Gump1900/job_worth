import type { BonusMonths, Profile } from '../types'
import { contributions } from '../contributions'

/** 奖金期望月数:区间取中点,单值按点值(spec §11.1 期望值口径) */
export function expectedBonusMonths(bonus: BonusMonths): number {
  return typeof bonus === 'number' ? bonus : (bonus.min + bonus.max) / 2
}

export interface R {
  /** 真实报酬 = 现金 + 公积金 + 期权(元/年) */
  rTotal: number
  /** 现金口径:月薪×薪数 + 奖金期望(分位对比用,spec §4.1 ④) */
  rCash: number
  housingFund: number
  equity: number
  bonusExpected: number
}

/** ① 真实报酬 R:月薪×薪数 + 奖金×期望系数 + 公积金公司缴存(100% 计入)+ 期权期望值(默认 0) */
export function computeR(p: Profile): R {
  const bonusExpected = expectedBonusMonths(p.bonusMonths) * p.monthlySalary
  const rCash = p.monthlySalary * p.salaryMonths + bonusExpected
  const housingFund = contributions(p).housingEmployer * 12
  const equity = p.equityValue
  return { rTotal: rCash + housingFund + equity, rCash, housingFund, equity, bonusExpected }
}
