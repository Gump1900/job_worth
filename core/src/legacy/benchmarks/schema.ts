import type { Edu, ExpBand, RoleFamily } from '../../types'

/** 数据层(spec §5.1 五层注册表) */
export type Layer = 'L0' | 'L1' | 'L2' | 'L3' | 'L4'

/** 单个基准源:任何基准数字必须携带 citation(产品根基,spec 反目标) */
export interface BenchmarkSource {
  id: string
  layer: Layer
  /** 口径,如 sme_payroll / headhunter_total / calibration_prior */
  caliber: string
  /** 采样时间,如 2025-04 */
  sampled: string
  p50: number
  p90: number
  note?: string
  url: string
  /** 源数字已含学历上浮时为 true,防硕士 ×1.25 双计(计划 Task 10) */
  edu_applied?: boolean
}

export interface Momentum {
  /** 岗位量同比(+5.43 表示 +543%),源=L3 脉脉年度报告 */
  job_growth_yoy: number
  supply_demand: number
  source_id: string
}

export interface BenchmarkBucket {
  city: string
  role: RoleFamily
  isAi?: boolean
  sources: BenchmarkSource[]
  momentum?: Momentum
  /** 样本稀疏时收缩到的父桶(spec §5.2) */
  shrink_prior?: { parent: string }
  exp_multipliers: Record<ExpBand, number>
}

export interface ResolvedBucket {
  bucket: BenchmarkBucket
  /** 非精确命中(邻桶代理/全国兜底)时 true,必须打标签 */
  proxied: boolean
  label?: string
}

/** cohort 调整后的逐源分位数点(citation 随行) */
export interface CohortPoint {
  p50: number
  p90: number
  source: BenchmarkSource
}
