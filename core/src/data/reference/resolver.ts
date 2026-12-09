import type { RefDataset, RefDim, RefRecord } from './schema'

export interface RefHit {
  dataset: RefDataset
  record: RefRecord
}

const keyOf = (dims: RefDim[]) =>
  dims
    .map((d) => `${d.type}:${d.value}`)
    .sort()
    .join('|')

/**
 * 精确口径检索:查询的维度种类与取值须与记录完全一致(记录不比查询粗、不比查询细),
 * 避免聚合歧义。调用方按需要的 cohort 精确请求,如:
 *   findRefs([{city:'shenzhen'},{industry:'制造业'},{education:'大学本科'}], ...)
 */
export function findRefs(query: RefDim[], datasets: RefDataset[]): RefHit[] {
  const want = keyOf(query)
  const hits: RefHit[] = []
  for (const dataset of datasets) {
    for (const record of dataset.records) {
      if (keyOf(record.dims) === want) hits.push({ dataset, record })
    }
  }
  return hits
}

/** 按口径分组(报告端"在职实发 / offer 总包 / 猎头"分层展示用) */
export function groupByCaliber(hits: RefHit[]): Record<string, RefHit[]> {
  const groups: Record<string, RefHit[]> = {}
  for (const hit of hits) {
    ;(groups[hit.dataset.source.caliber] ??= []).push(hit)
  }
  return groups
}
