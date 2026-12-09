import { describe, expect, it } from 'vitest'
import {
  STATE_QUESTIONS,
  WEIGHT_PRESETS,
  defaultJob,
  emptyStateAnswers,
  stateAssessment,
  type StateAnswers,
} from '../src/v2/model'
import { impliedTradeInsight, scoreJob } from '../src/v2/scoring'
import { matchMarketReferences, resolvePrimaryReference } from '../src/v2/market-match'

const stateJob = (answers: Partial<StateAnswers> = {}) => ({
  ...defaultJob(),
  city: 'hangzhou',
  industry: 'I',
  jobTitle: '软件工程师',
  education: '本科',
  totalExperienceYears: 5,
  monthlySalary: 20000,
  stateAnswers: { ...emptyStateAnswers(), ...answers },
})

describe('5 道具体状态题与区间保留', () => {
  it('每个维度由具体状态选项映射，跳过保留 [0,100] 区间不补 50', () => {
    expect(STATE_QUESTIONS).toHaveLength(5)
    const full = stateAssessment(
      { income: 3, time: 3, wellbeing: 2, security: 2, growth: 2 },
      WEIGHT_PRESETS.recommended.weights,
    )
    expect(full.score).toBe(100)
    expect(full.coverage).toBe(1)

    const partial = stateAssessment(
      { income: 2, time: null, wellbeing: 1, security: null, growth: 2 },
      WEIGHT_PRESETS.recommended.weights,
    )
    expect(partial.score).toBeNull()
    expect(partial.upper).toBeGreaterThan(partial.lower)
    expect(partial.coverage).toBeCloseTo(0.6)
  })

  it('非法状态索引拒绝计算', () => {
    expect(() =>
      stateAssessment({ ...emptyStateAnswers(), wellbeing: 5 }, WEIGHT_PRESETS.recommended.weights),
    ).toThrow(RangeError)
  })
})

describe('5 档明确去留标签与底线一票否决', () => {
  it('勾选底线风险时，即便高薪高分也直接输出「触碰底线 · 建议止损」且不暗中扣分', () => {
    const clean = scoreJob(
      stateJob({ income: 3, time: 3, wellbeing: 2, security: 2, growth: 2 }),
      { lower: 75, upper: 90 },
    )
    const veto = scoreJob(
      {
        ...stateJob({ income: 3, time: 3, wellbeing: 2, security: 2, growth: 2 }),
        riskFlags: ['latePay'],
      },
      { lower: 75, upper: 90 },
    )
    expect(clean.verdict.id).toBe('stay-recommended')
    expect(veto.verdict.id).toBe('stop-loss')
    expect(veto.verdict.tag).toBe('触碰底线 · 建议止损')
    expect(veto.lower).toBeCloseTo(clean.lower)
    expect(veto.upper).toBeCloseTo(clean.upper)
  })

  it('高分无短板输出「高分推荐 · 值得继续」；有明显短板降级为「整体尚可 · 留任但盯紧短板」', () => {
    const great = scoreJob(
      { ...stateJob({ income: 3, time: 3, wellbeing: 2, security: 2, growth: 2 }), hoursAtWork: 7, commuteMinutes: 20 },
      { lower: 75, upper: 90 },
    )
    expect(great.verdict.id).toBe('stay-recommended')

    const withDrag = scoreJob(
      { ...stateJob({ income: 3, time: 2, wellbeing: 0, security: 2, growth: 2 }), hoursAtWork: 8, commuteMinutes: 30 },
      { lower: 75, upper: 90 },
    )
    expect(withDrag.verdict.id).toBe('stay-watch-gap')
    expect(withDrag.verdict.topDrag).toContain('精力消耗')
  })

  it('临界区间输出「临界拉锯」；低分倒挂输出「性价比偏低 · 建议开始看机会」', () => {
    const mid = scoreJob(
      { ...stateJob({ income: 2, time: 1, wellbeing: 1, security: 1, growth: 1 }), hoursAtWork: 8.5, commuteMinutes: 60 },
      { lower: 50, upper: 75 },
    )
    expect(mid.verdict.id).toBe('borderline')

    const low = scoreJob(
      { ...stateJob({ income: 0, time: 0, wellbeing: 0, security: 0, growth: 0 }), hoursAtWork: 11, commuteMinutes: 90 },
      { lower: 0, upper: 10 },
    )
    expect(low.verdict.id).toBe('look-around')
    expect(low.verdict.tag).toBe('性价比偏低 · 建议开始看机会')
  })

  it('全部跳过状态题时，标签标记为初判（provisional）', () => {
    const skipped = scoreJob(stateJob(), null)
    expect(skipped.verdict.provisional).toBe(true)
  })
})

describe('隐含交换账（算账式反问）', () => {
  it('高薪换长工时给出每小时隐含交换价；低薪长工时提示双吃亏', () => {
    const trade = impliedTradeInsight(280000, 2678, 180000, 2178)
    expect(trade.status).toBe('premium-for-time')
    expect(trade.yuanPerExtraHour).toBeCloseTo(200)
    expect(trade.summary).toContain('200 元')

    const lose = impliedTradeInsight(120000, 2600, 180000, 2178)
    expect(lose.status).toBe('lose-lose')
    expect(lose.summary).toContain('双吃亏')

    const win = impliedTradeInsight(260000, 2000, 180000, 2178)
    expect(win.status).toBe('win-win')
  })
})

describe('统一数据库市场参照匹配（学历/工龄/城市/全国）', () => {
  it('杭州本科软件工程师命中同城行业×学历、同学历、同工龄与全国软件职业参照', () => {
    const p = stateJob()
    const matches = matchMarketReferences(p, 240000)
    expect(matches.some((m) => m.kind === 'city-background' && m.matchedLabel.includes('大学本科'))).toBe(true)
    expect(matches.some((m) => m.kind === 'city-background' && m.matchedLabel.includes('4~5年'))).toBe(true)
    expect(matches.some((m) => m.kind === 'national-occupation' && m.matchedLabel.includes('信息传输'))).toBe(true)
    const { primary } = resolvePrimaryReference(p, 240000)
    expect(primary).not.toBeNull()
    expect(primary!.priority).toBeGreaterThanOrEqual(80)
  })

  it('深圳软件工程师通过高频别名自动命中深圳计算机软件工程技术人员', () => {
    const p = { ...stateJob(), city: 'shenzhen' }
    const { primary } = resolvePrimaryReference(p, 240000)
    expect(primary).not.toBeNull()
    expect(primary!.kind).toBe('city-occupation')
    expect(primary!.matchedLabel).toBe('计算机软件工程技术人员')
    expect(primary!.lower).toBe(50)
    expect(primary!.upper).toBe(75)
  })

  it('无本地学历表的城市（如北京）自动回退到全国职业参照并保持诚实口径', () => {
    const p = { ...stateJob(), city: 'beijing', education: '硕士' }
    const { primary } = resolvePrimaryReference(p, 240000)
    expect(primary).not.toBeNull()
    expect(primary!.kind).toBe('national-occupation')
  })
})
