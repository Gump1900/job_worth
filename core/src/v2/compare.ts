import { DIMENSIONS, DIMENSION_LABELS, type Dimension } from './model'

/**
 * 对照模型(docs/model-math.md 的实现):D = Σ w̃·r,A vs B(声明式,零统计声称)。
 * w̃ = 归一化关注量;r ∈ {+1,+0.5,0,−0.5,−1,null};底线三态先于一切求和。
 */

/** 方向判断;null = 暂不了解(权重保留,进区间) */
export type Preference = 1 | 0.5 | 0 | -0.5 | -1 | null
/** 底线三态:通过 / 触发 / 待核实 */
export type VetoState = 'pass' | 'triggered' | 'unverified'

export interface CompareState {
  /** 各维关注量 w ≥ 0,不全为零 */
  weights: Record<Dimension, number>
  prefs: Record<Dimension, Preference>
  vetoA: VetoState
  vetoB: VetoState
}

export type CompareStatus =
  | 'weights-zero'   // 全零关注量,拒绝计算
  | 'veto'           // 任一方触发底线:不计算 D
  | 'decided-a'      // 区间整体 > 0:全部可能取值下偏 A
  | 'decided-b'      // 区间整体 < 0
  | 'equal'          // 上下界同为 0:当前编码下相当
  | 'undecidable'    // 跨零或触零:无法确定严格偏向

export interface Contribution {
  dim: Dimension
  label: string
  weight: number
  r: number
  contribution: number
}

export interface CompareResult {
  status: CompareStatus
  /** 存在待核实底线:可展示条件性结果,不得作无条件推荐 */
  conditional: boolean
  /** 已知部分 K(触发底线时为 null) */
  k: number | null
  interval: { lo: number; hi: number } | null
  unknownWeight: number
  contributions: Contribution[]
  /** 严格翻转(单项 r 反号 ⇒ 结论掉头)的维度名 */
  keyDimensions: string[]
  /** 相邻档变动(±0.5,合法档位内)即翻转的维度名 */
  adjacentSensitive: string[]
  /** 关注量相对 ±20% 即翻转的维度名(检验约定) */
  weightSensitive: string[]
  /** 存在未知维度时,敏感性检验暂停的原因说明(检验以已知 K 为基,结论本身未定) */
  sensitivityNote: string
  summary: string
}

const EPS = 1e-12

const LEGAL_ADJACENT: Record<number, number[]> = {
  1: [0.5],
  0.5: [1, 0],
  0: [0.5, -0.5],
  [-0.5]: [0, -1],
  [-1]: [-0.5],
}

const LEGAL_PREFS = [1, 0.5, 0, -0.5, -1]

function validate(s: CompareState) {
  for (const d of DIMENSIONS) {
    const w = s.weights[d]
    if (w === undefined || !Number.isFinite(w) || w < 0) {
      throw new RangeError(`关注量须为不小于 0 的有限数值:${DIMENSION_LABELS[d]}`)
    }
    const r = s.prefs[d]
    if (r !== null && r !== undefined && !LEGAL_PREFS.includes(r)) {
      throw new RangeError(`方向判断取值非法:${DIMENSION_LABELS[d]}`)
    }
  }
  for (const v of [s.vetoA, s.vetoB]) {
    if (v !== 'pass' && v !== 'triggered' && v !== 'unverified') {
      throw new RangeError('底线状态非法(须为 通过/触发/待核实)')
    }
  }
}

