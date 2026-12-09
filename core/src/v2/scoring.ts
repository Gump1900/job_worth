import {
  DIMENSION_LABELS,
  RISK_LABELS,
  fitAssessment,
  stateAssessment,
  timeLedger,
  type Dimension,
  type JobInput,
  type Weights,
} from './model'

export const SCORING_CONFIG = {
  version: '3.0.0',
  facts: { income: 0.7, time: 0.7 },
  timeNodes: [
    [0.6, 100],
    [0.8, 75],
    [1, 50],
    [1.2, 25],
    [1.4, 0],
  ] as readonly (readonly [number, number])[],
}

export interface MarketRange {
  lower: number
  upper: number
}

export type VerdictId =
  | 'stop-loss'
  | 'stay-recommended'
  | 'stay-watch-gap'
  | 'borderline'
  | 'look-around'

export type VerdictTone = 'danger' | 'positive' | 'good' | 'warn' | 'low'

export interface VerdictResult {
  id: VerdictId
  tag: string
  tone: VerdictTone
  provisional: boolean
  headline: string
  topStrength: string | null
  topDrag: string | null
  flipHint: string
}

export interface ImpliedTradeInsight {
  cashDiff: number
  hoursDiff: number
  yuanPerExtraHour: number | null
  status: 'premium-for-time' | 'win-win' | 'lose-lose' | 'less-pay-less-time' | 'balanced'
  summary: string
}

export function timeScore(hours: number, reference = 2178) {
  if (!Number.isFinite(hours) || hours < 0 || !Number.isFinite(reference) || reference <= 0) {
    throw new RangeError('时间参照须为正数')
  }
  const x = hours / reference
  const nodes = SCORING_CONFIG.timeNodes
  if (x <= nodes[0][0]) return 100
  for (let i = 1; i < nodes.length; i++) {
    const [a, u] = nodes[i - 1]
    const [b, v] = nodes[i]
    if (x <= b) return u + ((v - u) * (x - a)) / (b - a)
  }
  return 0
}

/** 隐含交换账（算账式反问）：将多赚的钱与多付出的时间并排算清 */
export function impliedTradeInsight(
  cash: number,
  totalHours: number,
  medianAnnual: number,
  refHours = 2178,
): ImpliedTradeInsight {
  if (!Number.isFinite(cash) || cash <= 0 || !Number.isFinite(medianAnnual) || medianAnnual <= 0) {
    throw new RangeError('现金与参考中位数须为正数')
  }
  if (!Number.isFinite(totalHours) || totalHours <= 0 || !Number.isFinite(refHours) || refHours <= 0) {
    throw new RangeError('工时与参照工时须为正数')
  }
  const cashDiff = cash - medianAnnual
  const hoursDiff = totalHours - refHours
  const fmtWan = (v: number) => `${(Math.abs(v) / 10000).toFixed(1)} 万`
  const fmtHours = (v: number) => `${Math.round(Math.abs(v))} 小时`

  if (Math.abs(cashDiff) < 3000 && Math.abs(hoursDiff) < 80) {
    return {
      cashDiff,
      hoursDiff,
      yuanPerExtraHour: null,
      status: 'balanced',
      summary: '税前年薪接近参考中位数，年度工时也接近常规参照，整体处于常规交换水平。',
    }
  }
  if (cashDiff > 0 && hoursDiff > 80) {
    const rate = cashDiff / hoursDiff
    return {
      cashDiff,
      hoursDiff,
      yuanPerExtraHour: rate,
      status: 'premium-for-time',
      summary: `税前年薪比参考中位数高 ${fmtWan(cashDiff)}，但每年多占用 ${fmtHours(hoursDiff)}——相当于用每小时约 ${Math.round(rate)} 元的价格在换这笔溢价。`,
    }
  }
  if (cashDiff >= 0 && hoursDiff <= 80) {
    return {
      cashDiff,
      hoursDiff,
      yuanPerExtraHour: null,
      status: 'win-win',
      summary: `税前年薪高于参考中位数 ${fmtWan(cashDiff)}，同时年度工时并未明显超支（${hoursDiff <= 0 ? `还少了 ${fmtHours(hoursDiff)}` : `仅多 ${fmtHours(hoursDiff)}`}），钱与时间两头占优。`,
    }
  }
  if (cashDiff < 0 && hoursDiff > 80) {
    return {
      cashDiff,
      hoursDiff,
      yuanPerExtraHour: null,
      status: 'lose-lose',
      summary: `税前年薪比参考中位数低 ${fmtWan(cashDiff)}，同时每年还多占用 ${fmtHours(hoursDiff)}——属于时间与收入双吃亏的状态。`,
    }
  }
  return {
    cashDiff,
    hoursDiff,
    yuanPerExtraHour: null,
    status: 'less-pay-less-time',
    summary: `税前年薪比参考中位数低 ${fmtWan(cashDiff)}，但每年少占用约 ${fmtHours(hoursDiff)}——相当于用一部分收入差换来了更多可支配时间。`,
  }
}

