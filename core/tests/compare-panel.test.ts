import { describe, expect, it } from 'vitest'
import { applyStaleReset, defaultCompareState, sanitizeCompareState, type CompareUiState } from '../../src/compare-panel'
import { DIMENSIONS, type Dimension } from '../src/v2/model'

const CTX = { cash: 320000, hours: 3025, refHours: 2178, anchor: { name: '计算机软件工程技术人员', p25: 132000, p50: 184648, p75: 266342 } } as const

describe('对照面板评审回归(#4 收官纠偏)', () => {
  it('底线默认「待核实」,不得默认视为通过', () => {
    const st = defaultCompareState()
    expect(st.vetoA).toBe('unverified')
    expect(st.vetoB).toBe('unverified')
  })

  it('持久化状态消毒:非法值回落默认', () => {
    const garbage = {
      profile: 'p99',
      weights: { income: NaN, time: -5, wellbeing: Infinity, security: 'x', growth: undefined },
      prefs: { income: 7 as never, time: null, wellbeing: null, security: null, growth: null },
      vetoA: 'x' as never, vetoB: 'triggered',
    } as unknown as CompareUiState
    const st = sanitizeCompareState(garbage)
    expect(st.profile).toBe('p50')
    expect(st.weights.income).toBe(30)
    expect(st.prefs.income).toBeNull()
    expect(st.vetoA).toBe('unverified')
    expect(st.vetoB).toBe('triggered') // 合法值保留
  })

  it('对照条件变化 ⇒ 受影响判断失效:画像/收入/职业变清收入维,工时变清时间维', () => {
    const st = defaultCompareState()
    applyStaleReset(st, CTX)
    st.prefs.income = 1
    st.prefs.time = -1
    // 画像分位变化(P50→P75)
    st.profile = 'p75'
    applyStaleReset(st, CTX)
    expect(st.prefs.income).toBeNull()
    expect(st.prefs.time).toBe(-1) // 时间不受画像影响
    // 重新声明后,收入变化再失效
    st.prefs.income = 0.5
    applyStaleReset(st, CTX)
    expect(st.prefs.income).toBe(0.5)
    applyStaleReset(st, { ...CTX, cash: 260000 })
    expect(st.prefs.income).toBeNull()
    // 工时变化只清时间维
    st.prefs.time = -1
    applyStaleReset(st, { ...CTX, hours: 2400 })
    expect(st.prefs.time).toBeNull()
    // 职业参照变化清收入维
    st.prefs.income = 1
    applyStaleReset(st, { ...CTX, anchor: null })
    expect(st.prefs.income).toBeNull()
    // 条件未变时保留声明
    st.prefs.income = 1
    st.prefs.time = 0
    applyStaleReset(st, { ...CTX, anchor: null })
    expect(st.prefs.income).toBe(1)
    expect(st.prefs.time).toBe(0)
  })

  it('五维键完整(DIMENSIONS 对齐)', () => {
    const st = defaultCompareState()
    for (const d of DIMENSIONS as Dimension[]) {
      expect(st.weights[d]).toBeGreaterThanOrEqual(0)
      expect(st.prefs[d]).toBeNull()
    }
  })
})

describe('对照签名与缺字段恢复', () => {
  it('缺少嵌套对象时恢复可计算状态', () => {
    const st = sanitizeCompareState({} as CompareUiState)
    expect(st.weights).toEqual(defaultCompareState().weights)
    expect(st.prefs).toEqual(defaultCompareState().prefs)
    expect(sanitizeCompareState({ weights: null, prefs: null } as unknown as CompareUiState).weights.income).toBe(30)
  })
  it('同名职业金额、数据集及时间参照变化使判断失效', () => {
    const st = defaultCompareState()
    applyStaleReset(st, CTX)
    st.prefs.income = 1
    applyStaleReset(st, { ...CTX, anchor: { ...CTX.anchor, p50: 200000 } })
    expect(st.prefs.income).toBeNull()
    st.prefs.income = 1
    applyStaleReset(st, { ...CTX, anchor: { ...CTX.anchor, id: 'another-dataset' } })
    expect(st.prefs.income).toBeNull()
    st.prefs.time = -1
    applyStaleReset(st, { ...CTX, refHours: 2200 })
    expect(st.prefs.time).toBeNull()
  })
})
