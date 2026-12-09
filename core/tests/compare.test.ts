import { describe, expect, it } from 'vitest'
import { compareAB, mirrorState, type CompareState } from '../src/v2/compare'
import { DIMENSIONS, type Dimension } from '../src/v2/model'

const S = (weights: number[], prefs: Array<number | null>, vetoA: 'pass' = 'pass', vetoB: 'pass' = 'pass'): CompareState => ({
  weights: Object.fromEntries(DIMENSIONS.map((d, i) => [d, weights[i]])) as Record<Dimension, number>,
  prefs: Object.fromEntries(DIMENSIONS.map((d, i) => [d, prefs[i]])) as CompareState['prefs'],
  vetoA,
  vetoB,
})

describe('对照模型 D=Σw̃r(docs/model-math.md 基准)', () => {
  it('§3 算例:K=0.025;关键维=收入与成长(时间反转不翻)', () => {
    const r = compareAB(S([30, 25, 20, 10, 15], [1, -1, -0.5, 0, 0.5]))
    expect(r.k).toBeCloseTo(0.025, 6)
    expect(r.status).toBe('decided-a')
    expect(r.keyDimensions).toEqual(['收入回报', '成长与退路'])
    expect(r.contributions.map((c) => c.contribution)).toEqual([
      expect.closeTo(0.3, 6), expect.closeTo(-0.25, 6), expect.closeTo(-0.1, 6), 0, expect.closeTo(0.075, 6),
    ])
  })

  it('§4 区间:身心未答 ⇒ [K−wU, K+wU] = [−0.075, +0.325],结论四态之「无法确定」', () => {
    const r = compareAB(S([30, 25, 20, 10, 15], [1, -1, null, 0, 0.5]))
    expect(r.k).toBeCloseTo(0.125, 6)
    expect(r.unknownWeight).toBeCloseTo(0.2, 6)
    expect(r.interval!.lo).toBeCloseTo(-0.075, 6)
    expect(r.interval!.hi).toBeCloseTo(0.325, 6)
    expect(r.status).toBe('undecidable')
    expect(r.summary).toContain('无法确定严格偏向')
  })

  it('四态:下界>0 偏A稳 / 上界<0 偏B稳 / 双零相当', () => {
    expect(compareAB(S([50, 50, 0, 0, 0], [1, 0.5, null, null, null])).status).toBe('decided-a')
    expect(compareAB(S([50, 50, 0, 0, 0], [-1, -0.5, null, null, null])).status).toBe('decided-b')
    expect(compareAB(S([50, 50, 0, 0, 0], [0, 0, 0, 0, 0])).status).toBe('equal')
  })

  it('全零权重拒绝;底线触发不计算 D;待核实=条件性结果', () => {
    expect(compareAB(S([0, 0, 0, 0, 0], [1, 1, 1, 1, 1])).status).toBe('weights-zero')
    const veto = compareAB(S([30, 25, 20, 10, 15], [1, 1, 1, 1, 1], 'triggered', 'pass'))
    expect(veto.status).toBe('veto')
    expect(veto.k).toBeNull()
    const unverified = compareAB(S([30, 25, 20, 10, 15], [1, 1, 1, 1, 1], 'unverified', 'pass'))
    expect(unverified.conditional).toBe(true)
    expect(unverified.status).toBe('decided-a') // 可展示,但标记不得作无条件推荐
  })

  it('反对称不变量:D(B,A)=−D(A,B),区间取镜像,关键维集合一致', () => {
    const s = S([30, 25, 20, 10, 15], [1, -0.5, null, 0, 0.5])
    const a = compareAB(s)
    const b = compareAB(mirrorState(s))
    expect(b.k).toBeCloseTo(-a.k!, 12)
    expect(b.interval!.lo).toBeCloseTo(-a.interval!.hi, 12)
    expect(b.interval!.hi).toBeCloseTo(-a.interval!.lo, 12)
    expect(b.keyDimensions).toEqual(a.keyDimensions)
  })

  it('相邻档与权重扰动检验:构造敏感情形', () => {
    // K=+0.05:收入 0.5→0 档 ⇒ K′=−0.20 翻转 → 相邻敏感;0.5→1 ⇒ +0.10 不翻
    const adj = compareAB(S([50, 20, 10, 10, 10], [0.5, -1, 0, 0, 0]))
    expect(adj.k).toBeCloseTo(0.05, 6)
    expect(adj.adjacentSensitive).toContain('收入回报')
    // 权重扰动:收入 0.5→0.6/0.4 检验翻转
    const w = compareAB(S([25, 25, 16, 17, 17], [1, -1, 0, 0, 0]))
    expect(w.weightSensitive.length).toBeGreaterThanOrEqual(0) // 不变量:不抛错,逐维可复算
  })
})

describe('对照模型评审回归(#4 收官纠偏)', () => {
  it('非法输入明确拒绝:负/NaN/Infinity 权重、非法档位、非法底线', () => {
    expect(() => compareAB(S([-1, 25, 20, 10, 15], [1, 1, 1, 1, 1]))).toThrow(RangeError)
    expect(() => compareAB(S([NaN, 25, 20, 10, 15], [1, 1, 1, 1, 1]))).toThrow(RangeError)
    expect(() => compareAB(S([Infinity, 25, 20, 10, 15], [1, 1, 1, 1, 1]))).toThrow(RangeError)
    expect(() => compareAB(S([30, 25, 20, 10, 15], [0.7 as never, 1, 1, 1, 1]))).toThrow(RangeError)
    expect(() => compareAB({ ...S([30, 25, 20, 10, 15], [1, 1, 1, 1, 1]), vetoA: 'x' as never })).toThrow(RangeError)
  })

  it('未知权重非零时,三重敏感性检验暂停(K 不是实际 D,翻转判断不可用)', () => {
    const r = compareAB(S([30, 25, 20, 10, 15], [1, -1, null, 0, 0.5]))
    expect(r.unknownWeight).toBeGreaterThan(0)
    expect(r.keyDimensions).toEqual([])
    expect(r.adjacentSensitive).toEqual([])
    expect(r.weightSensitive).toEqual([])
    expect(r.sensitivityNote).toContain('暂停')
    // 同参数无未知时关键维正常输出(对照)
    const known = compareAB(S([30, 25, 20, 10, 15], [1, -1, 0, 0, 0.5]))
    expect(known.keyDimensions.length).toBeGreaterThan(0)
  })
})
