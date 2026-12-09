import type { Profile } from '../types'

/**
 * 饱和函数:sat(x, k) = clamp(0.5 + x/(2k), 0, 1),把 [-k, +k] 线性映射到 [0, 1]。
 * 定义以 AI PM 脉脉 2025 实测定标锚 90 反推(50+30×1+20×0.499=89.97≈90,spec §11.1)。
 * 注:spec §11.1「全体新经济 ≈50」与其自身公式不自洽(sat(0,2)=0.5 → 50+15+10=75),
 * 按「AI PM 定标锚优先」处理 —— 见计划 Task 7 裁定。
 */
export function sat(x: number, k: number): number {
  return Math.min(1, Math.max(0, 0.5 + x / (2 * k)))
}

/**
 * 方向动量分(spec §11.1):50 + 30×sat(岗位量同比, ±2) + 20×sat((1/供需比 − 0.45)/0.55, ±1)
 * 源:L3 脉脉年度人才迁徙报告(job_growth_yoy、supply_demand 字段)
 */
export function momentumScore(growthYoy: number, supplyDemand: number): number {
  return (
    50 +
    30 * sat(growthYoy, 2) +
    20 * sat((1 / supplyDemand - 0.45) / 0.55, 1)
  )
}

/** 可迁移性四档(displaced worker 文献定序,种子值):行业绑定/岗位绑定/跨行业/通用资产 */
export const TRANSFER_TIERS = [40, 60, 80, 95] as const
/** 资产积累四档:纯卖时间/在积累/有作品/有复利 */
export const ASSET_TIERS = [30, 55, 75, 90] as const

/** ⑦ 成长分 = 0.5×动量 + 0.3×可迁移 + 0.2×资产(期权期望不在成长分,防双计费) */
export function growthScore(
  momentum: number,
  transferTier: Profile['transferTier'],
  assetTier: Profile['assetTier'],
): number {
  return (
    0.5 * momentum +
    0.3 * TRANSFER_TIERS[transferTier - 1] +
    0.2 * ASSET_TIERS[assetTier - 1]
  )
}
