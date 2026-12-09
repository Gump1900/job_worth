import type { JobInput } from './model'
import { backgroundReferences, type BackgroundReference } from './background-reference'
import {
  SALARY_DATASETS,
  locateQuantile,
  salaryDatasetsForCity,
  suggestSalaryRows,
  type SalaryDataset,
  type SalaryRow,
} from './salary-reference'

export type MarketMatchKind =
  | 'city-occupation'
  | 'city-background'
  | 'region-occupation'
  | 'region-background'
  | 'national-occupation'

export interface UnifiedMarketMatch {
  /** 唯一标识：salary:<datasetId>:<rowId> 或 ref:<sourceId>:<recordId> */
  key: string
  title: string
  scope: string
  matchedLabel: string
  kind: MarketMatchKind
  priority: number
  quantiles: [number, number, number, number, number]
  lower: number
  upper: number
  medianRatio: number
  rangeLabel: string
  period: string
  published: string
  publisher: string
  url?: string
  limits: string
}

function classifyBackgroundHit(hit: BackgroundReference): { kind: MarketMatchKind; priority: number } {
  const types = new Set(hit.record.dims.map((d) => d.type))
  const isCity = types.has('city')
  if (isCity && types.has('occupation')) return { kind: 'city-occupation', priority: 100 }
  if (isCity && types.has('industry') && types.has('education')) return { kind: 'city-background', priority: 90 }
  if (isCity && types.has('education') && types.has('tenure')) return { kind: 'city-background', priority: 88 }
  if (isCity && types.has('education')) return { kind: 'city-background', priority: 82 }
  if (isCity && types.has('tenure')) return { kind: 'city-background', priority: 78 }
  if (isCity && types.has('industry')) return { kind: 'city-background', priority: 72 }
  if (types.has('occupation')) return { kind: 'region-occupation', priority: 64 }
  return { kind: 'region-background', priority: 58 }
}

function classifySalaryDataset(ds: SalaryDataset, exact: boolean): { kind: MarketMatchKind; priority: number } {
  if (ds.id === 'shenzhen' || ds.id === 'guangzhou') {
    return { kind: 'city-occupation', priority: exact ? 105 : 95 }
  }
  if (ds.id === 'jiangsu') {
    return { kind: 'region-occupation', priority: exact ? 68 : 62 }
  }
  return { kind: 'national-occupation', priority: exact ? 52 : 45 }
}

function fromSalaryRow(ds: SalaryDataset, row: SalaryRow, cash: number, exact: boolean): UnifiedMarketMatch {
  const pos = locateQuantile(row.values, cash)
  const { kind, priority } = classifySalaryDataset(ds, exact)
  return {
    key: `salary:${ds.id}:${row.id}`,
    title: `${ds.label} · ${row.name}`,
    scope: ds.scope,
    matchedLabel: row.name,
    kind,
    priority,
    quantiles: row.values as [number, number, number, number, number],
    ...pos,
    period: ds.period,
    published: ds.published,
    publisher: ds.publisher,
    url: ds.url,
    limits: ds.limits,
  }
}

/**
 * 统一市场参照检索：
 * 同时查询 4 张主职业薪资表（全国/深圳/广州/江苏）与 9 地区官方条件参照表（含学历/工龄/行业/职业切片），
 * 按同城职业 > 同城交叉背景 > 同城学历/工龄 > 省级/区域 > 全国排序。
 */
export function matchMarketReferences(p: JobInput, cash: number): UnifiedMarketMatch[] {
  if (!Number.isFinite(cash) || cash <= 0) return []
  const matches: UnifiedMarketMatch[] = []
  const seen = new Set<string>()

  // 1) 主职业薪资表（按所在城市过滤同城/省级 + 全国）
  const title = p.jobTitle.trim()
  if (title) {
    for (const ds of salaryDatasetsForCity(p.city)) {
      const exactRow = ds.rows.find((r) => r.name === title)
      if (exactRow) {
        const m = fromSalaryRow(ds, exactRow, cash, true)
        if (!seen.has(m.key)) {
          seen.add(m.key)
          matches.push(m)
        }
      } else {
        const suggested = suggestSalaryRows(ds, title)[0]
        if (suggested) {
          const m = fromSalaryRow(ds, suggested, cash, false)
          if (!seen.has(m.key)) {
            seen.add(m.key)
            matches.push(m)
          }
        }
      }
    }
  }

  // 2) 多地区官方条件表（杭州、深圳、宁波、西安、重庆、川渝的学历/工龄/行业/职业切片）
  for (const hit of backgroundReferences(p)) {
    const q = hit.record.quantiles
    if (!q) continue
    const values: [number, number, number, number, number] = [q.p10, q.p25, q.p50, q.p75, q.p90]
    const pos = locateQuantile(values, cash)
    const { kind, priority } = classifyBackgroundHit(hit)
    const dimsText = hit.record.dims.map((d) => d.value).join(' · ')
    const key = `ref:${hit.dataset.source.id}:${hit.record.id}`
    if (seen.has(key)) continue
    seen.add(key)
    matches.push({
      key,
      title: `${hit.dataset.source.label} · ${dimsText}`,
      scope: hit.dataset.source.label,
      matchedLabel: dimsText,
      kind,
      priority,
      quantiles: values,
      ...pos,
      period: hit.record.period,
      published: hit.dataset.source.published,
      publisher: hit.dataset.source.publisher,
      url: hit.dataset.source.url,
      limits: hit.dataset.source.limits,
    })
  }

  return matches.sort((a, b) => b.priority - a.priority || a.title.localeCompare(b.title, 'zh-Hans-CN'))
}

/** 根据显式选择的 key 或最高优先级自动挑选主参考切片 */
export function resolvePrimaryReference(
  p: JobInput,
  cash: number,
  selectedKey?: string | null,
): { primary: UnifiedMarketMatch | null; all: UnifiedMarketMatch[] } {
  const all = matchMarketReferences(p, cash)
  if (selectedKey) {
    const direct = all.find((m) => m.key === selectedKey)
    if (direct) return { primary: direct, all }
    if (selectedKey.startsWith('salary:')) {
      const [, dsId, rowId] = selectedKey.split(':')
      const ds = SALARY_DATASETS.find((d) => d.id === dsId)
      const row = ds?.rows.find((r) => r.id === rowId)
      if (ds && row && Number.isFinite(cash) && cash > 0) {
        const manual = fromSalaryRow(ds, row, cash, true)
        return { primary: manual, all: [manual, ...all] }
      }
    }
  }
  return { primary: all[0] ?? null, all }
}
