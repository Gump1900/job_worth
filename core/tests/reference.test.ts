import { describe, expect, it } from 'vitest'
import { REFERENCE_DATASETS, findRefs, groupByCaliber } from '../src/data/reference'
import type { RefDataset, RefDim } from '../src/data/reference'

const OFFICIAL: RefDataset[] = REFERENCE_DATASETS.filter((d) => d.source.caliber === 'official-payroll')

const q = (...dims: Array<[string, string]>): RefDim[] =>
  dims.map(([type, value]) => ({ type: type as RefDim['type'], value }))

describe('官方条件维度表(#7 统一参照格式)', () => {
  it('全量记录:五分位正数严格递增,元数据完整(深圳三表为锚点断言)', () => {
    const SZ = OFFICIAL.filter((d) => d.source.id === 'sz-2025-report')
    expect(SZ).toHaveLength(3)
    for (const ds of OFFICIAL) {
      expect(ds.source.url).toMatch(/^https?:\/\//)
      expect(ds.source.limits.length).toBeGreaterThan(10)
      for (const r of ds.records) {
        const v = r.quantiles!
        expect([v.p10, v.p25, v.p50, v.p75, v.p90]).toEqual(
          [v.p10, v.p25, v.p50, v.p75, v.p90].sort((a, b) => a - b),
        )
        expect(v.p10).toBeGreaterThan(0)
        expect(r.caliber).toBe('official-payroll')
        expect(r.period).toBe(ds.source.period) // 属期随来源(深圳2024/杭州2022),不硬编码
        expect(['city', 'province']).toContain(r.dims[0].type) // 地理范围维度打头(城市或省级区域口径)
        expect(r.sourceId).toBe(ds.source.id)
        for (const dm of r.dims) {
          expect(dm.value.length).toBeGreaterThanOrEqual(2)
          expect(dm.value.length).toBeLessThanOrEqual(35)
          if (dm.type === 'occupation' || dm.type === 'industry' || dm.type === 'education') {
            expect(dm.value).not.toMatch(/\d{4,}/) // 防多行工资数字粘连污染
          }
        }
      }
      if (ds.source.id === 'sz-2025-report') {
        for (const r of ds.records) expect(r.dims[0]).toEqual({ type: 'city', value: '深圳' })
      }
    }
  })

  it('抽验与 PDF 原文逐位一致(2026-10-31 人工核对页码)', () => {
    // 深圳报告正文 p18 行业门类与学历表:制造业×大学本科
    const ie = findRefs(q(['city', '深圳'], ['industry', '制造业'], ['education', '大学本科']), REFERENCE_DATASETS)
    expect(ie[0].record.quantiles).toMatchObject({ p50: 152958, p75: 229300, p90: 333247 })
    // 正文 p6-7 学历与工龄表:硕士研究生×1(含)年以下
    const et = findRefs(q(['city', '深圳'], ['education', '硕士研究生'], ['tenure', '1（含）年以下']), REFERENCE_DATASETS)
    expect(et[0].record.quantiles!.p50).toBe(168000)
    // 正文 p6 管理岗位等级:中层管理岗
    const ml = findRefs(q(['city', '深圳'], ['mgmtLevel', '中层管理岗']), REFERENCE_DATASETS)
    expect(ml[0].record.quantiles!.p50).toBe(167040)
  })

  it('精确口径检索:查询与记录维度种类须完全一致,粗细不串', () => {
    const coarse = findRefs(q(['city', '深圳'], ['industry', '制造业']), REFERENCE_DATASETS)
    expect(coarse).toHaveLength(1) // 仅行业合计行,不带学历子行
    expect(coarse[0].record.quantiles!.p50).toBe(85520)
    expect(findRefs(q(['city', '深圳']), REFERENCE_DATASETS)).toHaveLength(0) // 无裸城市记录
    expect(findRefs(q(['city', '北京'], ['industry', '制造业']), REFERENCE_DATASETS)).toHaveLength(0)
  })

  it('工龄梯度单调:同学历下 P50 随工龄段递增', () => {
    const seq = ['1（含）年以下', '2～3年', '4～5年', '6～10年', '11年以上']
    const p50s = seq.map((t) =>
      findRefs(q(['city', '深圳'], ['education', '大学本科'], ['tenure', t]), REFERENCE_DATASETS)[0]
        .record.quantiles!.p50,
    )
    expect(p50s).toEqual([...p50s].sort((a, b) => a - b))
    expect(p50s[0]).toBeLessThan(p50s[4])
  })

  it('按口径分组:官方记录全部落 official-payroll,不混 offer 层', () => {
    const all = OFFICIAL.flatMap((ds) => ds.records.map((record) => ({ dataset: ds, record })))
    const groups = groupByCaliber(all)
    expect(Object.keys(groups)).toEqual(['official-payroll'])
    expect(groups['official-payroll']).toHaveLength(all.length)
  })
})
