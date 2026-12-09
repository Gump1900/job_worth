import national from '../data/salary/national.json'
import shenzhen from '../data/salary/shenzhen.json'
import guangzhou from '../data/salary/guangzhou.json'
import jiangsu from '../data/salary/jiangsu.json'

export interface SalaryRow {
  id: string
  name: string
  values: number[]
}

export interface SalaryDataset {
  id: string
  label: string
  scope: string
  cities: string[]
  period: string
  published: string
  publisher: string
  url: string
  attachment?: string
  table: string
  sample: string
  limits: string
  rows: SalaryRow[]
}

export const SALARY_DATASETS: SalaryDataset[] = [
  {
    id: 'shenzhen',
    label: '深圳职业工资价位',
    scope: '深圳市企业职工',
    cities: ['shenzhen'],
    period: '2024',
    published: '2026-04-14',
    publisher: '深圳市人力资源和社会保障局',
    url: 'https://hrss.sz.gov.cn/gkmlpt/content/12/12735/mpost_12735120.html',
    attachment: 'https://hrss.sz.gov.cn/attachment/1/1703/1703629/12735120.pdf',
    table: '整体工资价位 → 分职业细类，报告正文7–15页',
    sample: '整体调查4794家企业、19个行业门类；公开单元企业≥20家、员工≥100人。各职业具体样本量未披露。',
    limits: '2025为报告名称年份，工资实际属于2024年。覆盖企业支付工资的劳动者，不代表机关、事业单位或自由职业；未按你的工龄、职级或行业进一步匹配。',
    rows: shenzhen,
  },
  {
    id: 'guangzhou',
    label: '广州职业工资价位',
    scope: '广州市企业职工',
    cities: ['guangzhou'],
    period: '2024',
    published: '2025-12-31',
    publisher: '广州市人力资源和社会保障局',
    url: 'https://rsj.gz.gov.cn/zzzq/tzgg/content/post_10619690.html',
    attachment: 'https://rsj.gz.gov.cn/attachment/7/7952/7952736/10619689.pdf',
    table: '第二部分 → 分职业工资价位，正文17–33页',
    sample: '整体调查5009家企业、逾69万从业人员；公开单元企业≥10家、职工≥20人。各职业具体样本量未披露。',
    limits: '2025为报告名称年份，工资实际属于2024年。企业工资口径，不代表公立事业单位、政府或自雇收入；未进一步匹配年限、职级和行业。',
    rows: guangzhou,
  },
  {
    id: 'jiangsu',
    label: '江苏职业工资价位',
    scope: '江苏省企业职工',
    cities: ['nanjing', 'suzhou'],
    period: '2024',
    published: '2025-12-23',
    publisher: '江苏省人力资源和社会保障厅',
    url: 'https://jshrss.jiangsu.gov.cn/art/2025/12/23/art_78504_11697821.html',
    attachment: 'https://jshrss.jiangsu.gov.cn/module/download/downfile.jsp?classid=0&filename=1b2408df7aa44d7d89580aa530490952.pdf',
    table: '表1：分职业中类企业从业人员工资价位',
    sample: '全省分层PPS抽样，按地区、行业门类分层并加权。公开表未披露各职业样本量。',
    limits: '省级职业中类参考，不是南京或苏州单城排名；企业口径，不适用于机关事业单位和自雇。',
    rows: jiangsu,
  },
  {
    id: 'national',
    label: '全国企业职业工资价位',
    scope: '全国企业从业人员',
    cities: [],
    period: '2025',
    published: '2026-07-08',
    publisher: '人力资源和社会保障部',
    url: 'https://www.mohrss.gov.cn/SYrlzyhshbzb/laodongguanxi_/fwyd/202607/t20260708_579822.html',
    table: '表1-1：分职业中类企业从业人员工资价位（61类全量）',
    sample: '全国分层PPS抽样，按地区和行业门类分层；各职业具体样本量未公开。',
    limits: '全国职业中类参考，不能称为你所在城市、同职级或同行业的排名；教学人员仅指企业教学人员，不涵盖公立学校教师。已按人社部发布页一手存档逐行复核重建（docs/data-sources/archives/national-2025-salary.md）。',
    rows: national,
  },
]

export const SALARY_QUANTILES = [10, 25, 50, 75, 90] as const