export function compareAB(s: CompareState): CompareResult {
  validate(s)
  const empty: CompareResult = {
    status: 'weights-zero', conditional: false, k: null, interval: null, unknownWeight: 0,
    contributions: [], keyDimensions: [], adjacentSensitive: [], weightSensitive: [],
    sensitivityNote: '', summary: '',
  }

  const total = DIMENSIONS.reduce((sum, d) => sum + Math.max(0, Number(s.weights[d]) || 0), 0)
  if (total <= EPS) {
    return { ...empty, summary: '至少需要一个维度的关注量大于零。' }
  }
  const w = {} as Record<Dimension, number>
  for (const d of DIMENSIONS) w[d] = Math.max(0, Number(s.weights[d]) || 0) / total

  const conditional = s.vetoA === 'unverified' || s.vetoB === 'unverified'
  if (s.vetoA === 'triggered' || s.vetoB === 'triggered') {
    return { ...empty, status: 'veto', conditional, summary: '存在触发底线的一方——风险不可被其他维度抵消,不计算 D。' }
  }

  let k = 0
  let wu = 0
  const contributions: Contribution[] = []
  for (const d of DIMENSIONS) {
    const r = s.prefs[d]
    if (r === null || r === undefined) {
      wu += w[d]
    } else {
      const c = w[d] * r
      k += c
      contributions.push({ dim: d, label: DIMENSION_LABELS[d], weight: w[d], r, contribution: c })
    }
  }
  const lo = Math.max(-1, k - wu)
  const hi = Math.min(1, k + wu)

  let status: CompareStatus
  if (lo > EPS) status = 'decided-a'
  else if (hi < -EPS) status = 'decided-b'
  else if (Math.abs(lo) <= EPS && Math.abs(hi) <= EPS) status = 'equal'
  else status = 'undecidable'

  // 严格翻转:D×(D−2wr)<0(等于 0 = 至少一方为相当,不算翻转)
  // 未知权重非零时结论本身未定(区间可能含真值两侧),以已知 K 为基的翻转判断不可用——暂停
  const keyDimensions: string[] = []
  if (wu <= EPS) {
    for (const c of contributions) {
      if (k * (k - 2 * c.weight * c.r) < -EPS) keyDimensions.push(c.label)
    }
  }

  // 相邻档:合法档位内的 ±0.5 变动,D′ = K + w̃(r′−r);同样仅在无未知时检验
  const adjacentSensitive: string[] = []
  if (wu <= EPS) {
    for (const c of contributions) {
      const steps = LEGAL_ADJACENT[c.r] ?? []
      if (steps.some((rp) => k * (k + c.weight * (rp - c.r)) < -EPS)) adjacentSensitive.push(c.label)
    }
  }

  // 权重扰动:单维 ±20%(相对)后重归一化(检验约定,非数据得出);同样仅在无未知时检验
  const weightSensitive: string[] = []
  for (const d of DIMENSIONS) {
    if (wu > EPS) break
    for (const factor of [1.2, 0.8]) {
      const w2 = {} as Record<Dimension, number>
      let t2 = 0
      for (const e of DIMENSIONS) {
        w2[e] = Math.max(0, Number(s.weights[e]) || 0) * (e === d ? factor : 1)
        t2 += w2[e]
      }
      if (t2 <= EPS) continue
      let k2 = 0
      for (const e of DIMENSIONS) {
        const r = s.prefs[e]
        if (r !== null && r !== undefined) k2 += (w2[e] / t2) * r
      }
      if (k * k2 < -EPS) { weightSensitive.push(DIMENSION_LABELS[d]); break }
    }
  }

  const verdictText: Record<CompareStatus, string> = {
    'weights-zero': '',
    veto: '',
    'decided-a': '在未知答案的全部可能取值下,仍偏 A。',
    'decided-b': '在未知答案的全部可能取值下,仍偏 B。',
    equal: '当前编码下相当。',
    undecidable: '无法确定严格偏向(区间跨零)——可能偏、可能相当;补答案或复核已知判断。',
  }
  return {
    status, conditional, k, interval: { lo, hi }, unknownWeight: wu,
    contributions, keyDimensions, adjacentSensitive, weightSensitive,
    sensitivityNote: wu > EPS ? '存在未知维度,暂停基于完整 D 的单项敏感性检验;当前方向判断以区间结果为准。' : '',
    summary: verdictText[status],
  }
}

/** 反对称不变量工具:交换 A/B(所有 r 取反、底线互换)应得 D 与区间的镜像 */
export function mirrorState(s: CompareState): CompareState {
  const prefs = {} as Record<Dimension, Preference>
  for (const d of DIMENSIONS) {
    const r = s.prefs[d]
    prefs[d] = r === null || r === undefined ? null : (-r as Preference)
  }
  return { weights: { ...s.weights }, prefs, vetoA: s.vetoB, vetoB: s.vetoA }
}
