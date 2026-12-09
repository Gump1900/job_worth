import { describe, expect, it } from 'vitest'
import { CUSTOM_OPTION, occupationGroups, officialDatasetsFor } from '../src/v2/occupations'

describe('岗位全量词典(#4-A1)', () => {
  it('官方职业组 = 四表职业名去重并集,每项带来源数据集', () => {
    const groups = occupationGroups('Q')
    const official = groups.find((g) => g.id === 'official')!
    expect(official.options.length).toBeGreaterThanOrEqual(490) // 实测:835 行跨表去重后约 501 个职业名
    const names = new Set(official.options.map((o) => o.name))
    expect(names.size).toBe(official.options.length) // 无重复
    for (const o of official.options) expect(o.datasets.length).toBeGreaterThanOrEqual(1)
  })

  it('本行业推荐随行业变化;未选行业时该组不出现', () => {
    expect(occupationGroups('Q').find((g) => g.id === 'recommended')!.options.map((o) => o.name)).toContain('护士')
    expect(occupationGroups('').find((g) => g.id === 'recommended')).toBeUndefined()
  })

  it('同名职业跨表时来源合并;官方名可被直接命中', () => {
    const official = occupationGroups('C').find((g) => g.id === 'official')!
    const accounting = official.options.find((o) => o.name === '会计专业人员')!
    expect(accounting.datasets).toContain('guangzhou')
    expect(officialDatasetsFor('护理人员')).toEqual(expect.arrayContaining(['shenzhen', 'guangzhou']))
    expect(officialDatasetsFor('不存在的职业')).toEqual([])
  })
})

it('表单精简模式仅展示行业推荐与去重通用岗位,不铺开官方词典', () => {
  const groups = occupationGroups('Q', false)
  expect(groups.some(g => g.id === 'official')).toBe(false)
  expect(groups[0].id).toBe('recommended')
  const names = groups.flatMap(g => g.options.map(o => o.name))
  expect(names).toContain('护士')
  expect(new Set(names).size).toBe(names.length)
})
