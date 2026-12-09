export const DIMENSIONS = ['income', 'time', 'wellbeing', 'security', 'growth'] as const
export type Dimension = typeof DIMENSIONS[number]
export const DIMENSION_LABELS: Record<Dimension, string> = {
  income: '收入回报',
  time: '时间自主',
  wellbeing: '精力消耗',
  security: '兑现与稳定',
  growth: '成长与退路',
}

/** 现行 5 道具体状态选择题（按事实状态对号入座，取代抽象 Likert 打分） */
export interface StateQuestion {
  id: Dimension
  label: string
  prompt: string
  options: readonly { label: string; score: number }[]
}

export const STATE_QUESTIONS: readonly StateQuestion[] = [
  {
    id: 'income',
    label: '收入覆盖',
    prompt: '这笔收入对当下生活的覆盖度？',
    options: [
      { label: '捉襟见肘，经常不够花', score: 0 },
      { label: '勉强覆盖开销，攒不下钱', score: 33 },
      { label: '覆盖后有一定结余或储蓄', score: 67 },
      { label: '明显超出基本需求，结余充足', score: 100 },
    ],
  },
  {
    id: 'time',
    label: '时间边界',
    prompt: '下班和休息日，工作外时间能真正归自己吗？',
    options: [
      { label: '几乎随时待命，很难安排私人生活', score: 0 },
      { label: '经常下班或周末被临时叫去处理事情', score: 33 },
      { label: '偶尔有临时消息，基本不影响生活', score: 67 },
      { label: '下班基本断联，假期很少被打扰', score: 100 },
    ],
  },
  {
    id: 'wellbeing',
    label: '精力消耗',
    prompt: '过去几周，下班后的精力恢复情况？',
    options: [
      { label: '长期疲惫、焦虑，或已影响睡眠与状态', score: 0 },
      { label: '时常觉得累，需要周末专门补觉回血', score: 50 },
      { label: '多数时候睡一觉能缓过来，精力正常', score: 100 },
    ],
  },
  {
    id: 'security',
    label: '兑现与稳定',
    prompt: '报酬发放和未来一年的岗位预期？',
    options: [
      { label: '有过拖欠/克扣，或裁员降薪风险很近', score: 0 },
      { label: '工资准时，但奖金浮动或隐约有变动风险', score: 50 },
      { label: '按时足额发薪，业务和岗位一年内可预期', score: 100 },
    ],
  },
  {
    id: 'growth',
    label: '成长与退路',
    prompt: '继续做下去，对下一份工作的帮助？',
    options: [
      { label: '高度重复打杂，长期干反而更难跳槽', score: 0 },
      { label: '有一定日常熟练度积累，但提升有限', score: 50 },
      { label: '在攒硬技能或核心履历，越干越值钱', score: 100 },
    ],
  },
] as const

export type StateAnswers = Record<Dimension, number | null>

export function emptyStateAnswers(): StateAnswers {
  return { income: null, time: null, wellbeing: null, security: null, growth: null }
}

/** 兼容旧单测保留的二维题目常量 */
export const QUESTIONS: Record<Dimension, [string, string]> = {
  income: ['这份收入能覆盖我的生活和储蓄目标', '这份工作的福利保障能满足我的需要'],
  time: ['我能拒绝不合理的临时工作', '我的作息和请假安排能够与个人生活协调'],
  wellbeing: ['下班后，我通常还能恢复精力', '我能得到基本尊重，心理负担在可承受的范围内'],
  security: ['约定的工资、提成或报酬能可靠兑现和发放', '未来一年，这份工作的持续性是可预期的'],
  growth: ['这份工作让我积累可用于下一份工作的能力', '这份工作的发展路径符合我自己的目标'],
}

export type Weights = Record<Dimension, number>
export type GoalPresetId = 'recommended' | 'income' | 'life' | 'security' | 'growth' | 'balanced'

