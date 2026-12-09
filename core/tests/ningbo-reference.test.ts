import { describe, expect, it } from 'vitest'
import { REFERENCE_DATASETS, findRefs } from '../src/data/reference'

const NB = REFERENCE_DATASETS.filter((d) => d.source.id === 'nb-2024-report')

describe('宁波官方价位(2024 工资,#11 第五城)', () => {
  it('四数据集 418 条:行业19(含全行业)+学历6+岗位等级16+职业大表377', () => {
    expect(NB.map((d) => d.records.length).sort((a, b) => b - a)).toEqual([377, 19, 16, 6])
    for (const ds of NB) {
      expect(ds.source.period).toBe('2024')
      expect(ds.source.limits).toContain('互证记录')
      for (const r of ds.records) expect(r.dims[0]).toEqual({ type: 'city', value: '宁波' })
    }
  })

  it('锚自双通道互证的存档:全行业 [53544, 90264, 205528];博士 P50=357,000;企业董事 [78524, 221700, 634829]', () => {
    const all = findRefs([{ type: 'city', value: '宁波' }, { type: 'industry', value: '全行业' }], REFERENCE_DATASETS)
    expect(all[0].record.quantiles).toMatchObject({ p10: 53544, p50: 90264, p90: 205528 })
    const phd = findRefs([{ type: 'city', value: '宁波' }, { type: 'education', value: '博士研究生及以上' }], REFERENCE_DATASETS)
    expect(phd[0].record.quantiles!.p50).toBe(357000)
    const dir = findRefs([{ type: 'city', value: '宁波' }, { type: 'occupation', value: '企业董事' }], REFERENCE_DATASETS)
    expect(dir[0].record.quantiles).toMatchObject({ p10: 78524, p50: 221700, p90: 634829 })
  })

  it('学历梯度单调:博士 > 硕士 > 本科 > 专科 > 高中 > 初中(P50)', () => {
    const names = ['博士研究生及以上', '硕士研究生', '大学本科', '大学专科（高职、大专、高技）', '高中、中专或技校', '初中及以下']
    const p50s = names.map((n) =>
      findRefs([{ type: 'city', value: '宁波' }, { type: 'education', value: n }], REFERENCE_DATASETS)[0].record.quantiles!.p50,
    )
    expect(p50s).toEqual([...p50s].sort((a, b) => b - a))
  })
})
