import { describe, expect, it } from 'vitest'
import { REFERENCE_DATASETS, findRefs } from '../src/data/reference'

const CQ = REFERENCE_DATASETS.filter((d) => d.source.id === 'cq-2024-report')

describe('重庆官方价位(2024 工资,#11 第三城)', () => {
  it('三数据集 95 条:行业 19(含全行业)+ 职业中类 64 + 岗位等级 12', () => {
    expect(CQ.map((d) => d.records.length).sort((a, b) => b - a)).toEqual([64, 19, 12])
    for (const ds of CQ) {
      expect(ds.source.period).toBe('2024')
      expect(ds.source.sample).toContain('5731')
      for (const r of ds.records) expect(r.dims[0]).toEqual({ type: 'city', value: '重庆' })
    }
  })

  it('锚自发布稿叙述文字(独立于表格):全行业中位数 62,308;企业单位负责人 [52k, 93,793, 228,249](表内带脚注星号,解析名已剥)', () => {
    const all = findRefs(
      [{ type: 'city', value: '重庆' }, { type: 'industry', value: '全行业' }],
      REFERENCE_DATASETS,
    )
    expect(all[0].record.quantiles!.p50).toBe(62308)
    const head = findRefs(
      [{ type: 'city', value: '重庆' }, { type: 'occupation', value: '企业单位负责人' }],
      REFERENCE_DATASETS,
    )
    expect(head[0].record.quantiles).toMatchObject({ p10: 52000, p50: 93793, p90: 228249 })
  })

  it('岗位等级 12 项中位数与发布稿叙述逐一相等', () => {
    const expect50: Record<string, number> = {
      高层管理岗: 101754, 中层管理岗: 89602, 基层管理岗: 80000, 管理类员工岗: 57786,
      高级职称: 107564, 中级职称: 77400, 初级职称: 65540,
      高级技师及以上: 98274, 技师: 81345, 高级技能: 70290, 中级技能: 68278, 初级技能: 57862,
    }
    for (const [name, p50] of Object.entries(expect50)) {
      const hit = findRefs(
        [{ type: 'city', value: '重庆' }, { type: 'positionLevel', value: name }],
        REFERENCE_DATASETS,
      )
      expect(hit, name).toHaveLength(1)
      expect(hit[0].record.quantiles!.p50, name).toBe(p50)
    }
  })
})
