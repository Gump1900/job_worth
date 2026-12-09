import {
  equivalentAnnual,
  evaluateJob,
  futureValue,
  incomeReview,
  marketReference,
  resolvePrimaryReference,
  scoreJob,
  UNIT_NATURES,
  type Scenario,
} from '../../core/src/index'
import { contributionBreakdown } from '../contribution-form'
import {
  CITY_OPTIONS,
  currentFees,
  esc,
  feeProfile,
  industryLabel,
  manualFeesNeeded,
  wan,
  yuan,
  type AppState,
} from '../state'
import { renderMarketPanel } from './market-panel'

function formatScoreDisplay(lower: number, upper: number, score: number | null): { main: string; sub: string } {
  if (score !== null) {
    return { main: `${Math.round(score)}`, sub: '/ 100 分' }
  }
  const lo = Math.round(lower)
  const hi = Math.round(upper)
  if (lo === hi) return { main: `${lo}`, sub: '/ 100 分' }
  return { main: `${lo}–${hi}`, sub: '分（区间）' }
}

export function renderScenarioHTML(cash: number, totalHours: number, s: Scenario): string {
  let marketMsg = '未提供自定义参考数据，暂不估算。'
  let futureMsg = ''
  try {
    const m = marketReference(cash, s)
    if (m) {
      marketMsg = `相对你提供的参考分布，估计位于第 ${m.percentile.toFixed(1)} 百分位，约为中位年薪的 ${m.medianRatio.toFixed(2)} 倍（来源：${esc(m.source)}；基于对数正态拟合假设，仅作参考展示）。`
    }
  } catch (e) {
    marketMsg = esc((e as Error).message)
  }
  try {
    const v = futureValue(cash, s)
    futureMsg = `未来 ${s.years} 年税前现金收入现值约 ${wan(v.total)}（按年末折现、不计个税与失业风险）。`
  } catch (e) {
    futureMsg = esc((e as Error).message)
  }
  const field = (key: keyof Scenario, label: string, min: number, max: number, step = 1) =>
    `<label class="field"><span>${label}</span><input type="number" data-scenario="${key}" value="${s[key] ?? ''}" min="${min}" max="${max}" step="${step}"/></label>`

  return `
    <div class="ledger" style="margin-bottom:14px">
      <div><span>统一 2178h 占用后的税前等效年薪（仅展示，不重复扣分）</span><b>${wan(equivalentAnnual(cash, totalHours).value)}</b></div>
    </div>
    <div class="scenario-sub">
      <h4>自定义 P50 / P90 薪酬分布参考</h4>
      <div class="grid">
        ${field('p50', '参考年薪中位数 P50（元/年）', 1, 100000000)}
        ${field('p90', '参考年薪 P90（元/年）', 1, 100000000)}
        <label class="field wide"><span>来源、年份与口径说明</span><input data-scenario="source" type="text" maxlength="300" value="${esc(s.source)}" placeholder="例如：某行业报告、某城市同岗 3–5 年税前年现金"/></label>
      </div>
      <button type="button" class="skip-button" data-calculate="market" style="margin-top:12px">估算相对位置</button>
      <p id="market-answer" class="helper">${marketMsg}</p>
    </div>
    <div class="scenario-sub" style="margin-top:18px">
      <h4>未来收入现值演算</h4>
      <div class="grid">
        ${field('years', '推演年数', 1, 40)}
        ${field('growth', '假设年增长率（%）', -50, 50, 0.5)}
        ${field('discount', '年折现率（%）', 0, 30, 0.5)}
      </div>
      <button type="button" class="skip-button" data-calculate="future" style="margin-top:12px">计算收入现值</button>
      <p id="future-answer" class="helper">${futureMsg}</p>
    </div>
  `
}

export function buildReportData(state: AppState) {
  const p = state.job
  const fees = currentFees(state)
  const evaluated = evaluateJob(p, fees)
  const cash = evaluated.financial.cash
  const explicitNone = state.selectedMarketKey === '__none'
  const resolved = explicitNone
    ? { primary: null, all: resolvePrimaryReference(p, cash).all }
    : resolvePrimaryReference(p, cash, state.selectedMarketKey)
  const marketRange = resolved.primary ? { lower: resolved.primary.lower, upper: resolved.primary.upper } : null
  const scored = scoreJob(p, marketRange, p.weights)
  const incomeSummary = incomeReview(p, fees)
  return { fees, evaluated, resolved, scored, incomeSummary }
}