export function locateQuantile(values: readonly number[], cash: number) {
  if (!Number.isFinite(cash) || cash <= 0) throw new RangeError('对标现金收入须为正数')
  if (values.length !== 5 || values.some((v, i, a) => !Number.isFinite(v) || v <= 0 || (i > 0 && v < a[i - 1]))) {
    throw new RangeError('参考分位数据无效')
  }
  const exact = values
    .map((v, i) => (v === cash ? SALARY_QUANTILES[i] : null))
    .filter((q): q is typeof SALARY_QUANTILES[number] => q !== null)
  let lower = 0
  let upper = 100
  if (exact.length) {
    lower = Math.min(...exact)
    upper = Math.max(...exact)
  } else {
    for (let i = 0; i < 5; i++) {
      if (cash > values[i]) lower = SALARY_QUANTILES[i]
      else {
        upper = SALARY_QUANTILES[i]
        break
      }
    }
  }
  const rangeLabel =
    lower === upper
      ? `参考分布 P${lower}`
      : lower === 0
        ? '低于参考 P10'
        : upper === 100
          ? '高于参考 P90'
          : `介于参考 P${lower}–P${upper}`
  return { lower, upper, medianRatio: cash / values[2], rangeLabel }
}

export function salaryDatasetsForCity(city: string) {
  return SALARY_DATASETS.filter((s) => s.cities.includes(city) || s.id === 'national')
}

export function salaryReference(id: string, rowId: string, cash: number) {
  const dataset = SALARY_DATASETS.find((d) => d.id === id)
  const row = dataset?.rows.find((r) => r.id === rowId)
  if (!dataset || !row) throw new RangeError('请确认一个内置职业参考')
  return { dataset, row, ...locateQuantile(row.values, cash) }
}

// Suggestions only; users confirm a source category. No fabricated city or education multipliers.
export const JOB_TITLE_ALIASES: Record<string, string[]> = {
  护士: ['护理人员', '卫生专业技术人员'],
  医生: ['临床和口腔医师', '卫生专业技术人员'],
  教师: ['教学人员', '文化和教育服务人员'],
  数控技工: ['多工序数控机床操作调整工', '车工', '机械制造基础加工人员'],
  生产操作工: ['机械制造基础加工人员', '生产辅助人员'],
  货车司机: ['货运汽车驾驶员', '道路运输服务人员', '交通运输'],
  司机: ['汽车驾驶员', '道路运输服务人员', '交通运输'],
  配送员: ['邮政和快递服务人员', '道路运输服务人员'],
  企业财务: ['会计专业人员', '经济和金融专业人员'],
  财务: ['会计专业人员', '经济和金融专业人员'],
  会计: ['会计专业人员', '经济和金融专业人员'],
  销售顾问: ['销售人员', '营销员', '批发与零售服务人员'],
  销售: ['销售人员', '营销员', '批发与零售服务人员'],
  程序员: ['计算机软件工程技术人员', '软件和信息技术服务人员', '信息传输'],
  软件工程师: ['计算机软件工程技术人员', '软件和信息技术服务人员', '信息传输'],
  测试工程师: ['计算机软件测试员', '计算机软件工程技术人员', '软件和信息技术服务人员'],
  运维工程师: ['信息通信网络运行管理人员', '信息通信网络维护人员', '软件和信息技术服务人员'],
  数据分析师: ['信息传输', '软件和信息技术服务人员', '经济专业人员'],
  设计师: ['工业（产品）设计工程技术人员', '工艺美术与创意设计专业人员', '专业化设计服务人员'],
  产品经理: ['项目管理工程技术人员', '软件和信息技术服务人员', '信息传输'],
  项目经理: ['项目管理工程技术人员', '企业管理人员'],
  人力资源: ['人力资源服务人员', '人力资源专业人员'],
  行政: ['行政事务处理人员', '行政办事人员'],
  采购: ['采购员', '批发与零售服务人员'],
  律师: ['律师', '法律专业人员'],
  保安: ['保安员', '保卫管理员', '安全和消防'],
  厨师: ['中式烹调师', '餐饮服务人员', '住宿和餐饮'],
  电工: ['电工', '电气机械和器材制造人员'],
}

export function suggestSalaryRows(dataset: SalaryDataset, jobTitle: string) {
  const title = jobTitle.trim()
  if (!title) return []
  const terms = [title, ...(JOB_TITLE_ALIASES[title] ?? [])].filter(Boolean)
  const scored: Array<{ row: SalaryRow; rank: number }> = []
  for (const row of dataset.rows) {
    let best = Infinity
    for (let i = 0; i < terms.length; i++) {
      const t = terms[i]
      if (row.name === t) best = Math.min(best, i * 10)
      else if (row.name.includes(t)) best = Math.min(best, i * 10 + 1)
    }
    if (best < Infinity) scored.push({ row, rank: best })
  }
  return scored.sort((a, b) => a.rank - b.rank).map((s) => s.row)
}
