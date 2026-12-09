import { describe, expect, it } from 'vitest'
import { Z90, fitLognormal, percentileInterval, percentileOf } from '../../src/legacy/percentile'

describe('⑤ 分位引擎:对数正态两点拟合(spec §4.1 公式⑤)', () => {
  it('Z90 常量 = 1.2816', () => {
    expect(Z90).toBe(1.2816)
  })

  it('fitLognormal(362000, 645000): mu = ln p50,sigma ≈ 0.4506', () => {
    const { mu, sigma } = fitLognormal(362000, 645000)
    expect(mu).toBeCloseTo(Math.log(362000), 8)
    expect(sigma).toBeCloseTo(0.4506, 3)
  })

  it('percentileOf(723187.5) ≈ 93.7(ihr360 源,Persona 1 校准值)', () => {
    const fit = fitLognormal(362000, 645000)
    expect(percentileOf(723187.5, fit)).toBeCloseTo(93.77, 2)
  })

  it('percentileOf(p50) = 50(分位基准点)', () => {
    const fit = fitLognormal(362000, 645000)
    expect(percentileOf(362000, fit)).toBeCloseTo(50, 6)
  })

  it('多源区间:ihr360 源 + L2 猎头源 → [76.6, 93.7],center ≈ 85.2', () => {
    const r = percentileInterval(723187.5, [
      { p50: 362000, p90: 645000 },
      { p50: 520000, p90: 930000 },
    ])
    expect(r.min).toBeCloseTo(76.6, 1)
    expect(r.max).toBeCloseTo(93.77, 2)
    expect(r.center).toBeCloseTo(85.2, 1)
    expect(r.sourceCount).toBe(2)
  })

  it('单源:min = max,center 同值,sourceCount 1', () => {
    const r = percentileInterval(723187.5, [{ p50: 362000, p90: 645000 }])
    expect(r.min).toBeCloseTo(93.77, 2)
    expect(r.max).toBe(r.min)
    expect(r.center).toBe(r.min)
    expect(r.sourceCount).toBe(1)
  })

  it('畸形源 p90 ≤ p50 抛 RangeError', () => {
    expect(() => fitLognormal(500000, 500000)).toThrow(RangeError)
    expect(() => fitLognormal(500000, 400000)).toThrow(RangeError)
  })

  it('畸形源 p50 ≤ 0 或 p90 ≤ 0 抛 RangeError', () => {
    expect(() => fitLognormal(0, 645000)).toThrow(RangeError)
    expect(() => fitLognormal(-1, 645000)).toThrow(RangeError)
    expect(() => fitLognormal(362000, 0)).toThrow(RangeError)
  })

  it('percentileOf 对称性:z<0 侧正确(ln x < mu)', () => {
    const fit = fitLognormal(362000, 645000)
    // z = ln(206742/362000)/0.4507 ≈ -1.244 → Φ ≈ 10.7
    expect(percentileOf(206742, fit)).toBeCloseTo(10.7, 1)
  })
})