export function buildVerdict(
  p: JobInput,
  lower: number,
  upper: number,
  coverage: number,
  dimensions: Array<{
    id: Dimension
    label: string
    min: number
    max: number
    weight: number
    missing: boolean
  }>,
  totalHours: number,
  timeReference: number,
): VerdictResult {
  const activeFlags = p.riskFlags.filter((id) => id in RISK_LABELS).map((id) => RISK_LABELS[id])
  const knownDims = dimensions.filter((d) => !d.missing && d.weight > 0)
  const sortedByScore = [...knownDims].sort((a, b) => (b.min + b.max) / 2 - (a.min + a.max) / 2)
  const best = sortedByScore[0]
  const worst = [...knownDims].sort((a, b) => b.weight * (100 - b.min) - a.weight * (100 - a.min))[0]

  const topStrength = best && (best.min + best.max) / 2 >= 60 ? `${best.label}表现突出` : null
  const topDrag = worst && (worst.min + worst.max) / 2 < 55 ? `${worst.label}拖分明显` : null

  // 构造具体可落地的反转/改善条件
  let flipHint = '建议结合下方客观账本与官方分位，决定是否需要补充精细账或对比外部机会。'
  if (worst?.id === 'time' && totalHours > timeReference) {
    const extraPerDay = (totalHours - timeReference) / Math.max(1, 52 * p.weeklyWorkDays - p.annualLeave - p.publicHolidays)
    flipHint = `当前年度工时超出参照约 ${Math.round(totalHours - timeReference)} 小时（约每天多 ${extraPerDay.toFixed(1)} 小时）；若能把工时压回参照附近，整体适配度会显著上移。`
  } else if (worst?.id === 'income') {
    flipHint = '收入回报是主要短板：若未来半年没有明确调薪或晋升兑现，建议对照市场中位数评估外部机会。'
  } else if (worst?.id === 'wellbeing') {
    flipHint = '精力消耗是主要拖累：即使薪资尚可，长期透支也难持续；若短期内无法减负，需设定明确止损时间点。'
  } else if (worst?.id === 'growth') {
    flipHint = '成长与退路偏弱：这份工作更适合短期变现/过渡，若半年内无法获得可迁移技能，建议提前准备下一站。'
  } else if (worst?.id === 'security') {
    flipHint = '兑现与稳定性存在隐忧：建议核实发薪记录与业务健康度，提前保留应急缓冲和外部面试触角。'
  }

  // 1. 词典序第一层：底线一票否决（优先级高于任何分数）
  if (activeFlags.length > 0) {
    return {
      id: 'stop-loss',
      tag: '触碰底线 · 建议止损',
      tone: 'danger',
      provisional: false,
      headline: `已勾选 ${activeFlags.length} 项不可交换风险（${activeFlags[0]}），风险不被高薪抵消，不建议继续硬撑。`,
      topStrength,
      topDrag: activeFlags.join('；'),
      flipHint: '优先核查合法权益、留存证据，并尽快启动止损或退出准备。',
    }
  }

  const provisional = coverage < 0.65
  const mid = (lower + upper) / 2
  const spread = upper - lower
  const hasSevereDrag = knownDims.some((d) => d.weight >= 0.15 && (d.min + d.max) / 2 < 35)

  if (lower >= 75 && !hasSevereDrag) {
    return {
      id: 'stay-recommended',
      tag: '高分推荐 · 值得继续',
      tone: 'positive',
      provisional,
      headline: `${topStrength ? `${topStrength}，` : ''}在你当前最看重的维度上回报扎实，且未见明显硬伤。`,
      topStrength,
      topDrag,
      flipHint: '建议守住现有节奏与优势；除非外部有明显跃升机会，否则不必急于折腾。',
    }
  }

  if (mid >= 60 && lower >= 50) {
    return {
      id: 'stay-watch-gap',
      tag: '整体尚可 · 留任但盯紧短板',
      tone: 'good',
      provisional,
      headline: `${topStrength ? `${topStrength}，` : '基础回报站得住，'}${topDrag ? `但${topDrag}` : '仍有明确可改善空间'}。`,
      topStrength,
      topDrag,
      flipHint,
    }
  }

  if (upper < 45 || (mid < 45 && spread <= 20)) {
    return {
      id: 'look-around',
      tag: '性价比偏低 · 建议开始看机会',
      tone: 'low',
      provisional,
      headline: `付出与回报明显倒挂${topDrag ? `（尤其是${topDrag}）` : ''}，继续按现状消耗并不划算。`,
      topStrength,
      topDrag,
      flipHint,
    }
  }

  return {
    id: 'borderline',
    tag: '临界拉锯 · 建议设半年观察期',
    tone: 'warn',
    provisional,
    headline:
      spread > 20
        ? '当前跳过或缺少部分体验与参考信息，结论区间跨度较大，暂不建议草率定论。'
        : `收益与代价接近互相抵消${topStrength && topDrag ? `（${topStrength} vs ${topDrag}）` : ''}，值不值得留取决于你未来半年的核心目标。`,
    topStrength,
    topDrag,
    flipHint,
  }
}

