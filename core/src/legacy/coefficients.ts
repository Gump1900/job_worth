import type { OrgType, Profile } from '../types'
import { computeR } from './real-compensation'
import { H_MARKET_PER_DAY, hYouPerDay } from './time-ledger'

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x))

/** 强度修正 = clamp(H_market/H_you, 0.85, 1.20),按天口径 */
export function intensity(p: Profile): number {
  return clamp(H_MARKET_PER_DAY / hYouPerDay(p), 0.85, 1.2)
}

/** 体验系数:领导 [0.85,1.15] × 团队 [0.90,1.10] × 环境 [0.95,1.05],乘积再 clamp [0.8,1.25] */
export function experience(p: Profile): number {
  const leader = clamp(p.leaderFactor, 0.85, 1.15)
  const team = clamp(p.teamFactor, 0.9, 1.1)
  const env = clamp(p.envFactor, 0.95, 1.05)
  return clamp(leader * team * env, 0.8, 1.25)
}

/** 稳定系数:体制内/央企 1.10 ｜ 外企/成熟 1.00 ｜ 初创/高风险 0.95 */
export function stability(orgType: OrgType): number {
  if (orgType === 'gov') return 1.1
  if (orgType === 'startup') return 0.95
  return 1.0
}

export interface RStar {
  rStarTotal: number
  /** 分位对比口径:剔除公积金/期权(spec §4.1 ④) */
  rStarCash: number
  coeffs: { intensity: number; experience: number; stability: number }
}

/** ④ 等价年薪 R* = R × 强度 × 体验 × 稳定(总口径与现金口径同乘) */
export function computeRStar(p: Profile): RStar {
  const coeffs = {
    intensity: intensity(p),
    experience: experience(p),
    stability: stability(p.orgType),
  }
  const { rTotal, rCash } = computeR(p)
  const factor = coeffs.intensity * coeffs.experience * coeffs.stability
  return { rStarTotal: rTotal * factor, rStarCash: rCash * factor, coeffs }
}
