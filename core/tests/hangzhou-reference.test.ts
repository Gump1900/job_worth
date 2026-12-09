import { describe, expect, it } from 'vitest'
import { REFERENCE_DATASETS, findRefs } from '../src/data/reference'

const HZ = REFERENCE_DATASETS.filter((d) => d.source.id === 'hz-2023-report')

describe('杭州官方价位(2022 工资,#11 首城)', () => {
  it('五数据集入库,全部标注 2022 属期与提取方式局限', () => {
    expect(HZ.map((d) => d.source.period)).toEqual(Array(HZ.length).fill('2022'))
    for (const ds of HZ) {
      expect(ds.source.limits).toContain('Exa 文本提取')
      expect(ds.source.caliber).toBe('official-payroll')
      for (const r of ds.records) {
        const v = r.quantiles!
        expect([v.p10, v.p25, v.p50, v.p75, v.p90]).toEqual(
          [v.p10, v.p25, v.p50, v.p75, v.p90].sort((a, b) => a - b),
        )
        expect(r.dims[0]).toEqual({ type: 'city', value: '杭州' })
      }
    }
  })

  it('抽验与存档原文一致:工程技术人员(中类)P50=115,600;大学本科 P50=162,899', () => {
    const eng = findRefs(
      [{ type: 'city', value: '杭州' }, { type: 'occupation', value: '工程技术人员' }],
      REFERENCE_DATASETS,
    )
    expect(eng[0].record.quantiles).toMatchObject({ p10: 54000, p50: 115600, p90: 274990 })
    const bachelor = findRefs(
      [{ type: 'city', value: '杭州' }, { type: 'education', value: '大学本科' }],
      REFERENCE_DATASETS,
    )
    expect(bachelor[0].record.quantiles!.p50).toBe(162899)
  })

  it('职业中类 63 条、小类 298 条、行业×学历 107 条且无拼接污染;城市维度隔离', () => {
    expect(HZ.find((d) => d.records.length === 63)).toBeTruthy()
    expect(HZ.find((d) => d.records.length === 298)).toBeTruthy()
    expect(HZ.find((d) => d.records.length === 107)).toBeTruthy()
    // 信息传输、软件和信息技术服务业 × 大学本科（此前因多行粘连丢失，重导后完整恢复）
    const hzIt = findRefs(
      [{ type: 'city', value: '杭州' }, { type: 'industry', value: '信息传输、软件和信息技术服务业' }, { type: 'education', value: '大学本科' }],
      REFERENCE_DATASETS,
    )
    expect(hzIt).toHaveLength(1)
    expect(hzIt[0].record.quantiles!.p50).toBeGreaterThan(100000)
    // 深圳的「城市×学历」聚合记录来自学历×工龄表的组头行——正确行为,与杭州同名维度不混
    const szBachelor = findRefs(
      [{ type: 'city', value: '深圳' }, { type: 'education', value: '大学本科' }],
      REFERENCE_DATASETS,
    )
    expect(szBachelor).toHaveLength(1)
    expect(szBachelor[0].dataset.source.id).toBe('sz-2025-report')
    const hzIe = findRefs(
      [{ type: 'city', value: '杭州' }, { type: 'industry', value: '农、林、牧、渔业' }, { type: 'education', value: '大学本科' }],
      REFERENCE_DATASETS,
    )
    expect(hzIe[0].record.quantiles!.p50).toBe(91962)
  })
})
