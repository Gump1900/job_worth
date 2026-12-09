import './app.css'
import {
  DIMENSIONS,
  INDUSTRIES,
  RISK_LABELS,
  SALARY_DATASETS,
  WEIGHT_PRESETS,
  annualCash,
  defaultScenario,
  emptyStateAnswers,
  evaluateJob,
  incomeReview,
  normalizeWeights,
  overrideKey,
  salaryDatasetsForCity,
  validateBackground,
  type Dimension,
  type GoalPresetId,
  type MonthlyFees,
  type OverrideField,
  type Scenario,
} from '../core/src/index'
import { wireCompare } from './compare-panel'
import {
  benefitsBlockHTML,
  incomePreviewHTML,
  renderDetailForm,
  timePreviewHTML,
} from './components/detail-form'
import {
  occupationFieldHTML,
  quickMoneyHTML,
  quickTimeHTML,
  renderQuickForm,
} from './components/quick-form'
import { buildReportData, renderReportView, renderScenarioHTML } from './components/report-view'
import {
  EXAMPLE_PRESETS,
  applyExample,
  clearStoredState,
  createInitialState,
  currentFees,
  feeProfile,
  loadState,
  saveState,
  type AppState,
} from './state'

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!

let state: AppState = loadState()
let step: 0 | 1 | 2 = 0 // 0 = 核心快填, 1 = 精细化附加项（可选）, 2 = 评估报告
let quickCompleted = false

function toast(msg: string) {
  const el = $('#toast')
  el.textContent = msg
  el.classList.add('show')
  setTimeout(() => el.classList.remove('show'), 2400)
}

function renderShell() {
  $('#app').innerHTML = `
    <header>
      <a class="brand" href="/"><span class="logo">值</span>职得 <small>JOB WORTH</small></a>
      <span class="local">纯本地运行 · 不上传任何数据</span>
    </header>
    <main>
      <section class="intro">
        <div>
          <span class="eyebrow">JOB WORTH · 工作回报与去留评估</span>
          <h1>这份工作对你值几分，<br/><em>还值不值得继续做？</em></h1>
          <p>1 分钟填清核心背景、薪资、工时与真实状态，直接拿到个人分数和去留标签；需要时再补充社保、个税与休假细账。</p>
        </div>
        <span class="intro-label">钱、时间、状态<br/>分开算清再决定</span>
      </section>
      <section class="calculator" id="calculator">
        <nav class="progress-nav" aria-label="测算步骤">
          <button type="button" data-step="0"><span>01</span>核心快填</button>
          <button type="button" data-step="1"><span>02</span>精细化附加项（可选）</button>
          <button type="button" data-step="2"><span>03</span>分数与去留报告</button>
        </nav>
        <div class="examples">
          <span>用虚构示例快速试算</span>
          ${EXAMPLE_PRESETS.map((ex) => `<button type="button" data-example="${ex.id}">${ex.label}</button>`).join('')}
          <button type="button" id="reset">清空重填</button>
        </div>
        <form id="job-form"><div id="page-content"></div></form>
        <section id="report" aria-live="polite" hidden></section>
      </section>
      <section class="method-section">
        <details>
          <summary>这份分数和标签是怎么算出来的？ <span>透明口径与数据来源 ＋</span></summary>
          <div class="method-grid">
            <article>
              <h3>客观账本与市场对标</h3>
              <p>先算清年化现金、年度占用工时（含通勤）与时薪。学历和工龄永不乘系数，只用来匹配内置官方人社工资分位表（全国及深圳、广州、江苏、杭州、宁波、西安、重庆、川渝），给出真实区间。</p>
            </article>
            <article>
              <h3>个人适配分与 5 档去留标签</h3>
              <p>收入与时间按事实 70% + 具体状态 30% 合成；精力消耗、兑现稳定与成长退路来自具体状态题。跳过题保留区间不补中间分。底线风险一票否决，不被高薪抵消。</p>
            </article>
            <article>
              <h3>快填与精细化双口径</h3>
              <p>跳过第二步可直接按税前与基础工时出结果；补充 10 城五险一金、实扣个税、打卡与休假细节后，报告升级为精细账口径并实时校准分数。</p>
            </article>
            <article>
              <h3>公开标准与分类参考</h3>
              <p>
                <a target="_blank" rel="noopener" href="https://www.mohrss.gov.cn/SYrlzyhshbzb/laodongguanxi_/fwyd/202607/t20260708_579822.html">人社部企业职业工资价位 ↗</a><br/>
                <a target="_blank" rel="noopener" href="https://www.stats.gov.cn/zs/tjws/tjbz/202301/t20230101_1903769.html">国家统计局国民经济行业分类 ↗</a>
              </p>
            </article>
          </div>
        </details>
      </section>
      <footer>
        <span>职得 JOB WORTH</span>
        <span>不上传薪资 · 无需登录 · 结论仅供个人决策参考</span>
      </footer>
    </main>
    <div id="toast" role="status"></div>
  `
}

