import { describe, expect, it } from 'vitest'
import { REFERENCE_DATASETS, findRefs } from '../src/data/reference'

const XA = REFERENCE_DATASETS.filter((d) => d.source.id === 'xa-2025-report')

describe('西安官方价位(2024 工资,#11 第二城)', () => {
  it('三数据集 631 条:175 职业小类 + 437 行业×职业(15 行业) + 19 岗位等级', () => {
    expect(XA.map((d) => d.records.length).sort((a, b) => b - a)).toEqual([437, 175, 19])
    const io = XA.find((d) => d.records.length === 437)!
    const industries = new Set(io.records.map((r) => r.dims[1].value))
    expect(industries.size).toBe(15)
    expect(industries.has('信息传输、软件和信息技术服务业')).toBe(true)
    for (const ds of XA) {
      expect(ds.source.period).toBe('2024')
      expect(ds.source.limits).toContain('zai web-reader')
      for (const r of ds.records) {
        expect(r.dims[0]).toEqual({ type: 'city', value: '西安' })
        const v = r.quantiles!
        expect([v.p10, v.p25, v.p50, v.p75, p90(v)]).toEqual(
          [v.p10, v.p25, v.p50, v.p75, p90(v)].sort((a, b) => a - b),
        )
      }
    }
  })

  it('抽验与存档原文一致:企业负责人 [48k, 89.4k, 243.6k];管理岗位等级 P50=77,244', () => {
    const head = findRefs(
      [{ type: 'city', value: '西安' }, { type: 'occupation', value: '企业负责人' }],
      REFERENCE_DATASETS,
    )
    expect(head[0].record.quantiles).toMatchObject({ p10: 48000, p50: 89443, p90: 243600 })
    const mgmt = findRefs(
      [{ type: 'city', value: '西安' }, { type: 'positionLevel', value: '管理岗位等级' }],
      REFERENCE_DATASETS,
    )
    expect(mgmt[0].record.quantiles!.p50).toBe(77244)
  })

  it('行业×职业可精确检索:西安×制造业×汽车整车制造人员(锚自制造业节,与175行总表同名行数值不同)', () => {
    const hit = findRefs(
      [
        { type: 'city', value: '西安' },
        { type: 'industry', value: '制造业' },
        { type: 'occupation', value: '汽车整车制造人员' },
      ],
      REFERENCE_DATASETS,
    )
    expect(hit).toHaveLength(1)
    expect(hit[0].record.quantiles).toMatchObject({ p10: 50878, p50: 86055, p90: 123161 })
  })
})

function p90(v: { p90: number }) {
  return v.p90
}
