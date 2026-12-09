import { describe, expect, it } from 'vitest'
import { cohortP50P90, resolveBucket } from '../../src/legacy/benchmarks/index'
import type { BenchmarkSource } from '../../src/legacy/benchmarks/schema'

const hasCitation = (s: BenchmarkSource) =>
  typeof s.id === 'string' &&
  typeof s.layer === 'string' &&
  typeof s.caliber === 'string' &&
  typeof s.sampled === 'string' &&
  typeof s.url === 'string'

describe('基准注册表:resolveBucket(城市×岗位族核心层,spec §11.4)', () => {
  it('命中 AI 变体桶:hangzhou×pm×AI → hangzhou_pm_ai,2 源,无代理', () => {
    const r = resolveBucket('hangzhou', 'pm', true)
    expect(r.proxied).toBe(false)
    expect(r.label).toBeUndefined()
    expect(r.bucket.city).toBe('hangzhou')
    expect(r.bucket.isAi).toBe(true)
    expect(r.bucket.sources).toHaveLength(2)
  })

  it('北京×pm×AI 未命中城市 → 同岗位族 AI 变体代理(hangzhou_pm_ai)+ 邻桶代理标签', () => {
    const r = resolveBucket('beijing', 'pm', true)
    expect(r.proxied).toBe(true)
    expect(r.label).toBe('邻桶代理')
    expect(r.bucket.city).toBe('hangzhou')
  })

  it('成都×ops 全未命中 → national_fallback + 代理(标签必须随行,spec §5.2)', () => {
    const r = resolveBucket('chengdu', 'ops', false)
    expect(r.proxied).toBe(true)
    expect(r.label).toBe('全国兜底代理')
    expect(r.bucket.city).toBe('national')
  })

  it('hangzhou×pm 非 AI → hangzhou_pm 单源', () => {
    const r = resolveBucket('hangzhou', 'pm', false)
    expect(r.proxied).toBe(false)
    expect(r.bucket.sources).toHaveLength(1)
  })
})

describe('cohortP50P90:年限×学历调整(乘法,edu_applied 防双计)', () => {
  it('hangzhou_pm_ai 5-10y masters:两源均 edu_applied → 不再上浮,原值返回', () => {
    const { bucket } = resolveBucket('hangzhou', 'pm', true)
    const pts = cohortP50P90(bucket, '5-10y', 'masters')
    expect(pts[0].p50).toBe(362000)
    expect(pts[0].p90).toBe(645000)
    expect(pts[1].p50).toBe(520000)
    expect(pts[1].p90).toBe(930000)
  })

  it('hangzhou_pm 3-5y bachelor:355000×0.9 = 319500', () => {
    const { bucket } = resolveBucket('hangzhou', 'pm', false)
    expect(cohortP50P90(bucket, '3-5y', 'bachelor')[0].p50).toBe(319500)
  })

  it('hangzhou_pm 3-5y masters:未标记源上浮 → 319500×1.25 = 399375', () => {
    const { bucket } = resolveBucket('hangzhou', 'pm', false)
    expect(cohortP50P90(bucket, '3-5y', 'masters')[0].p50).toBe(399375)
  })

  it('hangzhou_func 3-5y bachelor:167000×0.9 = 150300', () => {
    const { bucket } = resolveBucket('hangzhou', 'func', false)
    expect(cohortP50P90(bucket, '3-5y', 'bachelor')[0].p50).toBe(150300)
  })

  it('每个 cohort 点保留完整 citation 元数据', () => {
    const { bucket } = resolveBucket('hangzhou', 'pm', true)
    for (const pt of cohortP50P90(bucket, '5-10y', 'masters')) {
      expect(hasCitation(pt.source)).toBe(true)
    }
  })
})
