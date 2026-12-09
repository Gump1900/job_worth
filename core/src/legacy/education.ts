import type { Edu, Profile } from '../types'
import { computeR } from './real-compensation'

/** 教育回报上浮(先验:Mincer 文献 10%/年,硕士 ≈2.5 年 → 1.10^2.5≈1.27 取整 1.25;spec §11.1) */
export const EDU_UPLIFT: Record<Edu, number> = {
  bachelor: 1,
  masters: 1.25,
}

/** 同条件 Mincer 预测中位:基准桶(本科)p50 × 学历上浮 */
export function mincerMedian(baseP50: number, edu: Edu): number {
  return baseP50 * EDU_UPLIFT[edu]
}

/** 教育兑现率 = 实际 R ÷ 同条件 Mincer 预测中位(诊断展示,不进综合分) */
export function educationYield(p: Profile, baseP50: number): number {
  return computeR(p).rTotal / mincerMedian(baseP50, p.edu)
}