export const WEIGHT_PRESETS: Record<GoalPresetId, { label: string; hint: string; weights: Weights }> = {
  recommended: { label: '均衡看待', hint: '钱和时间略优先，各维度都看', weights: { income: 30, time: 25, wellbeing: 20, security: 15, growth: 10 } },
  income: { label: '先搞钱', hint: '攒第一桶金 / 还贷期，高收入权重', weights: { income: 40, time: 20, wellbeing: 15, security: 15, growth: 10 } },
  life: { label: '别太累，留生活时间', hint: '看重下班时间、陪家人与恢复', weights: { income: 20, time: 30, wellbeing: 25, security: 15, growth: 10 } },
  security: { label: '图稳省心', hint: '按时发薪、岗位稳定、少折腾', weights: { income: 20, time: 15, wellbeing: 20, security: 35, growth: 10 } },
  growth: { label: '图成长跳板', hint: '攒核心履历或硬技能，能忍短期辛苦', weights: { income: 20, time: 15, wellbeing: 20, security: 15, growth: 30 } },
  balanced: { label: '五项等权', hint: '每项各占 20%', weights: { income: 20, time: 20, wellbeing: 20, security: 20, growth: 20 } },
}

/** 面向 Step 1 快填展示的 5 个直白诉求选项 */
export const GOAL_CHOICES: readonly GoalPresetId[] = ['recommended', 'income', 'life', 'security', 'growth']

export type Ratings = Record<Dimension, [number | null, number | null]>

export interface JobInput {
  incomeTaxMonthly?: number | null
  education?: string
  school?: string
  graduationYear?: number | null
  totalExperienceYears?: number | null
  timeReferenceHours?: number
  scoringMode?: 'available' | 'strict'
  freeBreakMinutes?: number
  detailCompleted?: boolean
  stateAnswers?: StateAnswers
  city: string
  otherCity: string
  industry: string
  jobTitle: string
  unitNature: string
  employment: string
  experienceYears: number | null
  bonusMode?: 'amount' | 'months'
  bonusMonths?: number
  clockStart?: string
  clockEnd?: string
  clockNextDay?: boolean
  payMode: 'monthly' | 'annual' | 'hourly' | 'variable'
  monthlySalary: number
  salaryMonths: number
  annualSalary: number
  hourlyRate: number
  paidHoursPerMonth: number
  bonusAnnual: number
  scheduleMode: 'daily' | 'weekly'
  weeklyPresenceHours: number
  weeklyWorkDays: number
  hoursAtWork: number
  commuteMinutes: number
  wfhDays: number
  annualLeave: number
  publicHolidays: number
  offHoursPerWeek: number
  workCostsMonthly: number
  ratings: Ratings
  weights: Weights
  riskFlags: string[]
}

export const RISK_LABELS: Record<string, string> = {
  latePay: '存在严重欠薪或恶意克扣',
  safety: '工作环境有明显安全或健康隐患',
  sleep: '身体或心理已明显亮红灯（长期失眠、焦虑或就医）',
  mistreatment: '长期遭遇侮辱、PUA 或明显不尊重对待',
}

export function emptyRatings(): Ratings {
  return Object.fromEntries(DIMENSIONS.map((d) => [d, [null, null]])) as Ratings
}

export function defaultJob(): JobInput {
  return {
    city: 'hangzhou',
    otherCity: '',
    industry: '',
    jobTitle: '',
    education: '',
    totalExperienceYears: null,
    unitNature: 'unknown',
    employment: 'unknown',
    experienceYears: null,
    detailCompleted: false,
    payMode: 'monthly',
    monthlySalary: 0,
    salaryMonths: 12,
    annualSalary: 0,
    hourlyRate: 0,
    paidHoursPerMonth: 160,
    bonusAnnual: 0,
    scheduleMode: 'daily',
    weeklyPresenceHours: 40,
    weeklyWorkDays: 5,
    hoursAtWork: 8,
    commuteMinutes: 60,
    wfhDays: 0,
    annualLeave: 5,
    publicHolidays: 13,
    offHoursPerWeek: 0,
    workCostsMonthly: 0,
    incomeTaxMonthly: null,
    ratings: emptyRatings(),
    weights: { ...WEIGHT_PRESETS.recommended.weights },
    riskFlags: [],
  }
}

function finite(n: number, label: string, min = 0, max = Infinity) {
  if (!Number.isFinite(n) || n < min || n > max) throw new RangeError(`${label}超出有效范围`)
  return n
}

