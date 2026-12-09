import {
  CONTRIBUTION_POLICIES,
  DIMENSIONS,
  INDUSTRIES,
  POLICY_VERSION,
  WEIGHT_PRESETS,
  contributions,
  defaultJob,
  defaultScenario,
  emptyStateAnswers,
  payrollMonthlySalary,
  type GoalPresetId,
  type JobInput,
  type MonthlyFees,
  type Profile,
  type Scenario,
  type StateAnswers,
} from '../core/src/index'
import { defaultCompareState, type CompareUiState } from './compare-panel'

export const STORAGE_KEY = 'job-worth-state'
const LEGACY_STORAGE_KEY = 'job-worth-v2'

export const CITY_OPTIONS: [string, string][] = [
  ...['hangzhou', 'beijing', 'shanghai', 'shenzhen', 'guangzhou', 'chengdu', 'nanjing', 'suzhou', 'wuhan', 'xian'].map(
    (id) => [id, CONTRIBUTION_POLICIES[id].name] as [string, string],
  ),
  ['other', '其他城市'],
]

export const EDUCATION_OPTIONS: [string, string][] = [
  ['', '暂不填写'],
  ['初中及以下', '初中及以下'],
  ['高中 / 中专 / 技校', '高中 / 中专 / 技校'],
  ['专科', '专科'],
  ['本科', '本科'],
  ['硕士', '硕士'],
  ['博士', '博士'],
]

export interface AppState {
  job: JobInput
  feePrefs: Partial<Profile>
  otherFees: MonthlyFees
  /** 选中的官方市场参考 key：salary:<ds>:<row> 或 ref:<source>:<record> */
  selectedMarketKey?: string | null
  scenario: Scenario
  compare: CompareUiState
  example?: string
}

export function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
}

export function yuan(n: number | null): string {
  return n === null ? '待补充' : n.toLocaleString('zh-CN', { maximumFractionDigits: 0 })
}

export function wan(n: number | null): string {
  return n === null ? '待补充' : `${(n / 10000).toFixed(1)} 万元`
}

export function industryLabel(code: string): string {
  return INDUSTRIES.find((i) => i[0] === code)?.[1] ?? code.replace(/^custom:/, '')
}

export function createInitialState(): AppState {
  return {
    job: { ...defaultJob(), stateAnswers: emptyStateAnswers() },
    feePrefs: { contributionOverrides: {}, contributionRegion: 'main', shenzhenLocal: false, shenzhenMedicalTier: '1' },
    otherFees: { employee: null, housingEmployer: null, socialEmployer: null },
    selectedMarketKey: null,
    scenario: defaultScenario(),
    compare: defaultCompareState(),
  }
}

export function loadState(): AppState {
  const base = createInitialState()
  try {
    const raw = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(LEGACY_STORAGE_KEY)
    if (!raw) return base
    const parsed = JSON.parse(raw)
    if (!parsed?.job) return base
    const job: JobInput = {
      ...base.job,
      ...parsed.job,
      weights: { ...base.job.weights, ...(parsed.job.weights ?? {}) },
      stateAnswers: { ...emptyStateAnswers(), ...(parsed.job.stateAnswers ?? {}) },
      riskFlags: Array.isArray(parsed.job.riskFlags) ? parsed.job.riskFlags : [],
    }
    return {
      ...base,
      ...parsed,
      job,
      feePrefs: { ...base.feePrefs, ...(parsed.feePrefs ?? {}) },
      otherFees: { ...base.otherFees, ...(parsed.otherFees ?? {}) },
      scenario: { ...base.scenario, ...(parsed.scenario ?? {}) },
      compare: parsed.compare ?? base.compare,
    }
  } catch {
    return base
  }
}

export function saveState(state: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // 隐私模式或存储满时静默降级
  }
}

export function clearStoredState(): void {
  try {
    localStorage.removeItem(STORAGE_KEY)
    localStorage.removeItem(LEGACY_STORAGE_KEY)
  } catch {
    // ignore
  }
}

export function detectGoalPreset(job: JobInput): GoalPresetId | 'custom' {
  const hit = (Object.entries(WEIGHT_PRESETS) as Array<[GoalPresetId, (typeof WEIGHT_PRESETS)[GoalPresetId]]>).find(
    ([, preset]) => DIMENSIONS.every((d) => preset.weights[d] === job.weights[d]),
  )
  return hit ? hit[0] : 'custom'
}

const BASE_FEE_PROFILE: Profile = {
  monthlySalary: 0,
  salaryMonths: 12,
  bonusMonths: 0,
  hfMonthly: 0,
  equityValue: 0,
  city: 'hangzhou',
  roleFamily: 'func',
  isAi: false,
  expBand: '3-5y',
  weeklyWorkDays: 5,
  wfhDays: 0,
  annualLeave: 5,
  publicHolidays: 13,
  sickLeave: 0,
  hoursAtWork: 8,
  commuteHours: 1,
  slackHours: 0,
  leaderFactor: 1,
  teamFactor: 1,
  envFactor: 1,
  orgType: 'mature',
  edu: 'bachelor',
  age: 28,
  transferTier: 2,
  assetTier: 2,
}