export function renderReportView(state: AppState): string {
  const p = state.job
  const { evaluated, resolved, scored, incomeSummary } = buildReportData(state)
  const f = evaluated.financial
  const v = scored.verdict
  const cityLabel = p.city === 'other' ? p.otherCity : CITY_OPTIONS.find(([id]) => id === p.city)?.[1] ?? ''
  const scoreText = formatScoreDisplay(scored.lower, scored.upper, scored.score)
  const caliberText = p.detailCompleted
    ? '精细账本口径（已确认社保/个税/休假）'
    : '快速估算口径（已跳过社保/个税/休假精细项）'

  return `
    <div class="report-intro">
      <span class="eyebrow">EVALUATION REPORT · 你的工作评估报告</span>
      <h2>${esc(p.jobTitle)} · ${esc(cityLabel)}</h2>
      <p>
        ${esc(industryLabel(p.industry))}
        ${p.education ? ` / ${esc(p.education)}` : ''}
        ${p.totalExperienceYears != null ? ` / 总工龄 ${p.totalExperienceYears} 年` : ''}
        ${p.unitNature && p.unitNature !== 'unknown' ? ` / ${esc(UNIT_NATURES.find(([id]) => id === p.unitNature)?.[1] ?? '')}` : ''}
      </p>
      ${state.example ? '<p class="notice-banner">当前为虚构示例数据，仅用于体验测算流程，不代表该职业真实水平。</p>' : ''}
      <div class="report-top-actions">
        <button type="button" id="btn-edit-quick" class="text-link-btn">← 修改核心信息</button>
        <button type="button" id="btn-edit-detail" class="skip-button" style="margin:0">${p.detailCompleted ? '修改精细项（社保/个税/休假）' : '补充精细项（社保/个税/休假），提升准确度 →'}</button>
      </div>
    </div>

    <section class="verdict-hero tone-${v.tone}" id="verdict-hero">
      <div class="verdict-top">
        <div class="verdict-badges">
          <span class="verdict-tag">${esc(v.tag)}</span>
          ${v.provisional ? '<span class="verdict-subbadge">基于现有信息的初判 · 补全状态更准</span>' : ''}
          <span class="caliber-badge">${esc(caliberText)}</span>
        </div>
        <div class="verdict-score-box">
          <strong>${scoreText.main}</strong>
          <span>${scoreText.sub}</span>
        </div>
      </div>
      <p class="verdict-headline">${esc(v.headline)}</p>
      <div class="verdict-meta">
        ${v.topStrength ? `<div><span>核心优势</span><b>${esc(v.topStrength)}</b></div>` : ''}
        ${v.topDrag ? `<div><span>主要拖累</span><b>${esc(v.topDrag)}</b></div>` : ''}
        <div><span>改善 / 留任参考</span><b>${esc(v.flipHint)}</b></div>
      </div>
      <div class="verdict-foot">
        <span>信息完整度 ${Math.round(scored.coverage * 100)}% · ${esc(scored.label)}</span>
        <span>个人适配分仅代表在你当前背景与诉求下的评估，不构成跨人排序</span>
      </div>
    </section>

    ${
      evaluated.flags.length
        ? `<section class="risk-report">
            <h3>触碰底线（一票否决，独立展示）</h3>
            <ul>${evaluated.flags.map((flag) => `<li>${esc(flag.label)}</li>`).join('')}</ul>
            <p>以上风险永不与高薪或其他维度互相抵消。</p>
          </section>`
        : ''
    }

    <section class="report-section" id="dimensions-section">
      <div class="section-heading">
        <h3>五个维度拆解</h3>
        <span>按你选择的诉求权重合成</span>
      </div>
      <div class="dimension-bars">
        ${scored.dimensions
          .map((d) => {
            const pct = Math.round((d.min + d.max) / 2)
            const rangeText =
              d.score !== null ? `${Math.round(d.score)} 分` : `${Math.round(d.min)}–${Math.round(d.max)} 分`
            return `<div class="dimension-bar">
              <div>
                <span>${esc(d.label)} <small>权重 ${Math.round(d.weight * 100)}%</small></span>
                <b>${rangeText}</b>
              </div>
              <div class="bar-track"><i style="width:${Math.max(4, Math.min(100, pct))}%"></i></div>
              <p class="dim-note">${esc(d.basis)}${d.optionLabel ? ` · 状态：${esc(d.optionLabel)}` : d.missing ? ' · 未填写（保留区间）' : ''}</p>
            </div>`
          })
          .join('')}
      </div>
    </section>

    <section class="market-status" id="market-section">
      ${renderMarketPanel(p, f.cash, f.time.totalHours, resolved.primary, resolved.all)}
    </section>

    <div class="report-metrics">
      <article class="metric-card">
        <span>年化税前现金</span>
        <strong>${wan(f.cash)}</strong>
        <small>按所填计薪口径年化</small>
      </article>
      <article class="metric-card">
        <span>全年真实占用时间</span>
        <strong>${yuan(f.time.totalHours)} <small>小时</small></strong>
        <small>含通勤与下班额外工作</small>
      </article>
      <article class="metric-card">
        <span>税前现金时薪</span>
        <strong>${yuan(f.cashPerHour)} <small>元/小时</small></strong>
        <small>仅作展示，不重复参与收入评分</small>
      </article>
    </div>

    <section class="report-section">
      <div class="section-heading">
        <h3>钱与时间客观账本</h3>
        <span>纯算术，不乘体验或身份系数</span>
      </div>
      <div class="ledger-grid">
        <div class="ledger">
          <div><span>税前现金 / 年</span><b>${wan(f.cash)}</b></div>
          <div><span>个人五险一金 / 年</span><b>${wan(f.employeeAnnual)}</b></div>
          <div><span>实填月均个税 × 12</span><b>${incomeSummary.tax === null ? '待补充' : wan(incomeSummary.tax)}</b></div>
          <div><span>工作额外支出 / 年</span><b>${wan(f.cost)}</b></div>
          <div><span>扣除已知缴费与个税后现金</span><b>${incomeSummary.afterKnownDeductions === null ? '待补充' : wan(incomeSummary.afterKnownDeductions)}</b></div>
        </div>
        <div class="ledger">
          <div><span>单位公积金 / 年（递延资产）</span><b>${wan(f.housingAnnual)}</b></div>
          <div><span>现金＋单位公积金 / 年</span><b>${wan(f.compensation)}</b></div>
          <div><span>总报酬对应占用时薪</span><b>${f.compensationPerHour === null ? '待补充缴费' : `${yuan(f.compensationPerHour)} 元/小时`}</b></div>
          <div><span>单位社保 / 年（单列）</span><b>${wan(f.employerSocialAnnual)}</b></div>
          <div><span>预计实际年出勤日</span><b>${yuan(f.time.attendanceDays)} 天</b></div>
        </div>
      </div>
      <div class="time-breakdown">
        <div><span>工作占用</span><b>${yuan(f.time.workHours)} h</b></div>
        <div><span>往返通勤</span><b>${yuan(f.time.commuteHours)} h</b></div>
        <div><span>下班额外工作</span><b>${yuan(f.time.offHours)} h</b></div>
      </div>
      ${manualFeesNeeded(p) ? '' : contributionBreakdown(feeProfile(state))}
    </section>

    <details class="report-drawer" id="compare-drawer">
      <summary>进阶工具：与另一份 Offer 或市场分位做逐维 A/B 对照 <span>展开对照 ＋</span></summary>
      <div id="compare-section" style="padding:12px 0 8px"></div>
    </details>

    <details class="report-drawer" id="scenario-drawer">
      <summary>进阶工具：等效年薪、自定义 P50/P90 分布与未来现值演算 <span>展开工具 ＋</span></summary>
      <div id="scenario-section" style="padding:12px 0 8px">${renderScenarioHTML(f.cash, f.time.totalHours, state.scenario)}</div>
    </details>

    <div class="report-actions">
      <button type="button" id="print-report" class="primary">打印 / 保存 PDF</button>
      <button type="button" id="download-json" class="secondary-btn">↓ 导出 JSON 报告</button>
      <button type="button" id="btn-bottom-detail" class="text-link-btn">${p.detailCompleted ? '调整精细项' : '去补充精细项'}</button>
    </div>
  `
}
