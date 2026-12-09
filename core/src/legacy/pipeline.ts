import type { Profile, Quadrant } from '../types'
import { computeR } from './real-compensation'
import { computeRStar, type RStar } from './coefficients'
import { percentileInterval, type PercentileInterval } from './percentile'
import { educationYield } from './education'
import { ASSET_TIERS, TRANSFER_TIERS, growthScore, momentumScore } from './growth'
import { composite, quadrant } from './score'
import { cohortP50P90, resolveBucket } from './benchmarks'
import type { BenchmarkSource } from './benchmarks/schema'

export type SourceCitation = BenchmarkSource

export interface Result {
  /** ⑨ 综合分 0–100 */
  composite: number
  /** ⑩ 象限 */
  quadrant: Quadrant
  /** ⑤ 市场分位区间(多源 [min,max],单源单点,spec §11.3) */
  percentile: PercentileInterval & { proxied: boolean }
  /** ④ 等价年薪(总口径/现金口径,元/年) */
  rStar: { total: number; cash: number }
  /** ③ 折算系数明细(可展开审计) */
  coeffs: RStar['coeffs']
  /** ⑦ 成长分拆解 */
  growth: { score: number; momentum: number; transfer: number; asset: number }
  /** ⑥ 教育兑现率(诊断,不进分数) */
  educationYield: number
  /** ① 真实报酬瀑布(现金/公积金/期权)——key 名与 UI 展示对齐,非 R 的 rCash 原名 */
  rBreakdown: { cash: number; housingFund: number; equity: number; bonusExpected: number }
  /** 触达的全部基准源(透明度即信任) */
  citations: SourceCitation[]
}

/** 公式 v1.2 全流水线:①→⑩,公式先于 UI(spec §7) */
export function calculate(profile: Profile): Result {
  const r = computeR(profile)
  const rStar = computeRStar(profile)

  const resolved = resolveBucket(profile.city, profile.roleFamily, profile.isAi)
  const cohort = cohortP50P90(resolved.bucket, profile.expBand, profile.edu)
  const interval = percentileInterval(rStar.rStarCash, cohort)

  const momentum =
    profile.momentumOverride ??
    (resolved.bucket.momentum
      ? momentumScore(resolved.bucket.momentum.job_growth_yoy, resolved.bucket.momentum.supply_demand)
      : 50)
  const growth = growthScore(momentum, profile.transferTier, profile.assetTier)

  const compositeScore = composite(interval.center, growth, profile.age)
  const quad = quadrant(interval.center, growth)

  // Mincer 预测基线:源若已含硕士上浮(edu_applied)则除回 1.25 得本科基线
  const baseSource = resolved.bucket.sources[0]
  const baseP50 = baseSource.p50 * (baseSource.edu_applied ? 1 / 1.25 : 1)

  return {
    composite: compositeScore,
    quadrant: quad,
    percentile: { ...interval, proxied: resolved.proxied },
    rStar: { total: rStar.rStarTotal, cash: rStar.rStarCash },
    coeffs: rStar.coeffs,
    growth: {
      score: growth,
      momentum,
      transfer: TRANSFER_TIERS[profile.transferTier - 1],
      asset: ASSET_TIERS[profile.assetTier - 1],
    },
    educationYield: educationYield(profile, baseP50),
    rBreakdown: {
      cash: r.rCash,
      housingFund: r.housingFund,
      equity: r.equity,
      bonusExpected: r.bonusExpected,
    },
    citations: cohort.map((c) => c.source),
  }
}