function syncNav() {
  document.querySelectorAll<HTMLButtonElement>('[data-step]').forEach((btn) => {
    const id = Number(btn.dataset.step)
    btn.classList.toggle('active', id === step)
    btn.disabled = id > 0 && !quickCompleted && step === 0
    btn.setAttribute('aria-current', id === step ? 'step' : 'false')
  })
}

function showStep(target: 0 | 1 | 2) {
  step = target
  const form = $('#job-form')
  const report = $('#report')
  if (step === 2) {
    form.hidden = true
    report.hidden = false
    renderReport()
  } else {
    report.hidden = true
    form.hidden = false
    $('#page-content').innerHTML = step === 0 ? renderQuickForm(state) : renderDetailForm(state)
  }
  syncNav()
}

function readForm(validate = false): boolean {
  const form = $<HTMLFormElement>('#job-form')
  if (validate && !form.reportValidity()) return false
  const p = state.job
  const previousIndustry = p.industry
  const previousIdentity = [p.city, p.jobTitle, p.industry, p.education ?? '', String(p.totalExperienceYears ?? '')].join('|')
  const fd = new FormData(form)

  if (step === 0) {
    const answers = { ...(p.stateAnswers ?? emptyStateAnswers()) }
    for (const d of DIMENSIONS) {
      if (fd.has(`state.${d}`)) {
        const raw = String(fd.get(`state.${d}`)).trim()
        answers[d] = raw === '' ? null : Number(raw)
      }
    }
    p.stateAnswers = answers
    p.riskFlags = Object.keys(RISK_LABELS).filter((id) => fd.has(`risk.${id}`))
  }

  for (const [key, value] of fd) {
    const v = String(value).trim()
    if (key.startsWith('state.') || key.startsWith('risk.') || key.startsWith('fees.') || key.startsWith('weight.')) {
      continue
    }
    if (key.startsWith('otherFee.')) {
      state.otherFees[key.split('.')[1] as keyof MonthlyFees] = v === '' ? null : Number(v)
      continue
    }
    if (key === 'industryName') {
      p.industry = INDUSTRIES.find((i) => i[1] === v)?.[0] || (v ? `custom:${v}` : '')
      continue
    }
    if (key === 'jobTitle') {
      if (v === '__custom') {
        p.jobTitle = String(fd.get('customJobTitle') ?? '').trim()
      } else {
        p.jobTitle = v
      }
      continue
    }
    if (key === 'customJobTitle') continue
    if (key === 'socialBase') {
      state.feePrefs.socialBase = v === '' ? undefined : Number(v)
      continue
    }
    if (key === 'contributionRegion' || key === 'shenzhenMedicalTier') {
      ;(state.feePrefs as Record<string, unknown>)[key] = v
      continue
    }
    if (key === 'shenzhenLocal') {
      state.feePrefs.shenzhenLocal = v === 'true'
      continue
    }
    if (key === 'clockNextDay') {
      p.clockNextDay = v === 'true'
      continue
    }
    if (key === 'clockStart' || key === 'clockEnd') {
      ;(p as unknown as Record<string, unknown>)[key] = v || undefined
      continue
    }
    if (key === 'totalExperienceYears' || key === 'experienceYears' || key === 'incomeTaxMonthly') {
      ;(p as unknown as Record<string, unknown>)[key] = v === '' ? null : Number(v)
      continue
    }
    if (key === 'education' || key === 'scoringMode' || key === 'bonusMode' || key === 'unitNature' || key === 'employment') {
      ;(p as unknown as Record<string, unknown>)[key] = v
      continue
    }
    if (key === 'bonusMonths' || key === 'freeBreakMinutes' || key === 'timeReferenceHours') {
      ;(p as unknown as Record<string, unknown>)[key] = v === '' ? undefined : Number(v)
      continue
    }
    if (key in p) {
      const currentVal = (p as unknown as Record<string, unknown>)[key]
      ;(p as unknown as Record<string, unknown>)[key] = typeof currentVal === 'number' ? Number(v) : v
    }
  }

  if (step === 0 && previousIndustry !== p.industry) {
    p.jobTitle = ''
    const occEl = document.querySelector<HTMLElement>('#occupation-fields')
    if (occEl) occEl.innerHTML = occupationFieldHTML(p)
  }

  const nextIdentity = [p.city, p.jobTitle, p.industry, p.education ?? '', String(p.totalExperienceYears ?? '')].join('|')
  if (previousIdentity !== nextIdentity) {
    state.selectedMarketKey = null
  }

  if (validate) {
    try {
      validateBackground(p)
      if (!p.jobTitle.trim() || !p.industry || (p.city === 'other' && !p.otherCity.trim())) {
        throw new RangeError('请先填写工作城市、所在行业和具体岗位名称')
      }
      annualCash(p)
      evaluateJob(p, currentFees(state))
      if (step === 1) incomeReview(p, currentFees(state))
      const errEl = document.querySelector<HTMLElement>('#error')
      if (errEl) errEl.textContent = ''
    } catch (e) {
      const errEl = document.querySelector<HTMLElement>('#error')
      if (errEl) errEl.textContent = (e as Error).message
      return false
    }
  }

  if (step === 1) {
    const incEl = document.querySelector<HTMLElement>('#income-review-preview')
    if (incEl) incEl.innerHTML = incomePreviewHTML(p, currentFees(state))
    const timeEl = document.querySelector<HTMLElement>('#time-review-preview')
    if (timeEl) timeEl.innerHTML = timePreviewHTML(p)
  }

  saveState(state)
  return true
}

