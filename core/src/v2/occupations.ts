import { SALARY_DATASETS } from './salary-reference'
import { JOB_SUGGESTIONS, COMMON_JOBS } from './taxonomy'

export interface OccupationOption {
  name: string
  /** 该职业名出现的官方数据集 id(提示参考数据可用范围) */
  datasets: string[]
}

export interface OccupationGroup {
  id: 'recommended' | 'official' | 'common'
  label: string
  options: OccupationOption[]
}

const CUSTOM = '__custom'

/**
 * 岗位下拉全量词典(#4-A1):
 * - 本行业推荐:既有 JOB_SUGGESTIONS(按已选行业,行业未选则空)
 * - 官方职业:四张官方表的职业名并集去重(835 行 → 去重后按名称排序),标注来源数据集
 * - 通用职业:COMMON_JOBS 兜底常用词
 * 选官方职业名可被报告页参考匹配直接命中;「其他,自行填写」兜底。
 */
export function occupationGroups(industry: string, includeOfficial = true): OccupationGroup[] {
  const official = new Map<string, Set<string>>()
  for (const ds of SALARY_DATASETS) {
    for (const row of ds.rows) {
      if (!official.has(row.name)) official.set(row.name, new Set())
      official.get(row.name)!.add(ds.id)
    }
  }
  const officialOptions: OccupationOption[] = [...official.entries()]
    .map(([name, sets]) => ({ name, datasets: [...sets].sort() }))
    .sort((a, b) => a.name.localeCompare(b.name, 'zh-Hans-CN'))

  const recommended = (JOB_SUGGESTIONS[industry] ?? [])
    .filter((n) => n && n.length >= 2)
    .map<OccupationOption>((name) => ({
      name,
      datasets: official.has(name) ? [...official.get(name)!].sort() : [],
    }))

  const recommendedNames = new Set(recommended.map(o => o.name))
  const common = COMMON_JOBS.filter(name => !recommendedNames.has(name)).map<OccupationOption>((name) => ({
    name,
    datasets: official.has(name) ? [...official.get(name)!].sort() : [],
  }))

  const groups: OccupationGroup[] = [{ id: 'recommended', label: '本行业常见', options: recommended }]
  if (includeOfficial) groups.push({ id: 'official', label: '官方职业参考(全量)', options: officialOptions })
  groups.push({ id: 'common', label: '跨行业通用岗位', options: common })
  return groups.filter((g) => g.options.length > 0)
}

export const CUSTOM_OPTION = CUSTOM

/** 用户确认的岗位名是否直接命中某官方表(命中即可自动带出参考分位) */
export function officialDatasetsFor(jobTitle: string): string[] {
  const hit = SALARY_DATASETS.filter((d) => d.rows.some((r) => r.name === jobTitle))
  return hit.map((d) => d.id)
}
