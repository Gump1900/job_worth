import type { Quadrant } from '../types'
import { futureWeight } from './weights'

/** 象限阈值(spec §11 审查后 75→70) */
export const QUADRANT_THRESHOLD = 70

/**
 * ⑨ 综合分 = (1−w_未来)×市场分位中心值 + w_未来×成长分(0–100)
 */
export function composite(percentileCenter: number, growthScore: number, age: number): number {
  const w = futureWeight(age)
  return (1 - w) * percentileCenter + w * growthScore
}

/**
 * ⑩ 象限 = 市场分位 ≥70 ? 高:低 × 成长分 ≥70 ? 高:低
 * 双高 🟢印钞机 ｜ 分位高×成长低 🟡落袋为安 ｜ 分位低×成长高 🔵潜力股 ｜ 双低 🔴及时止损
 */
export function quadrant(percentileCenter: number, growthScore: number): Quadrant {
  const highMarket = percentileCenter >= QUADRANT_THRESHOLD
  const highGrowth = growthScore >= QUADRANT_THRESHOLD
  if (highMarket && highGrowth) return 'printer'
  if (highMarket) return 'secure'
  if (highGrowth) return 'potential'
  return 'stop-loss'
}