export function annualCash(p: JobInput): number {
  finite(p.bonusAnnual, '奖金')
  const bonus =
    p.bonusMode === 'months'
      ? finite(p.bonusMonths ?? 0, '奖金月数', 0, 24) * payrollMonthlySalary(p)
      : p.bonusAnnual
  switch (p.payMode) {
    case 'monthly':
      return finite(p.monthlySalary, '月薪', 0.01) * finite(p.salaryMonths, '固定薪数', 1, 24) + bonus
    case 'annual':
      return finite(p.annualSalary, '全年收入', 0.01)
    case 'hourly':
      return finite(p.hourlyRate, '时薪', 0.01) * finite(p.paidHoursPerMonth, '计薪小时', 0.01, 744) * 12 + bonus
    case 'variable':
      return finite(p.monthlySalary, '月均收入', 0.01) * 12
    default:
      throw new RangeError('计薪方式无效')
  }
}

export function payrollMonthlySalary(p: JobInput): number {
  if (p.payMode === 'annual') return p.annualSalary / 12
  if (p.payMode === 'hourly') return p.hourlyRate * p.paidHoursPerMonth
  return p.monthlySalary
}

export function timeLedger(p: JobInput) {
  const days = finite(p.weeklyWorkDays, '每周工作天数', 0.5, 7)
  const daily =
    p.clockStart && p.clockEnd
      ? clockHours(p.clockStart, p.clockEnd, !!p.clockNextDay)
      : p.scheduleMode === 'weekly'
        ? finite(p.weeklyPresenceHours, '每周工作占用', 0.5, 168) / days
        : finite(p.hoursAtWork, '每日工作占用', 0.5, 24)
  const commute = finite(p.commuteMinutes, '往返通勤', 0, 720) / 60
  const remote = finite(p.wfhDays, '每周远程天数', 0, days)
  const leave = finite(p.annualLeave, '年假天数', 0, 365)
  const holidays = finite(p.publicHolidays, '落在工作日的假日', 0, 365)
  const off = finite(p.offHoursPerWeek, '下班额外工作', 0, 168)
  if (daily * days + commute * (days - remote) + off > 168) {
    throw new RangeError('每天或每周占用时间不能超过实际总时长')
  }
  const attendanceDays = 52 * days - leave - holidays
  if (attendanceDays <= 0) throw new RangeError('假期不能覆盖全部工作日')
  const freeBreak = finite(p.freeBreakMinutes ?? 0, '可自由支配休息', 0, 1440) / 60
  if (freeBreak >= daily) throw new RangeError('可自由支配休息不能覆盖整段工作时间')
  const workHours = attendanceDays * (daily - freeBreak)
  const commuteHours = attendanceDays * commute * (1 - remote / days)
  const offHours = (attendanceDays / days) * off
  const totalHours = workHours + commuteHours + offHours
  if (totalHours > 365 * 24) throw new RangeError('全年占用时间超出实际总时长')
  return { attendanceDays, workHours, commuteHours, offHours, totalHours }
}

export function normalizeWeights(weights: Weights): Weights {
  const total = DIMENSIONS.reduce((s, d) => s + finite(weights[d], `${DIMENSION_LABELS[d]}权重`, 0, 100), 0)
  if (total === 0) throw new RangeError('请至少选择一个重视的维度')
  return Object.fromEntries(DIMENSIONS.map((d) => [d, weights[d] / total])) as Weights
}

/** 新版 5 道具体状态题评估（未知项保留 [0, 100] 区间，绝不补 50 或 0） */
export function stateAssessment(answers: StateAnswers, weights: Weights) {
  const normalized = normalizeWeights(weights)
  let lower = 0
  let upper = 0
  let coverage = 0
  const dimensions = STATE_QUESTIONS.map((q) => {
    const idx = answers[q.id]
    let min = 0
    let max = 100
    let known = false
    let optionLabel: string | null = null
    if (idx !== null && idx !== undefined) {
      if (!Number.isInteger(idx) || idx < 0 || idx >= q.options.length) {
        throw new RangeError(`「${q.label}」状态选项无效`)
      }
      const opt = q.options[idx]
      min = opt.score
      max = opt.score
      known = true
      optionLabel = opt.label
    }
    lower += normalized[q.id] * min
    upper += normalized[q.id] * max
    if (known) coverage += normalized[q.id]
    return {
      id: q.id,
      label: DIMENSION_LABELS[q.id],
      score: known ? min : null,
      min,
      max,
      answered: known ? 2 : 0, // 与 fitAssessment 2/2 满答语义对齐
      optionLabel,
      weight: normalized[q.id],
      contribution: known ? normalized[q.id] * min : null,
    }
  })
  return {
    score: Math.abs(upper - lower) < 1e-8 ? lower : null,
    lower,
    upper,
    coverage,
    dimensions,
    weights: normalized,
  }
}

