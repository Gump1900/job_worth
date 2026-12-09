/** @job-worth/core — 公式 v1.2 纯函数包(与 UI 解耦,公式先于 UI,spec §7) */
export { calculate } from './pipeline'
export type { Result, SourceCitation } from './pipeline'

export { computeR, expectedBonusMonths } from './real-compensation'
export type { R } from './real-compensation'
export { H_MARKET_PER_DAY, annualWorkDays, attendanceRatio, hYouPerDay, hYouAnnual } from './time-ledger'
export { computeRStar, intensity, experience, stability } from './coefficients'
export type { RStar } from './coefficients'
export { Z90, fitLognormal, percentileOf, percentileInterval } from './percentile'
export type { LognormalFit, SourceInput, PercentileInterval } from './percentile'
export { EDU_UPLIFT, mincerMedian, educationYield } from './education'
export { sat, momentumScore, growthScore, TRANSFER_TIERS, ASSET_TIERS } from './growth'
export { futureWeight, WEIGHT_TABLE } from './weights'
export { composite, quadrant, QUADRANT_THRESHOLD } from './score'
export { resolveBucket, cohortP50P90 } from './benchmarks'
export type { BenchmarkBucket, BenchmarkSource, Layer, Momentum, ResolvedBucket, CohortPoint } from './benchmarks/schema'

export { personas } from './fixtures/personas'
export type {
  Profile,
  Persona,
  PersonaExpect,
  BonusMonths,
  OrgType,
  Edu,
  ExpBand,
  Quadrant,
  RoleFamily,
  MoneyInput,
  TimeInput,
  PeopleInput,
  GrowthInput,
} from '../types'
