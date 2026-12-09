import type { Edu, ExpBand, RoleFamily } from '../../types'
import { EDU_UPLIFT } from '../education'
import type { BenchmarkBucket, CohortPoint, ResolvedBucket } from './schema'
import hangzhouPmAi from './data/hangzhou_pm_ai.json'
import hangzhouPm from './data/hangzhou_pm.json'
import hangzhouFunc from './data/hangzhou_func.json'
import nationalFallback from './data/national_fallback.json'

/**
 * 核心层注册表(spec §11.4):城市×岗位族(+AI 变体)。
 * v0.1 种子 4 桶;6 城×6 族正式数据编制为一次性人工阶段,不在本包范围。
 */
const REGISTRY: Record<string, BenchmarkBucket> = {
  hangzhou_pm_ai: hangzhouPmAi as BenchmarkBucket,
  hangzhou_pm: hangzhouPm as BenchmarkBucket,
  hangzhou_func: hangzhouFunc as BenchmarkBucket,
  national_fallback: nationalFallback as BenchmarkBucket,
}

const AI_PROXY = '邻桶代理'
const NATIONAL_PROXY = '全国兜底代理'

/**
 * 解析级联:① 精确 AI 变体 → ② 城市×岗位族 → ③ 同岗位族 AI 变体(其他城市,邻桶代理)
 * → ④ 全国兜底(代理)。任何非精确命中必须 proxied=true + 标签(spec §5.2 规则)。
 */
export function resolveBucket(
  city: string,
  roleFamily: RoleFamily,
  isAi: boolean,
): ResolvedBucket {
  if (isAi) {
    const exactAi = REGISTRY[`${city}_${roleFamily}_ai`]
    if (exactAi) return { bucket: exactAi, proxied: false }
  }
  const exact = REGISTRY[`${city}_${roleFamily}`]
  if (exact) return { bucket: exact, proxied: false }

  if (isAi) {
    const aiVariants = Object.keys(REGISTRY)
      .filter((k) => k.endsWith(`_${roleFamily}_ai`))
      .sort()
    if (aiVariants.length > 0) {
      return { bucket: REGISTRY[aiVariants[0]], proxied: true, label: AI_PROXY }
    }
  }
  return { bucket: REGISTRY['national_fallback'], proxied: true, label: NATIONAL_PROXY }
}

/**
 * cohort 调整:逐源应用学历上浮(仅 masters 且源未 edu_applied,防双计)与年限乘数。
 * 先 edu 后 exp(乘法可交换),citation 随行返回。
 */
export function cohortP50P90(bucket: BenchmarkBucket, expBand: ExpBand, edu: Edu): CohortPoint[] {
  const exp = bucket.exp_multipliers[expBand]
  return bucket.sources.map((source) => {
    const uplift = edu === 'masters' && !source.edu_applied ? EDU_UPLIFT.masters : 1
    return {
      p50: source.p50 * uplift * exp,
      p90: source.p90 * uplift * exp,
      source,
    }
  })
}