export function scoreJob(p: JobInput, market: MarketRange | null = null, weights: Weights = p.weights) {
  if (
    market &&
    (!Number.isFinite(market.lower) ||
      !Number.isFinite(market.upper) ||
      market.lower < 0 ||
      market.upper > 100 ||
      market.lower > market.upper)
  ) {
    throw new RangeError('市场参考区间无效')
  }
  const subjective = p.stateAnswers ? stateAssessment(p.stateAnswers, weights) : fitAssessment(p.ratings, weights)
  const totalHours = timeLedger(p).totalHours
  const timeReference = p.timeReferenceHours ?? 2178
  const time = timeScore(totalHours, timeReference)
  let lower = 0
  let upper = 0
  let coverage = 0
  let complete = true

  const dimensions = subjective.dimensions.map((d) => {
    const fact = d.id === 'income' ? market : d.id === 'time' ? { lower: time, upper: time } : null
    const mix = fact ? SCORING_CONFIG.facts[d.id as 'income' | 'time'] : 0
    const strictMissing = d.id === 'income' && !market && p.scoringMode === 'strict'
    const min = strictMissing ? 0 : fact ? mix * fact.lower + (1 - mix) * d.min : d.min
    const max = strictMissing ? 100 : fact ? mix * fact.upper + (1 - mix) * d.max : d.max
    const known = d.answered === 2
    if (d.weight > 0 && (!known || strictMissing)) complete = false
    lower += d.weight * min
    upper += d.weight * max
    coverage += strictMissing ? 0 : d.weight * (mix + ((1 - mix) * d.answered) / 2)
    const basis = strictMissing
      ? '缺少市场参考（严格模式）'
      : fact
        ? `事实${mix * 100}%＋状态${Math.round((1 - mix) * 100)}%`
        : d.id === 'income'
          ? '状态评分，未含市场对标'
          : '具体状态评分'
    return {
      ...d,
      min,
      max,
      score: known && Math.abs(max - min) < 1e-8 ? min : null,
      basis,
      fact,
      contributionLower: d.weight * min,
      contributionUpper: d.weight * max,
      missing: !known || strictMissing,
    }
  })

  const verdict = buildVerdict(p, lower, upper, coverage, dimensions, totalHours, timeReference)

  return {
    version: SCORING_CONFIG.version,
    lower,
    upper,
    complete,
    score: complete && Math.abs(upper - lower) < 1e-8 ? lower : null,
    coverage,
    dimensions,
    verdict,
    label: market ? '混合评估' : '未含市场对标的评估',
    mode: p.scoringMode ?? 'available',
    timeReference,
    background: {
      enabled: false,
      reason: '学历与工龄仅用于查找官方同背景分位切片，不作为收入或总分乘数系数',
    },
    comparisonKey: JSON.stringify({
      version: SCORING_CONFIG.version,
      mode: p.scoringMode ?? 'available',
      market: !!market,
      reference: timeReference,
      weights: subjective.weights,
    }),
    shortfalls: dimensions
      .filter((d) => !d.missing)
      .map((d) => ({
        id: d.id,
        label: DIMENSION_LABELS[d.id],
        min: d.weight * (100 - d.max),
        max: d.weight * (100 - d.min),
      }))
      .sort((a, b) => b.min - a.min),
  }
}
