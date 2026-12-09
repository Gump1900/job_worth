import {
  GOAL_CHOICES,
  INDUSTRIES,
  RISK_LABELS,
  STATE_QUESTIONS,
  WEIGHT_PRESETS,
  emptyStateAnswers,
  occupationGroups,
  type JobInput,
} from '../../core/src/index'
import {
  CITY_OPTIONS,
  EDUCATION_OPTIONS,
  detectGoalPreset,
  esc,
  industryLabel,
  type AppState,
} from '../state'

function selectField(
  name: string,
  label: string,
  choices: readonly (readonly [string, string])[],
  value: string,
  required = false,
  hint = '',
) {
  return `<label class="field"><span>${label}</span><select name="${name}" ${required ? 'required' : ''}>${choices
    .map(([v, l]) => `<option value="${esc(v)}" ${v === value ? 'selected' : ''}>${esc(l)}</option>`)
    .join('')}</select>${hint ? `<small>${hint}</small>` : ''}</label>`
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
  required = true,
) {
  const raw = p[name]
  const blankZero = (name === 'monthlySalary' || name === 'annualSalary' || name === 'hourlyRate') && raw === 0
  const val = raw === null || raw === undefined || blankZero ? '' : String(raw)
  return `<label class="field"><span>${label}</span><div class="input-wrap"><input name="${name}" type="number" min="${min}" max="${max}" step="${stepSize}" ${required ? 'required' : ''} value="${val}"/><span>${unit}</span></div>${hint ? `<small>${hint}</small>` : ''}</label>`
}

export function occupationFieldHTML(p: JobInput): string {
  const groups = occupationGroups(p.industry, true)
  const known = new Set(groups.flatMap((g) => g.options.map((o) => o.name)))
  const isCustom = !!p.jobTitle && !known.has(p.jobTitle)
  return `
    <label class="field">
      <span>具体岗位 / 职业</span>
      <select name="jobTitle" required ${!p.industry ? 'disabled' : ''}>
        <option value="">${p.industry ? '请选择岗位（含行业常见与官方职业）' : '请先选择所在行业'}</option>
        ${groups
          .map(
            (g) =>
              `<optgroup label="${esc(g.label)}">${g.options
                .map(
                  (o) =>
                    `<option value="${esc(o.name)}" ${p.jobTitle === o.name ? 'selected' : ''}>${esc(o.name)}</option>`,
                )
                .join('')}</optgroup>`,
          )
          .join('')}
        <option value="__custom" ${isCustom ? 'selected' : ''}>其他岗位，自行填写</option>
      </select>
    </label>
    <div id="custom-job-field" ${isCustom ? '' : 'hidden'}>
      <label class="field">
        <span>自行填写岗位名称</span>
        <input name="customJobTitle" type="text" maxlength="80" ${isCustom ? 'required' : ''} value="${isCustom ? esc(p.jobTitle) : ''}" placeholder="如：算法工程师、店长、电工"/>
      </label>
    </div>`
}

export function quickMoneyHTML(p: JobInput): string {
  const payModeField = selectField(
    'payMode',
    '计薪方式',
    [
      ['monthly', '固定月薪'],
      ['annual', '全年总收入'],
      ['hourly', '按小时计薪'],
      ['variable', '提成 / 计件 / 波动月均'],
    ],
    p.payMode,
  )
  let detailFields = ''
  if (p.payMode === 'annual') {
    detailFields = numberField(p, 'annualSalary', '全年税前现金总收入', '元/年', 1, 100000000, 1, '已含年终奖与提成')
  } else if (p.payMode === 'hourly') {
    detailFields = `${numberField(p, 'hourlyRate', '税前时薪', '元/小时', 0.01, 100000, 0.01)}${numberField(p, 'paidHoursPerMonth', '月均计薪小时', '小时', 1, 744, 0.5)}`
  } else if (p.payMode === 'variable') {
    detailFields = numberField(p, 'monthlySalary', '近 12 个月平均税前收入', '元/月', 1, 10000000, 1, '含提成、计件及奖金')
  } else {
    detailFields = `${numberField(p, 'monthlySalary', '税前固定月薪', '元/月', 1, 10000000, 1)}${numberField(p, 'salaryMonths', '每年固定发几薪', '个月', 1, 24, 0.1, '年终奖可在下一步精细项补充')}`
  }
  return `<div class="grid">${payModeField}${detailFields}</div>`
}

export function quickTimeHTML(p: JobInput): string {
  const modeField = selectField(
    'scheduleMode',
    '工时填法',
    [
      ['daily', '每天大致固定'],
      ['weekly', '轮班 / 按每周总时长'],
    ],
    p.scheduleMode,
  )
  const hoursField =
    p.scheduleMode === 'weekly'
      ? numberField(p, 'weeklyPresenceHours', '每周被工作占用总时长', '小时/周', 0.5, 168, 0.1)
      : numberField(p, 'hoursAtWork', '平均每天在司 / 占用时长', '小时/天', 0.5, 24, 0.1, '打卡、休假与远程可在下一步精细项细化')
  return `<div class="grid">
    ${modeField}
    ${numberField(p, 'weeklyWorkDays', '每周工作天数', '天/周', 0.5, 7, 0.5)}
    ${hoursField}
    ${numberField(p, 'commuteMinutes', '每天往返通勤合计', '分钟', 0, 720, 1)}
  </div>`
}

