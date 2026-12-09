/** 统一参照记录格式(#7/#8):官方条件表与 offer 口径层共用,按 caliber 分层展示 */

export type RefDimType =
  | 'city' | 'province' | 'industry' | 'occupation' | 'education' | 'tenure'
  | 'skillLevel' | 'mgmtLevel' | 'positionLevel' | 'company' | 'offerLevel'

export interface RefDim {
  type: RefDimType
  value: string
}

/** 官方五分位形态(元/年) */
export interface RefQuantiles {
  p10: number
  p25: number
  p50: number
  p75: number
  p90: number
}

/** offer/报告区间形态(元/年),note 如「白菜–SSP」 */
export interface RefRange {
  low: number
  high: number
  note?: string
}

export type RefCaliber =
  | 'official-payroll'   // 人社部门企业调查,在职实发工资总额(含加班)
  | 'offer-package'      // 社区爆料/汇总的校招或跳槽 offer 总包
  | 'headhunter'         // 猎头年度指南(偏高)
  | 'report-summary'     // 公开报告摘要(引用级)
  | 'job-posting'        // 招聘挂牌(虚价)

export interface RefRecord {
  id: string
  dims: RefDim[]
  /** 二选一:官方表给 quantiles,offer/报告给 range */
  quantiles?: RefQuantiles
  range?: RefRange
  caliber: RefCaliber
  /** 工资实际年份(区别于报告发布年份) */
  period: string
  sourceId: string
}

export interface RefSource {
  id: string
  label: string
  publisher: string
  url?: string
  attachment?: string
  published: string
  period: string
  caliber: RefCaliber
  unit: 'CNY/year'
  sample?: string
  /** 口径局限,展示必带 */
  limits: string
}

export interface RefDataset {
  source: RefSource
  records: RefRecord[]
}
