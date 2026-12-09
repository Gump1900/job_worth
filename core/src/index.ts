/** 职得核心引擎公开入口：账本、评分与标签、市场参照、缴费政策。历史归档见 ./legacy（只读）。 */
export * from './v2/model'
export * from './v2/scoring'
export * from './v2/analysis'
export * from './v2/taxonomy'
export * from './v2/salary-reference'
export * from './v2/background-reference'
export * from './v2/market-match'
export * from './v2/income-review'
export * from './v2/occupations'
export * from './v2/compare'
export { contributions } from './contributions'
export { policyContributions, resolveContributionRows, overrideKey } from './contributions/policy'
export type { OverrideField } from './contributions/policy'
export {
  CONTRIBUTION_POLICIES,
  getContributionPolicy,
  POLICY_VERSION,
  POLICY_REVIEWED,
} from './policies/contribution-policies'
export type {
  CityContributionPolicy,
  ContributionRule,
  PolicySource,
} from './policies/contribution-policies'
export type {
  Profile,
  BonusMonths,
  OrgType,
  Edu,
  ExpBand,
  Quadrant,
  RoleFamily,
} from './types'
