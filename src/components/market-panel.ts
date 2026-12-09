import {
  SALARY_DATASETS,
  SALARY_QUANTILES,
  impliedTradeInsight,
  salaryDatasetsForCity,
  type JobInput,
  type UnifiedMarketMatch,
} from '../../core/src/index'
import { esc, yuan } from '../state'

const KIND_LABELS: Record<UnifiedMarketMatch['kind'], string> = {
  'city-occupation': '同城职业',
  'city-background': '同城背景（学历/工龄/行业）',
  'region-occupation': '省级/区域职业',
  'region-background': '省级/区域背景',
  'national-occupation': '全国企业职业',
}

export function renderMarketPanel(
  p: JobInput,
  cash: number,
  totalHours: number,
  primary: UnifiedMarketMatch | null,
  allMatches: UnifiedMarketMatch[],
): string {
  const outsideEnterprise =
    ['government', 'public-institution'].includes(p.unitNature) ||
    ['public-post', 'freelance', 'self-employed'].includes(p.employment)
  const totalMainRows = SALARY_DATASETS.reduce((n, s) => n + s.rows.length, 0)
  const cityDatasets = salaryDatasetsForCity(p.city)
  const activeDsId = primary?.key.startsWith('salary:') ? primary.key.split(':')[1] : cityDatasets[0].id
  const activeDs = cityDatasets.find((d) => d.id === activeDsId) ?? cityDatasets[0]

  const trade = primary ? impliedTradeInsight(cash, totalHours, primary.quantiles[2], p.timeReferenceHours ?? 2178) : null
  const hasEduSlice = allMatches.some((m) => m.matchedLabel.includes('本科') || m.matchedLabel.includes('硕士') || m.matchedLabel.includes('研究生') || m.matchedLabel.includes('专科') || m.matchedLabel.includes('高中') || m.matchedLabel.includes('初中'))

  return `
    <span class="eyebrow">MARKET BENCHMARK · 数据库对标与隐含交换账</span>
    <h3>和同背景 / 同职业官方数据比，你的位置在哪？</h3>
    <p class="helper">内置全国（61类）及深圳、广州、江苏、杭州、宁波、西安、重庆、川渝官方人社工资分位表。所有学历/工龄/职业对标均直接查官方五分位区间，不插值、不乘经验系数。</p>
    ${
      outsideEnterprise
        ? '<p class="notice-banner">提示：官方工资价位表来自企业薪酬调查，你的单位性质或用工形态可能不属于企业调查总体，仅作资料参照。</p>'
        : ''
    }
    ${
      p.education && !hasEduSlice
        ? `<p class="helper">当前城市暂无官方「学历」分位表，系统已自动回退到同城/省级/全国职业参考，绝不伪造同城学历系数。</p>`
        : ''
    }

    ${
      allMatches.length
        ? `<div class="slice-switcher">
            <span class="helper">已为你匹配到 ${allMatches.length} 条官方切片（点击切换主对标，顶部总分与标签将实时重算）：</span>
            <div class="slice-pills">
              ${allMatches
                .slice(0, 10)
                .map(
                  (m) => `<button type="button" class="slice-pill" data-market-key="${esc(m.key)}" aria-pressed="${primary?.key === m.key}">
                    <small>${KIND_LABELS[m.kind]} · ${esc(m.period)}工资</small>
                    <strong>${esc(m.matchedLabel)}</strong>
                  </button>`,
                )
                .join('')}
            </div>
          </div>`
        : '<p class="helper">暂未自动命中与当前岗位/背景完全一致的切片；可在下方手动选择官方职业表对标。</p>'
    }

    ${
      primary
        ? `<div class="salary-result">
            <div>
              <span>${esc(primary.scope)} · ${esc(primary.matchedLabel)}（${esc(primary.period)}年工资 · ${KIND_LABELS[primary.kind]}）</span>
              <strong>${esc(primary.rangeLabel)}</strong>
              <p>你的税前年现金 ${yuan(cash)} 元/年，约为该参考中位数（P50）的 <b>${primary.medianRatio.toFixed(2)} 倍</b>。</p>
            </div>
            <div class="policy-table">
              <table>
                <thead><tr>${SALARY_QUANTILES.map((q) => `<th>P${q}</th>`).join('')}</tr></thead>
                <tbody><tr>${primary.quantiles.map((v) => `<td>${yuan(v)} 元</td>`).join('')}</tr></tbody>
              </table>
            </div>
            ${
              trade
                ? `<div class="trade-callout">
                    <b>隐含交换账</b>
                    <p>${esc(trade.summary)}</p>
                  </div>`
                : ''
            }
            <p class="helper">${esc(primary.limits)}${primary.url ? ` · <a href="${esc(primary.url)}" target="_blank" rel="noopener">${esc(primary.publisher)} 官方来源 ↗</a>` : ''}</p>
          </div>`
        : ''
    }

    <details style="margin-top:18px">
      <summary>手动切换或搜索官方职业表（共 ${totalMainRows} 项主表职业） <span>展开选择 ＋</span></summary>
      <div class="grid" style="margin-top:14px">
        <label class="field">
          <span>选择公开职业表</span>
          <select id="salary-dataset">
            ${cityDatasets
              .map(
                (d) =>
                  `<option value="${d.id}" ${d.id === activeDs.id ? 'selected' : ''}>${esc(d.label)}（${d.rows.length}项 · ${d.period}工资）</option>`,
              )
              .join('')}
          </select>
        </label>
        <label class="field">
          <span>搜索并确认职业</span>
          <input id="salary-occupation" list="salary-occupations" placeholder="输入关键词，如：会计、护理、软件、销售" autocomplete="off"/>
          <datalist id="salary-occupations">${activeDs.rows.map((r) => `<option value="${esc(r.name)}"></option>`).join('')}</datalist>
        </label>
      </div>
      <div style="display:flex;gap:12px;align-items:center;margin-top:14px">
        <button type="button" id="salary-apply" class="skip-button" style="margin:0">使用该职业作为主对标</button>
        ${primary ? '<button type="button" id="salary-clear" class="text-link-btn">暂不对标（仅按个人状态评分）</button>' : ''}
      </div>
      <p role="status" id="salary-feedback" class="helper"></p>
      <div style="margin-top:12px">
        ${SALARY_DATASETS.map(
          (d) =>
            `<p class="helper" style="margin:4px 0">${esc(d.label)}：${d.rows.length} 项，${d.period} 年工资（${d.published} 发布）· <a href="${esc(d.url)}" target="_blank" rel="noopener">来源 ↗</a></p>`,
        ).join('')}
      </div>
    </details>
  `
}