export function feeProfile(state: AppState): Profile {
  return {
    ...BASE_FEE_PROFILE,
    ...state.feePrefs,
    socialBase: state.feePrefs.socialBase,
    city: state.job.city,
    monthlySalary: payrollMonthlySalary(state.job),
    contributionPolicyVersion: POLICY_VERSION,
  }
}

export function manualFeesNeeded(job: JobInput): boolean {
  return job.city === 'other' || ['freelance', 'self-employed'].includes(job.employment)
}

export function currentFees(state: AppState): MonthlyFees {
  if (manualFeesNeeded(state.job)) return state.otherFees
  if (payrollMonthlySalary(state.job) <= 0) return { employee: null, housingEmployer: null, socialEmployer: null }
  const f = contributions(feeProfile(state))
  return {
    employee: f.socialEmployee + f.housingEmployee,
    housingEmployer: f.housingEmployer,
    socialEmployer: f.socialEmployer,
  }
}

export interface ExamplePreset {
  id: string
  label: string
  job: Partial<JobInput> & { stateAnswers?: Partial<StateAnswers> }
}

export const EXAMPLE_PRESETS: readonly ExamplePreset[] = [
  {
    id: 'ui',
    label: 'UI 设计师',
    job: {
      city: 'hangzhou',
      industry: 'I',
      jobTitle: '设计师',
      education: '本科',
      totalExperienceYears: 4,
      unitNature: 'private',
      employment: 'direct',
      monthlySalary: 20000,
      salaryMonths: 13,
      weeklyWorkDays: 5,
      hoursAtWork: 9,
      commuteMinutes: 45,
      stateAnswers: { income: 2, time: 2, wellbeing: 1, security: 2, growth: 2 },
    },
  },
  {
    id: 'software',
    label: '软件工程师',
    job: {
      city: 'hangzhou',
      industry: 'I',
      jobTitle: '软件工程师',
      education: '本科',
      totalExperienceYears: 5,
      unitNature: 'private',
      employment: 'direct',
      monthlySalary: 25000,
      salaryMonths: 14,
      weeklyWorkDays: 5,
      hoursAtWork: 9.5,
      commuteMinutes: 50,
      stateAnswers: { income: 2, time: 1, wellbeing: 1, security: 1, growth: 2 },
    },
  },
  {
    id: 'nurse',
    label: '护士',
    job: {
      city: 'shenzhen',
      industry: 'Q',
      jobTitle: '护士',
      education: '本科',
      totalExperienceYears: 4,
      unitNature: 'public-institution',
      employment: 'direct',
      monthlySalary: 11000,
      scheduleMode: 'weekly',
      weeklyPresenceHours: 44,
      weeklyWorkDays: 5,
      commuteMinutes: 40,
      stateAnswers: { income: 2, time: 1, wellbeing: 1, security: 2, growth: 1 },
    },
  },
  {
    id: 'technician',
    label: '数控技工',
    job: {
      city: 'guangzhou',
      industry: 'C',
      jobTitle: '数控技工',
      education: '专科',
      totalExperienceYears: 6,
      unitNature: 'private',
      employment: 'direct',
      monthlySalary: 9500,
      weeklyWorkDays: 6,
      hoursAtWork: 9,
      commuteMinutes: 30,
      stateAnswers: { income: 1, time: 2, wellbeing: 1, security: 2, growth: 1 },
    },
  },
  {
    id: 'teacher',
    label: '教师',
    job: {
      city: 'hangzhou',
      industry: 'P',
      jobTitle: '教师',
      education: '硕士',
      totalExperienceYears: 3,
      unitNature: 'public-institution',
      employment: 'public-post',
      monthlySalary: 9000,
      weeklyWorkDays: 5,
      hoursAtWork: 8,
      commuteMinutes: 30,
      offHoursPerWeek: 5,
      stateAnswers: { income: 1, time: 2, wellbeing: 1, security: 2, growth: 1 },
    },
  },
  {
    id: 'sales',
    label: '销售顾问',
    job: {
      city: 'shanghai',
      industry: 'F',
      jobTitle: '销售顾问',
      education: '本科',
      totalExperienceYears: 4,
      unitNature: 'private',
      employment: 'direct',
      payMode: 'variable',
      monthlySalary: 16000,
      weeklyWorkDays: 5.5,
      hoursAtWork: 9,
      commuteMinutes: 60,
      stateAnswers: { income: 2, time: 1, wellbeing: 1, security: 1, growth: 1 },
    },
  },
  {
    id: 'office',
    label: '企业财务',
    job: {
      city: 'nanjing',
      industry: 'C',
      jobTitle: '企业财务',
      education: '本科',
      totalExperienceYears: 6,
      unitNature: 'local-soe',
      employment: 'direct',
      monthlySalary: 11000,
      weeklyWorkDays: 5,
      hoursAtWork: 8,
      commuteMinutes: 50,
      stateAnswers: { income: 2, time: 3, wellbeing: 2, security: 2, growth: 1 },
    },
  },
]

export function applyExample(id: string): AppState {
  const preset = EXAMPLE_PRESETS.find((e) => e.id === id)
  const next = createInitialState()
  if (!preset) return next
  next.example = id
  next.job = {
    ...next.job,
    ...preset.job,
    stateAnswers: { ...emptyStateAnswers(), ...(preset.job.stateAnswers ?? {}) },
  }
  return next
}