function refreshBenefitsInDetail() {
  const el = document.querySelector<HTMLElement>('#benefits-fields')
  if (!el) return
  const socialOpen = el.querySelector<HTMLDetailsElement>('.social-details')?.open
  const policyOpen = el.querySelector<HTMLDetailsElement>('.policy-details')?.open
  el.innerHTML = benefitsBlockHTML(state)
  if (socialOpen) el.querySelector<HTMLDetailsElement>('.social-details')!.open = true
  if (policyOpen) el.querySelector<HTMLDetailsElement>('.policy-details')!.open = true
}

function renderReport() {
  const root = $('#report')
  const compareOpen = root.querySelector<HTMLDetailsElement>('#compare-drawer')?.open ?? false
  const scenarioOpen = root.querySelector<HTMLDetailsElement>('#scenario-drawer')?.open ?? false
  root.innerHTML = renderReportView(state)

  const cmpDrawer = root.querySelector<HTMLDetailsElement>('#compare-drawer')
  const scnDrawer = root.querySelector<HTMLDetailsElement>('#scenario-drawer')
  if (cmpDrawer) cmpDrawer.open = compareOpen
  if (scnDrawer) scnDrawer.open = scenarioOpen

  const { evaluated, resolved, scored } = buildReportData(state)
  const f = evaluated.financial
  const cmpRoot = root.querySelector<HTMLElement>('#compare-section')
  if (cmpRoot) {
    wireCompare(
      cmpRoot,
      state.compare,
      () => ({
        cash: f.cash,
        hours: f.time.totalHours,
        refHours: state.job.timeReferenceHours ?? 2178,
        anchor: resolved.primary
          ? {
              id: resolved.primary.key,
              name: resolved.primary.matchedLabel,
              p25: resolved.primary.quantiles[1],
              p50: resolved.primary.quantiles[2],
              p75: resolved.primary.quantiles[3],
            }
          : null,
      }),
      () => saveState(state),
    )
  }

  const downloadBtn = root.querySelector<HTMLButtonElement>('#download-json')
  if (downloadBtn) {
    downloadBtn.onclick = () => {
      const payload = {
        app: 'job-worth',
        caliber: state.job.detailCompleted ? 'detailed' : 'quick',
        verdict: scored.verdict,
        score: {
          score: scored.score,
          lower: scored.lower,
          upper: scored.upper,
          coverage: scored.coverage,
          label: scored.label,
        },
        marketReference: resolved.primary,
        financial: evaluated.financial,
        flags: evaluated.flags,
        input: state.job,
        fees: currentFees(state),
      }
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = '职得-工作评估报告.json'
      a.click()
      URL.revokeObjectURL(url)
    }
  }
}

