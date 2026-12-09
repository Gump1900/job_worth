import {
  DIMENSIONS,
  DIMENSION_LABELS,
  EMPLOYMENTS,
  UNIT_NATURES,
  annualCash,
  incomeReview,
  normalizeWeights,
  payrollMonthlySalary,
  timeLedger,
  type JobInput,
  type MonthlyFees,
} from '../../core/src/index'
import { contributionForm } from '../contribution-form'
import { currentFees, esc, feeProfile, manualFeesNeeded, yuan, type AppState } from '../state'

function selectField(
  name: string,
  label: string,
  choices: readonly (readonly [string, string])[],
  value: string,
) {
  return `<label class="field"><span>${label}</span><select name="${name}">${choices
    .map(([v, l]) => `<option value="${esc(v)}" ${v === value ? 'selected' : ''}>${esc(l)}</option>`)
    .join('')}</select></label>`
}

function numberField(
  p: JobInput,
  name: keyof JobInput,
  label: string,
  unit: string,
  min = 0,
  max = 100000000,
  stepSize = 1,
  hint = '',
) {
  const value = p[name] ?? (name === 'timeReferenceHours' ? 2178 : 0)
  return `<label class="field"><span>${label}</span><div class="input-wrap"><input name="${name}" type="number" min="${min}" max="${max}" step="${stepSize}" value="${value === null ? '' : value}"/><span>${unit}</span></div>${hint ? `<small>${hint}</small>` : ''}</label>`
}

export function benefitsBlockHTML(state: AppState): string {
  const p = state.job
  if (manualFeesNeeded(p)) {
    return `<p class="helper">当前城市或用工形态暂不适用内置 10 城在职职工规则，可按实缴填月缴金额；不知道可留空，绝不当作 0。</p>
      <div class="grid">
        ${(['employee', 'housingEmployer', 'socialEmployer'] as const)
          .map(
            (key, i) => `<label class="field">
              <span>${['个人五险一金合计', '单位公积金缴存', '单位社保缴费'][i]}</span>
              <div class="input-wrap">
                <input type="number" name="otherFee.${key}" min="0" max="1000000" step="0.01" value="${state.otherFees[key] ?? ''}" placeholder="不知道可留空"/>
                <span>元/月</span>
              </div>
            </label>`,
          )
          .join('')}
      </div>`
  }
  if (payrollMonthlySalary(p) <= 0) {
    return '<p class="helper">请先在第一步填入有效薪资，系统会自动按所在城市预填社保与公积金。</p>'
  }
  return `<label class="field">
      <span>社保统一申报工资基数（留空则跟随当前月薪自动截断）</span>
      <div class="input-wrap">
        <input type="number" name="socialBase" min="0" step="0.01" value="${state.feePrefs.socialBase ?? ''}" placeholder="按实际月薪自动试算"/>
        <span>元/月</span>
      </div>
      <small>改这里一次即可同步所有社保险种上下限；公积金基数在下方单独修改。</small>
    </label>
    ${contributionForm(feeProfile(state))}`
}

export function incomePreviewHTML(p: JobInput, fees: MonthlyFees): string {
  try {
    const r = incomeReview(p, fees)
    const fmt = (v: number | null) => (v === null ? '待补充' : `${yuan(v)} 元`)
    return `<div class="review-box">
      <h4>实时收入与扣款核对</h4>
      <div class="ledger">
        <div><span>年化税前现金</span><b>${fmt(r.cash)}</b></div>
        <div><span>个人五险一金 / 年</span><b>${fmt(r.employee)}</b></div>
        <div><span>实填月均个税 × 12</span><b>${fmt(r.tax)}</b></div>
        <div><span>工作额外支出 / 年</span><b>${fmt(r.cost)}</b></div>
        <div><span>扣上述已知项目后现金 / 年</span><b>${fmt(r.afterKnownDeductions)}</b></div>
      </div>
      <p class="helper">个税与个人缴费任一项留空时，扣后现金保留“待补充”，不把未知当作 0。</p>
    </div>`
  } catch {
    return '<div class="review-box"><h4>实时收入与扣款核对</h4><p class="helper">补全有效数值后将自动核对扣后现金。</p></div>'
  }
}