export function fitAssessment(ratings: Ratings, weights: Weights) {
  const normalized = normalizeWeights(weights)
  let lower = 0
  let upper = 0
  let coverage = 0
  const dimensions = DIMENSIONS.map((id) => {
    const answers = ratings[id]
    let sum = 0
    let known = 0
    for (const answer of answers) {
      if (answer === null) continue
      finite(answer, '感受回答', 1, 5)
      if (!Number.isInteger(answer)) throw new RangeError('感受回答必须为1–5整数')
      sum += (answer - 1) * 25
      known++
    }
    const min = sum / 2
    const max = (sum + (2 - known) * 100) / 2
    lower += normalized[id] * min
    upper += normalized[id] * max
    coverage += (normalized[id] * known) / 2
    return {
      id,
      label: DIMENSION_LABELS[id],
      score: known === 2 ? sum / 2 : null,
      min,
      max,
      answered: known,
      optionLabel: null as string | null,
      weight: normalized[id],
      contribution: known === 2 ? (normalized[id] * sum) / 2 : null,
    }
  })
  return {
    score: Math.abs(upper - lower) < 1e-8 ? lower : null,
    lower,
    upper,
    coverage,
    dimensions,
    weights: normalized,
  }
}

export interface MonthlyFees {
  employee: number | null
  housingEmployer: number | null
  socialEmployer: number | null
}

export function financialLedger(p: JobInput, fees: MonthlyFees) {
  const cash = annualCash(p)
  const time = timeLedger(p)
  const cost = finite(p.workCostsMonthly, '工作额外支出') * 12
  for (const value of Object.values(fees)) if (value !== null) finite(value, '月缴费')
  const employeeAnnual = fees.employee === null ? null : fees.employee * 12
  const housingAnnual = fees.housingEmployer === null ? null : fees.housingEmployer * 12
  const compensation = housingAnnual === null ? null : cash + housingAnnual
  const cashAfterContributions = employeeAnnual === null ? null : cash - employeeAnnual
  const disposableBeforeTax = cashAfterContributions === null ? null : cashAfterContributions - cost
  return {
    cash,
    time,
    cost,
    employeeAnnual,
    housingAnnual,
    compensation,
    cashAfterContributions,
    disposableBeforeTax,
    cashPerHour: cash / time.totalHours,
    compensationPerHour: compensation === null ? null : compensation / time.totalHours,
    disposablePerHour: disposableBeforeTax === null ? null : disposableBeforeTax / time.totalHours,
    employerSocialAnnual: fees.socialEmployer === null ? null : fees.socialEmployer * 12,
  }
}

export function evaluateJob(p: JobInput, fees: MonthlyFees) {
  const fit = p.stateAnswers ? stateAssessment(p.stateAnswers, p.weights) : fitAssessment(p.ratings, p.weights)
  return {
    financial: financialLedger(p, fees),
    fit,
    sensitivity: Object.entries(WEIGHT_PRESETS).map(([id, preset]) => ({
      id,
      label: preset.label,
      ...(p.stateAnswers ? stateAssessment(p.stateAnswers, preset.weights) : fitAssessment(p.ratings, preset.weights)),
    })),
    flags: p.riskFlags.filter((id) => id in RISK_LABELS).map((id) => ({ id, label: RISK_LABELS[id] })),
    market: {
      status: 'unavailable' as const,
      reason: '尚未确认公开参考职业或背景切片；可在报告中选择内置官方数据，不使用校准先验推算分位。',
    },
  }
}

export function clockHours(start: string, end: string, nextDay = false) {
  const minutes = (v: string) => {
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) throw new RangeError('请填写有效打卡时间')
    return Number(v.slice(0, 2)) * 60 + Number(v.slice(3))
  }
  const duration = (minutes(end) - minutes(start) + (nextDay ? 1440 : 0)) / 60
  if (duration <= 0 || duration > 24) throw new RangeError('下班须晚于上班；夜班请选择次日下班')
  return duration
}