function bindEvents() {
  const form = $<HTMLFormElement>('#job-form')

  form.addEventListener('submit', (e) => {
    e.preventDefault()
    if (!readForm(true)) return
    quickCompleted = true
    if (step === 0) {
      // 主按钮：首次跳过精细项直接看结果；若已填过精细项则保留精细口径直接刷新报告
      state.job.detailCompleted = Boolean(state.job.detailCompleted)
      saveState(state)
      showStep(2)
      $('#calculator').scrollIntoView({ behavior: 'smooth', block: 'start' })
    } else if (step === 1) {
      // 完成精细项，生成精准报告
      state.job.detailCompleted = true
      saveState(state)
      showStep(2)
      $('#calculator').scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  })

  form.addEventListener('input', (e) => {
    const el = e.target as HTMLInputElement
    if (el.name.startsWith('weight.')) {
      const d = el.name.split('.')[1] as Dimension
      const prev = state.job.weights[d]
      state.job.weights[d] = Number(el.value)
      try {
        const w = normalizeWeights(state.job.weights)
        document.querySelectorAll<HTMLElement>('[data-weight-label]').forEach((lab) => {
          lab.textContent = `${Math.round(w[lab.dataset.weightLabel as Dimension] * 100)}%`
        })
      } catch {
        state.job.weights[d] = prev
        el.value = String(prev)
        toast('请保留至少一个非零权重')
      }
      saveState(state)
      return
    }
    if (el.dataset.fee && el.validity.valid) {
      const fp = feeProfile(state)
      const key = overrideKey(fp, el.dataset.fee)
      state.feePrefs.contributionOverrides = {
        ...state.feePrefs.contributionOverrides,
        [key]: {
          ...state.feePrefs.contributionOverrides?.[key],
          [el.dataset.property as OverrideField]: Number(el.value),
        },
      }
    }
    readForm(false)
  })

  form.addEventListener('change', (e) => {
    const el = e.target as HTMLInputElement | HTMLSelectElement
    const prevCity = state.job.city
    readForm(false)

    if (el.name === 'city') {
      if (state.job.city !== prevCity) state.feePrefs.contributionRegion = 'main'
      showStep(step)
      return
    }
    if (el.name === 'jobTitle') {
      const custom = el.value === '__custom'
      const box = document.querySelector<HTMLElement>('#custom-job-field')
      const input = document.querySelector<HTMLInputElement>('[name=customJobTitle]')
      if (box) box.hidden = !custom
      if (input) {
        input.required = custom
        if (!custom) input.value = ''
      }
    }
    if (el.name === 'payMode') {
      const moneyEl = document.querySelector<HTMLElement>('#quick-money')
      if (moneyEl) moneyEl.innerHTML = quickMoneyHTML(state.job)
    }
    if (el.name === 'scheduleMode') {
      state.job.clockStart = undefined
      state.job.clockEnd = undefined
      const timeEl = document.querySelector<HTMLElement>('#quick-time')
      if (timeEl) timeEl.innerHTML = quickTimeHTML(state.job)
    }
    if (el.name === 'bonusMode') {
      showStep(1)
      return
    }
    if (
      el.name === 'socialBase' ||
      el.dataset.fee ||
      ['contributionRegion', 'shenzhenLocal', 'shenzhenMedicalTier', 'employment'].includes(el.name)
    ) {
      refreshBenefitsInDetail()
    }
    readForm(false)
  })

  $('#app').addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('button')
    if (!btn) return

    if (btn.dataset.step !== undefined) {
      const target = Number(btn.dataset.step) as 0 | 1 | 2
      if (target === step) return
      if (step === 0 && target > 0) {
        if (!readForm(true)) return
        quickCompleted = true
      } else if (step === 1) {
        readForm(false)
      }
      showStep(target)
      return
    }

    if (btn.dataset.example) {
      state = applyExample(btn.dataset.example)
      quickCompleted = true
      saveState(state)
      showStep(0)
      toast('已载入示例数据，可直接点击“跳过精细项，直接看分数和结论”体验')
      return
    }

    if (btn.id === 'reset') {
      state = createInitialState()
      quickCompleted = false
      clearStoredState()
      showStep(0)
      toast('已清空，可以重新填写')
      return
    }

    if (btn.dataset.goal) {
      const id = btn.dataset.goal as GoalPresetId
      state.job.weights = { ...WEIGHT_PRESETS[id].weights }
      document.querySelectorAll<HTMLButtonElement>('[data-goal]').forEach((g) => {
        g.setAttribute('aria-pressed', String(g.dataset.goal === id))
      })
      saveState(state)
      return
    }

    if (btn.id === 'btn-to-detail') {
      if (!readForm(true)) return
      quickCompleted = true
      showStep(1)
      $('#calculator').scrollIntoView({ behavior: 'smooth', block: 'start' })
      return
    }

    if (btn.id === 'btn-back-quick' || btn.id === 'btn-edit-quick') {
      if (step === 1) readForm(false)
      showStep(0)
      return
    }

    if (btn.id === 'btn-edit-detail' || btn.id === 'btn-bottom-detail') {
      showStep(1)
      $('#calculator').scrollIntoView({ behavior: 'smooth', block: 'start' })
      return
    }

    if (btn.id === 'btn-skip-from-detail') {
      state.job.detailCompleted = false
      saveState(state)
      showStep(2)
      $('#calculator').scrollIntoView({ behavior: 'smooth', block: 'start' })
      return
    }

    if (btn.dataset.feeReset || btn.id === 'fees-auto') {
      const fp = feeProfile(state)
      const overrides = { ...state.feePrefs.contributionOverrides }
      if (btn.id === 'fees-auto') {
        for (const k of Object.keys(overrides)) {
          if (k.startsWith(`${fp.city}:${fp.contributionRegion || 'main'}:`)) delete overrides[k]
        }
      } else {
        delete overrides[overrideKey(fp, btn.dataset.feeReset!)]
      }
      state.feePrefs.contributionOverrides = overrides
      refreshBenefitsInDetail()
      readForm(false)
      return
    }

    if (btn.dataset.marketKey) {
      state.selectedMarketKey = btn.dataset.marketKey
      saveState(state)
      renderReport()
      return
    }

    if (btn.id === 'salary-clear') {
      state.selectedMarketKey = '__none'
      saveState(state)
      renderReport()
      return
    }

    if (btn.id === 'salary-apply') {
      const dsId = $<HTMLSelectElement>('#salary-dataset').value
      const name = $<HTMLInputElement>('#salary-occupation').value.trim()
      const row = SALARY_DATASETS.find((d) => d.id === dsId)?.rows.find((r) => r.name === name)
      if (row) {
        state.selectedMarketKey = `salary:${dsId}:${row.id}`
        saveState(state)
        renderReport()
      } else {
        const fb = document.querySelector<HTMLElement>('#salary-feedback')
        if (fb) fb.textContent = '请从下拉建议中选择列表中存在的官方职业名称。'
      }
      return
    }

    if (btn.dataset.calculate) {
      const s = defaultScenario()
      document.querySelectorAll<HTMLInputElement>('[data-scenario]').forEach((input) => {
        const key = input.dataset.scenario as keyof Scenario
        if (key === 'source') s.source = input.value.trim()
        else if (key === 'p50' || key === 'p90') s[key] = input.value === '' ? null : Number(input.value)
        else s[key] = Number(input.value)
      })
      state.scenario = s
      saveState(state)
      const { evaluated } = buildReportData(state)
      const sec = document.querySelector<HTMLElement>('#scenario-section')
      if (sec) sec.innerHTML = renderScenarioHTML(evaluated.financial.cash, evaluated.financial.time.totalHours, s)
      return
    }

    if (btn.id === 'print-report') {
      window.print()
    }
  })

  $('#report').addEventListener('change', (e) => {
    const el = e.target as HTMLSelectElement
    if (el.id === 'salary-dataset') {
      const ds = salaryDatasetsForCity(state.job.city).find((d) => d.id === el.value)
      const list = document.querySelector<HTMLDataListElement>('#salary-occupations')
      const input = document.querySelector<HTMLInputElement>('#salary-occupation')
      if (ds && list) {
        list.innerHTML = ds.rows.map((r) => `<option value="${r.name}"></option>`).join('')
      }
      if (input) input.value = ''
    }
  })
}

renderShell()
bindEvents()
showStep(0)
