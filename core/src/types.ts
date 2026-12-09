/** 奖金以月数存储:单值为点值,区间按中点规则折算(spec §11.1 期望值口径) */
export type BonusMonths = number | { min: number; max: number }

export type OrgType = 'gov' | 'mature' | 'startup'
export type Edu = 'bachelor' | 'masters'
export type ExpBand = '0-3y' | '3-5y' | '5-10y' | '10y+'
export type Quadrant = 'printer' | 'secure' | 'potential' | 'stop-loss'
/** 6 岗位族(spec §2);AI 方向用 isAi 标记细分 */
export type RoleFamily = 'pm' | 'dev' | 'design' | 'ops' | 'marketing' | 'func'

/** 全量输入(spec §6 输入页 14 项 + persona 定值字段),字段命名以计划 Task 1 锁定为准 */
export interface Profile {
  // 钱
  monthlySalary: number
  salaryMonths: number
  bonusMonths: BonusMonths
  /** 公积金公司缴存(元/月,100% 计入真实报酬) */
  hfMonthly: number
  /** 缴费比例按百分数输入；未传公积金基数时兼容旧版月缴存额。 */
  hfBase?: number
  hfEmployeeRate?: number
  hfEmployerRate?: number
  socialBase?: number
  socialEmployeeRate?: number
  socialEmployerRate?: number
  /** 城市职工缴费规则；未设置时兼容旧公式 fixtures。 */
  contributionPolicyVersion?: string
  contributionRegion?: string
  shenzhenLocal?: boolean
  shenzhenMedicalTier?: '1' | '2'
  /** key=城市:区域:险种，手动修改按字段保存；undefined 表示自动。 */
  contributionOverrides?: Record<string, {
    base?: number; employeeRate?: number; employerRate?: number; employeeFixed?: number; employerFixed?: number
  }>
  /** 期权期望值(元/年,默认 0) */
  equityValue: number
  city: string
  roleFamily: RoleFamily
  isAi: boolean
  expBand: ExpBand
  // 时
  weeklyWorkDays: number
  wfhDays: number
  annualLeave: number
  publicHolidays: number
  sickLeave: number
  /** 在司时长(h/天) */
  hoursAtWork: number
  /** 通勤(h/天) */
  commuteHours: number
  /** 摸鱼(h/天) */
  slackHours: number
  // 人
  leaderFactor: number
  teamFactor: number
  envFactor: number
  orgType: OrgType
  edu: Edu
  age: number
  // 成长自评
  /** 可迁移性四档 1-4 */
  transferTier: 1 | 2 | 3 | 4
  /** 资产积累四档 1-4 */
  assetTier: 1 | 2 | 3 | 4
  /** fixture 直填动量分;正式流水线从基准表 momentum 实算 */
  momentumOverride?: number
}

export type MoneyInput = Pick<
  Profile,
  'monthlySalary' | 'salaryMonths' | 'bonusMonths' | 'hfMonthly' | 'equityValue'
>
export type TimeInput = Pick<
  Profile,
  | 'weeklyWorkDays'
  | 'wfhDays'
  | 'annualLeave'
  | 'publicHolidays'
  | 'sickLeave'
  | 'hoursAtWork'
  | 'commuteHours'
  | 'slackHours'
>
export type PeopleInput = Pick<
  Profile,
  'leaderFactor' | 'teamFactor' | 'envFactor' | 'orgType' | 'edu' | 'age'
>
export type GrowthInput = Pick<Profile, 'transferTier' | 'assetTier' | 'momentumOverride'>

export interface PersonaExpect {
  growthScore: number
  percentileCenter: number
  composite: number
  quadrant: Quadrant
}

export interface Persona {
  id: 'p1' | 'p2' | 'p3'
  profile: Profile
  expect: PersonaExpect
}
