/**
 * ⑤ 分位引擎:对数正态两点(p50/p90)定参,多源分别算分位后取区间。
 * 分布拟合与「分位必须区间」是 spec §4.1 ⑤ + §2 反目标的直接实现。
 */

/** 标准正态 90 分位 z 值(4 位精度,spec 锚定) */
export const Z90 = 1.2816

export interface LognormalFit {
  mu: number
  sigma: number
}

/** 源分位数输入(Task 10 的 benchmark source 满足此形状) */
export interface SourceInput {
  p50: number
  p90: number
}

/** 两点定参:μ = ln p50,σ = ln(p90/p50) / Z90;畸形源抛 RangeError */
export function fitLognormal(p50: number, p90: number): LognormalFit {
  if (!Number.isFinite(p50) || !Number.isFinite(p90)) {
    throw new RangeError(`p50/p90 必须为有限数,got p50=${p50}, p90=${p90}`)
  }
  if (p50 <= 0 || p90 <= 0) {
    throw new RangeError(`p50/p90 必须为正数,got p50=${p50}, p90=${p90}`)
  }
  if (p90 <= p50) {
    throw new RangeError(`p90 必须大于 p50,got p50=${p50}, p90=${p90}`)
  }
  return { mu: Math.log(p50), sigma: Math.log(p90 / p50) / Z90 }
}

/** Abramowitz & Stegun 7.1.26 erf 有理逼近,最大误差 1.5e-7 */
function erf(x: number): number {
  const p = 0.3275911
  const a1 = 0.254829592
  const a2 = -0.284496736
  const a3 = 1.421413741
  const a4 = -1.453152027
  const a5 = 1.061405429
  const sign = x < 0 ? -1 : 1
  const ax = Math.abs(x)
  const t = 1 / (1 + p * ax)
  const y = 1 - ((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t * Math.exp(-ax * ax)
  return sign * y
}

/** 标准正态 CDF Φ(z) */
function stdNormalCdf(z: number): number {
  return 0.5 * (1 + erf(z / Math.SQRT2))
}

/** x 在拟合分布中的百分位,返回 0–100;非有限数/非正数抛 RangeError */
export function percentileOf(x: number, fit: LognormalFit): number {
  if (!Number.isFinite(x) || x <= 0) {
    throw new RangeError(`x 必须为正有限数,got ${x}`)
  }
  return 100 * stdNormalCdf((Math.log(x) - fit.mu) / fit.sigma)
}

export interface PercentileInterval {
  min: number
  max: number
  /** 区间中心 = (min+max)/2,分享卡与综合分用(spec §11.3) */
  center: number
  sourceCount: number
}

/** 多源分别计算后取 [min,max](spec §4.1 ⑤:输出区间,单源为单点) */
export function percentileInterval(x: number, sources: SourceInput[]): PercentileInterval {
  if (sources.length === 0) {
    throw new RangeError('percentileInterval 需要至少一个源')
  }
  const percentiles = sources.map((s) => percentileOf(x, fitLognormal(s.p50, s.p90)))
  const min = Math.min(...percentiles)
  const max = Math.max(...percentiles)
  return { min, max, center: (min + max) / 2, sourceCount: sources.length }
}