export function timePreviewHTML(p: JobInput): string {
  try {
    const c = annualCash(p)
    const t = timeLedger(p)
    return `<div class="review-box">
      <h4>实时全年工时核对</h4>
      <div class="ledger">
        <div><span>实际年出勤日（扣年假与法定假）</span><b>${yuan(t.attendanceDays)} 天</b></div>
        <div><span>工作占用（已扣自由休息）</span><b>${yuan(t.workHours)} 小时</b></div>
        <div><span>年通勤 / 下班额外工作</span><b>${yuan(t.commuteHours)} / ${yuan(t.offHours)} 小时</b></div>
        <div><span>全年合计占用</span><b>${yuan(t.totalHours)} 小时（时薪 ${yuan(c / t.totalHours)} 元）</b></div>
      </div>
    </div>`
  } catch {
    return '<div class="review-box"><h4>实时全年工时核对</h4><p class="helper">请确认作息、休假与自由休息设置合法。</p></div>'
  }
}

export function renderDetailForm(state: AppState): string {
  const p = state.job
  const fees = currentFees(state)
  const norm = normalizeWeights(p.weights)
  const useClock = Boolean(p.clockStart && p.clockEnd)

  return `
    <div class="section-title">
      <span class="eyebrow">STEP 2 · 精细化附加项（全部可选）</span>
      <h2>把五险一金、个税、打卡与休假算到更细</h2>
      <p>你随时可以跳过这一步直接看结果；填写的内容会让报告从“快速估算口径”升级为“精细账本口径”。</p>
    </div>

    ${
      p.payMode === 'monthly' || p.payMode === 'hourly'
        ? `<section class="form-block">
            <h3>1. 年终奖 / 额外已确定奖金</h3>
            <div class="grid">
              ${selectField('bonusMode', '奖金填写方式', [['amount', '按全年金额'], ['months', '按月薪倍数']], p.bonusMode ?? 'amount')}
              ${
                p.bonusMode === 'months'
                  ? numberField(p, 'bonusMonths', '年终奖相当于几个月工资', '个月', 0, 24, 0.1, '仅填未含在固定薪数中的部分')
                  : numberField(p, 'bonusAnnual', '额外全年税前奖金', '元/年', 0, 100000000, 1, '未确定的浮动奖金建议不计入确定现金')
              }
            </div>
          </section>`
        : ''
    }

    <section class="form-block">
      <h3>2. 社保、公积金、实扣个税与工作额外支出</h3>
      <div id="benefits-fields">${benefitsBlockHTML(state)}</div>
      <div class="grid" style="margin-top:20px">
        <label class="field">
          <span>平均每月实际扣缴个税</span>
          <div class="input-wrap">
            <input name="incomeTaxMonthly" type="number" min="0" max="10000000" step="0.01" value="${p.incomeTaxMonthly ?? ''}" placeholder="可留空，0表示确认免税"/>
            <span>元/月</span>
          </div>
          <small>记录工资单实扣均额，不自动推算税法或汇算清缴。</small>
        </label>
        ${numberField(p, 'workCostsMonthly', '因工作产生的额外必要支出', '元/月', 0, 1000000, 1, '如异地租房差价、必须自付交通等，不重复填五险一金')}
      </div>
      <div id="income-review-preview" aria-live="polite">${incomePreviewHTML(p, fees)}</div>
    </section>

    <section class="form-block">
      <h3>3. 打卡上下班、自由休息、远程与休假细节</h3>
      <div class="grid">
        <label class="field">
          <span>精确打卡时间（可选，填入后自动覆盖每日工时）</span>
          <div class="clock-pair">
            <input type="time" name="clockStart" value="${p.clockStart ?? ''}" aria-label="上班打卡时间"/>
            <span>至</span>
            <input type="time" name="clockEnd" value="${p.clockEnd ?? ''}" aria-label="下班打卡时间"/>
          </div>
          <small>${useClock ? '当前按上下班打卡计算日占用，清空任意一栏可回退到第一步的日工时。' : '不填则沿用第一步的日/周工时。'}</small>
        </label>
        ${selectField('clockNextDay', '下班是否跨次日（夜班）', [['false', '当天'], ['true', '次日（夜班）']], String(p.clockNextDay ?? false))}
        ${numberField(p, 'freeBreakMinutes', '每天可自由支配的休息时间', '分钟/天', 0, 1440, 1, '仅填可自由离开、无需待命的午休；待命不扣除')}
        ${numberField(p, 'wfhDays', '每周远程办公天数', '天/周', 0, 7, 0.5, '远程日自动不计入通勤时间')}
        ${numberField(p, 'annualLeave', '实际可休年假', '天/年', 0, 200, 1)}
        ${numberField(p, 'publicHolidays', '落在工作日的法定假日', '天/年', 0, 200, 1)}
        ${numberField(p, 'offHoursPerWeek', '下班 / 周末额外工作时长', '小时/周', 0, 168, 0.1)}
        ${numberField(p, 'timeReferenceHours', '年工时参照基准（默认 2178h）', '小时/年', 500, 5000, 1, '每周5天×(8h+1h通勤)扣18天假，可按需修改')}
      </div>
      <div id="time-review-preview" aria-live="polite">${timePreviewHTML(p)}</div>
    </section>

    <section class="form-block">
      <h3>4. 单位背景与五维权重微调（可选）</h3>
      <div class="grid">
        ${selectField('unitNature', '单位性质', UNIT_NATURES, p.unitNature)}
        ${selectField('employment', '实际用工关系', EMPLOYMENTS, p.employment)}
        <label class="field">
          <span>从事当前这类职业的年限</span>
          <div class="input-wrap">
            <input name="experienceYears" type="number" min="0" max="70" step="0.5" value="${p.experienceYears ?? ''}" placeholder="可留空"/>
            <span>年</span>
          </div>
          <small>不能超过实际总工龄</small>
        </label>
        ${selectField(
          'scoringMode',
          '缺少官方市场参考时的处理',
          [
            ['available', '常规模式（用收入覆盖状态分并标注）'],
            ['strict', '严格模式（收入维保留 [0,100] 未知区间）'],
          ],
          p.scoringMode ?? 'available',
        )}
      </div>

      <details class="weight-details" style="margin-top:20px">
        <summary>微调五个维度的个人重视比例 <span>展开微调 ＋</span></summary>
        <div class="weights-grid">
          ${DIMENSIONS.map(
            (d) => `<label class="weight-field">
              <span>${DIMENSION_LABELS[d]}<b data-weight-label="${d}">${Math.round(norm[d] * 100)}%</b></span>
              <input type="range" min="0" max="100" step="5" name="weight.${d}" value="${p.weights[d]}" aria-label="${DIMENSION_LABELS[d]}重要程度"/>
            </label>`,
          ).join('')}
        </div>
        <p class="helper">滑块自动归一化为 100%，不会按年龄、学历或单位性质替你决定。</p>
      </details>
    </section>

    <p class="error" id="error" role="alert"></p>

    <div class="dual-actions">
      <button type="button" id="btn-back-quick" class="text-link-btn">← 返回核心快填</button>
      <div class="dual-actions-btns">
        <button type="button" id="btn-skip-from-detail" class="secondary-btn">暂不保存精细项，直接看结果</button>
        <button type="submit" id="btn-finish-detail" class="primary">完成精细项，生成精准报告 ↗</button>
      </div>
    </div>
  `
}
