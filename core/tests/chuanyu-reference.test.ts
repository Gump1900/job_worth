import { describe, expect, it } from 'vitest'
import { REFERENCE_DATASETS, findRefs } from '../src/data/reference'

const CY = REFERENCE_DATASETS.filter((d) => d.source.id === 'cqsc-2025-report')

describe('川渝联合价位(2025 工资,#11 第四份,省级区域口径)', () => {
  it('五数据集 119 条,scope=province:川渝地区,limits 必须声明区域口径', () => {
    expect(CY.map((d) => d.records.length).sort((a, b) => b - a)).toEqual([68, 21, 19, 6, 5])
    for (const ds of CY) {
      expect(ds.source.period).toBe('2025')
      expect(ds.source.limits).toContain('川渝联合区域口径')
      for (const r of ds.records) expect(r.dims[0]).toEqual({ type: 'province', value: '川渝地区' })
    }
  })

  it('锚自存档:学历博士 [99,322, 162,000, 335,680];工龄 0~3年 [36,000, 57,600, 114,492]', () => {
    const phd = findRefs(
      [{ type: 'province', value: '川渝地区' }, { type: 'education', value: '博士研究生及以上' }],
      REFERENCE_DATASETS,
    )
    expect(phd[0].record.quantiles).toMatchObject({ p10: 99322, p50: 162000, p90: 335680 })
    const junior = findRefs(
      [{ type: 'province', value: '川渝地区' }, { type: 'tenure', value: '0~3年' }],
      REFERENCE_DATASETS,
    )
    expect(junior[0].record.quantiles).toMatchObject({ p10: 36000, p50: 57600, p90: 114492 })
  })

  it('脚注号剥离:职业中类首行为「企业单位负责人」(无尾随数字)', () => {
    const head = findRefs(
      [{ type: 'province', value: '川渝地区' }, { type: 'occupation', value: '企业单位负责人' }],
      REFERENCE_DATASETS,
    )
    expect(head).toHaveLength(1)
    expect(head[0].record.quantiles).toMatchObject({ p10: 48000, p50: 90819, p90: 231750 })
  })

  it('工龄梯度单调(0~3 → 11~20 年 P50 递增;20年以上自然回落照录)', () => {
    const seq = ['0~3年', '4~5年', '6~10年', '11~20年']
    const p50s = seq.map((t) =>
      findRefs([{ type: 'province', value: '川渝地区' }, { type: 'tenure', value: t }], REFERENCE_DATASETS)[0]
        .record.quantiles!.p50,
    )
    expect(p50s).toEqual([...p50s].sort((a, b) => a - b))
  })
})