export function renderQuickForm(state: AppState): string {
  const p = state.job
  const answers = p.stateAnswers ?? emptyStateAnswers()
  const activeGoal = detectGoalPreset(p)

  return `
    <div class="section-title">
      <span class="eyebrow">STEP 1 · 核心快填（约 1 分钟）</span>
      <h2>填清核心事实与真实状态，立刻看分数和结论</h2>
      <p>填完本页后，你可以<strong>直接跳过精细项看分数与去留标签</strong>，也可以继续补充社保、个税与休假细节。</p>
    </div>

    <section class="form-block">
      <h3>1. 你的工作与背景</h3>
      <div class="grid">
        ${selectField('city', '工作城市', CITY_OPTIONS, p.city)}
        ${
          p.city === 'other'
            ? `<label class="field"><span>城市名称</span><input name="otherCity" required type="text" maxlength="40" placeholder="如：宁波、重庆、长沙" value="${esc(p.otherCity)}"/></label>`
            : ''
        }
        ${selectField(
          'industryName',
          '所在行业',
          [
            ['', '请选择行业'],
            ...INDUSTRIES.map(([, label]) => [label, label] as [string, string]),
            ...(p.industry.startsWith('custom:') ? [[industryLabel(p.industry), industryLabel(p.industry)] as [string, string]] : []),
          ],
          industryLabel(p.industry),
          true,
        )}
        <div id="occupation-fields" class="subgrid-span">${occupationFieldHTML(p)}</div>
        ${selectField('education', '最高学历（用于匹配官方同背景数据）', EDUCATION_OPTIONS, p.education ?? '', false, '仅用于查数据库参考切片，不给收入乘系数')}
        <label class="field">
          <span>实际总工作年限</span>
          <div class="input-wrap">
            <input name="totalExperienceYears" type="number" min="0" max="70" step="0.5" value="${p.totalExperienceYears ?? ''}" placeholder="可留空"/>
            <span>年</span>
          </div>
          <small>用于匹配同工龄参考表；不清楚可留空</small>
        </label>
      </div>
    </section>

    <section class="form-block">
      <h3>2. 税前薪资与基础工时</h3>
      <div id="quick-money">${quickMoneyHTML(p)}</div>
      <div id="quick-time" style="margin-top:20px">${quickTimeHTML(p)}</div>
    </section>

    <section class="form-block">
      <h3>3. 这份工作当前处于什么状态？（5 道具体状态题）</h3>
      <p class="helper">不用给自己打 1–5 分，直接按真实处境对号入座；刚入职或拿不准可选「说不清（跳过）」，系统会保留区间、不补中间分。</p>
      <div class="state-list">
        ${STATE_QUESTIONS.map((q) => {
          const val = answers[q.id]
          return `<fieldset class="state-card">
            <legend>${esc(q.label)} · ${esc(q.prompt)}</legend>
            <div class="state-options">
              ${q.options
                .map(
                  (opt, idx) => `<label class="state-opt">
                    <input type="radio" name="state.${q.id}" value="${idx}" ${val === idx ? 'checked' : ''}/>
                    <span>${esc(opt.label)}</span>
                  </label>`,
                )
                .join('')}
              <label class="state-opt unknown-opt">
                <input type="radio" name="state.${q.id}" value="" ${val === null || val === undefined ? 'checked' : ''}/>
                <span>刚入职 / 说不清（跳过）</span>
              </label>
            </div>
          </fieldset>`
        }).join('')}
      </div>
    </section>

    <section class="form-block">
      <h3>4. 现阶段，你最看重工作帮你解决什么？</h3>
      <div class="goal-grid">
        ${GOAL_CHOICES.map((id) => {
          const preset = WEIGHT_PRESETS[id]
          return `<button type="button" class="goal-btn" data-goal="${id}" aria-pressed="${activeGoal === id}">
            <strong>${esc(preset.label)}</strong>
            <small>${esc(preset.hint)}</small>
          </button>`
        }).join('')}
      </div>
      ${activeGoal === 'custom' ? '<p class="helper">当前使用你在精细项中自定义的权重组合；点击上方任意一项可切换回预设。</p>' : ''}
    </section>

    <section class="form-block risk-block">
      <h3>5. 是否有触碰底线的情况？（一票否决，可不选）</h3>
      <p class="helper">以下风险不与高薪互相抵消；勾选任意一项，报告将直接给出「触碰底线 · 建议止损」。</p>
      <div class="risk-options">
        ${Object.entries(RISK_LABELS)
          .map(
            ([id, label]) => `<label><input type="checkbox" name="risk.${id}" ${p.riskFlags.includes(id) ? 'checked' : ''}/> ${esc(label)}</label>`,
          )
          .join('')}
      </div>
    </section>

    <p class="error" id="error" role="alert"></p>

    <div class="dual-actions">
      <div class="dual-actions-note">本地计算 · 自动保存 · 绝不上传</div>
      <div class="dual-actions-btns">
        <button type="button" id="btn-to-detail" class="secondary-btn">${p.detailCompleted ? '修改精细账（社保 / 个税 / 休假）→' : '继续补充精细账（社保 / 个税 / 休假）→'}</button>
        <button type="submit" id="btn-skip-detail" class="primary">${p.detailCompleted ? '直接更新分数和结论 ↗' : '跳过精细项，直接看分数和结论 ↗'}</button>
      </div>
    </div>
  `
}
