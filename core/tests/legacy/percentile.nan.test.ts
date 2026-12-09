import { describe, expect, it } from 'vitest'
import { fitLognormal, percentileOf } from '../../src/legacy/percentile'

const fit = fitLognormal(362000, 645000)

describe('⑤ 分位引擎非有限输入防御(Review Focus 2:不得产出 NaN)', () => {
  it('fitLognormal 拒绝 NaN/Infinity 的 p50/p90', () => {
    expect(() => fitLognormal(NaN, 645000)).toThrow(RangeError)
    expect(() => fitLognormal(362000, NaN)).toThrow(RangeError)
    expect(() => fitLognormal(Infinity, 645000)).toThrow(RangeError)
    expect(() => fitLognormal(362000, Infinity)).toThrow(RangeError)
  })

  it('percentileOf 拒绝 NaN/非正数的 x', () => {
    expect(() => percentileOf(NaN, fit)).toThrow(RangeError)
    expect(() => percentileOf(Infinity, fit)).toThrow(RangeError)
    expect(() => percentileOf(0, fit)).toThrow(RangeError)
    expect(() => percentileOf(-723187.5, fit)).toThrow(RangeError)
  })
})
