import { compareAB, type CompareState, type Preference, type VetoState } from '../core/src/v2/compare'
import { DIMENSIONS, DIMENSION_LABELS, type Dimension } from '../core/src/v2/model'

/**
 * 对照面板(#4 收官件):A=当前工作 vs B(市场画像/另一份工作,逐维声明)。
 * - 底线默认「待核实」:未核对不得视为通过(model-math §6)
 * - 对照条件变化(画像分位/收入/职业/工时)⇒ 受影响维度的方向判断失效,回到未知重新声明(§3)
 * - 输入事件只做定向更新,不重建面板(避免拖动中断与焦点丢失)
 */

export interface CompareUiState extends CompareState {
  profile: 'p25' | 'p50' | 'p75'
  /** 判断作出时的对照签名(变化即失效重声明) */
  incomeSig?: { cash: number; anchor: string | null; value?: number | null; profile: string } | null
  timeSig?: number | null
  timeRefSig?: number | null
}

export interface CompareCtx {
  cash: number
  hours: number
  refHours: number
  anchor: { id?: string; name: string; p25: number; p50: number; p75: number } | null
}

const PREF_OPTS: Array<[string, string]> = [
  ['1', '明显偏 A'], ['0.5', '略偏 A'], ['0', '相当'], ['-0.5', '略偏 B'], ['-1', '明显偏 B'], ['null', '暂不了解'],
]
const VETO_OPTS: Array<[VetoState, string]> = [
  ['unverified', '待核实'], ['pass', '通过(已核对)'], ['triggered', '触发'],
]

export function defaultCompareState(): CompareUiState {
  return {
    profile: 'p50',
    weights: { income: 30, time: 25, wellbeing: 20, security: 10, growth: 15 },
    prefs: { income: null, time: null, wellbeing: null, security: null, growth: null },
    vetoA: 'unverified', vetoB: 'unverified',
    incomeSig: null, timeSig: null,
  }
}

/** 持久化状态消毒:非法值回落默认(核心 compareAB 对非法输入抛错,由这层兜底旧数据) */
export function sanitizeCompareState(st: CompareUiState): CompareUiState {
  const d = defaultCompareState()
  if (!st || typeof st !== 'object') return d
  if (!st.weights || typeof st.weights !== 'object' || Array.isArray(st.weights)) st.weights = { ...d.weights }
  if (!st.prefs || typeof st.prefs !== 'object' || Array.isArray(st.prefs)) st.prefs = { ...d.prefs }
  const num = (v: unknown, fb: number) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : fb)
  for (const dim of DIMENSIONS) {
    st.weights[dim] = num(st.weights?.[dim], d.weights[dim])
    const r = st.prefs?.[dim]
    st.prefs[dim] = [1, 0.5, 0, -0.5, -1].includes(r as number) ? (r as Preference) : null
  }
  if (!['p25', 'p50', 'p75'].includes(st.profile)) st.profile = 'p50'
  if (!['pass', 'triggered', 'unverified'].includes(st.vetoA)) st.vetoA = 'unverified'
  if (!['pass', 'triggered', 'unverified'].includes(st.vetoB)) st.vetoB = 'unverified'
  return st
}

/** 对照条件变化 ⇒ 受影响维度判断失效(回到未知,重新声明) */
export function applyStaleReset(st: CompareUiState, ctx: CompareCtx): CompareUiState {
  const incomeSig = { cash: ctx.cash, anchor: ctx.anchor ? (ctx.anchor.id ?? ctx.anchor.name) : null, value: ctx.anchor?.[st.profile] ?? null, profile: st.profile }
  if (st.incomeSig && JSON.stringify(st.incomeSig) !== JSON.stringify(incomeSig)) {
    st.prefs.income = null
    st.incomeSig = incomeSig
  }
  if (!st.incomeSig) st.incomeSig = incomeSig
  if ((st.timeSig != null && st.timeSig !== ctx.hours) || (st.timeRefSig != null && st.timeRefSig !== ctx.refHours)) st.prefs.time = null
  st.timeSig = ctx.hours
  st.timeRefSig = ctx.refHours
  return st
}

const wan = (n: number) => `${(n / 10000).toFixed(1)} 万`
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!))

function bHint(d: Dimension, ctx: CompareCtx, st: CompareUiState): string {
  if (d === 'income') {
    if (!ctx.anchor) return '先在上方确认参考职业'
    return `${ctx.anchor.name} P${st.profile.slice(1)} = ${wan(ctx.anchor[st.profile])}(官方锚点)`
  }
  if (d === 'time') return `参照 ${ctx.refHours}h/年(产品约定,非市场证据)`
  return '无市场证据——由你对照声明,或留「暂不了解」'
}

function aFact(d: Dimension, ctx: CompareCtx): string {
  if (d === 'income') return `${wan(ctx.cash)}/年`
  if (d === 'time') return `${Math.round(ctx.hours).toLocaleString('zh-CN')} h/年`
  return '你的体验'
}

export function compareSectionHTML(st: CompareUiState, ctx: CompareCtx): string {
  const rows = DIMENSIONS.map((d) => {
    const p = st.prefs[d]
    const val = p === null || p === undefined ? 'null' : String(p)
    return `<div class="cmp-row" data-row="${d}">
      <div><b style="font-size:14px">${DIMENSION_LABELS[d]}</b>
        <div class="who">A:${aFact(d, ctx)}<br>B:<span data-bhint="${d}">${esc(bHint(d, ctx, st))}</span></div></div>
      <div><select data-pref="${d}">${PREF_OPTS.map(([v, l]) => `<option value="${v}" ${val === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
        <div class="slider-line">关注量 <input type="range" min="0" max="100" value="${st.weights[d]}" data-wdim="${d}"> <b data-wlab="${d}"></b></div></div>
      <div class="tnum" style="font-size:13px;color:var(--muted)" data-contrib="${d}"></div>
    </div>`
  }).join('')

  return `
  <span class="eyebrow">COMPARE · 取舍对照</span><h3>这份工作,和你选的对照相比偏向哪边?</h3>
  <p class="helper">A = 你的当前工作;B = 对照。收入维有官方锚点,时间维是产品约定,其余维度没有市场证据——<b>由你声明或留「暂不了解」</b>。所有方向判断与关注量都是<b>针对当前这对 A/B 的声明</b>:改了画像、收入或职业参照,受影响的判断会自动回到「暂不了解」,请重新声明。</p>
  <div class="grid"><label class="field"><span>B 的收入画像(官方锚点)</span>
    <select data-profile><option value="p25" ${st.profile === 'p25' ? 'selected' : ''}>P25${ctx.anchor ? ` = ${wan(ctx.anchor.p25)}` : ''}</option><option value="p50" ${st.profile === 'p50' ? 'selected' : ''}>P50${ctx.anchor ? ` = ${wan(ctx.anchor.p50)}` : ''}</option><option value="p75" ${st.profile === 'p75' ? 'selected' : ''}>P75${ctx.anchor ? ` = ${wan(ctx.anchor.p75)}` : ''}</option></select></label>
    <div class="grid"><label class="field"><span>A 底线</span><select data-veto="A">${VETO_OPTS.map(([v, l]) => `<option value="${v}" ${st.vetoA === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    <label class="field"><span>B 底线</span><select data-veto="B">${VETO_OPTS.map(([v, l]) => `<option value="${v}" ${st.vetoB === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div></div>
  ${rows}
  <div data-cmp-result></div>
  <p class="helper" style="font-size:12px">编码约定:方向判断等距取值(+1/+0.5/0/−0.5/−1),「明显」≠「略」的两倍;D 只对当前这对 A/B 有意义,不是工作质量分,不可跨情境比较;上方状态题保留原始回答,这里单独比较当前 A/B。数学依据见 docs/scoring-and-rules.md。</p>`
}

/** 结果区(单独渲染,供定向刷新) */
export function compareResultHTML(st: CompareUiState): string {
  const r = compareAB(st)
  const total = DIMENSIONS.reduce((s, d) => s + st.weights[d], 0) || 1
  const statusText: Record<string, string> = {
    'weights-zero': '请至少给一个维度关注量',
    veto: '未通过底线',
    'decided-a': '偏 A',
    'decided-b': '偏 B',
    equal: '相当',
    undecidable: '无法确定严格偏向',
  }
  const lo = r.interval ? Math.max(-1, r.interval.lo) : 0
  const hi = r.interval ? Math.min(1, r.interval.hi) : 0
  const sens = (r.status !== 'veto' && r.status !== 'weights-zero')
    ? (r.sensitivityNote
        ? `<p style="margin:6px 0 0;color:var(--muted)">${r.sensitivityNote}</p>`
        : `${r.keyDimensions.length ? `<p style="margin:6px 0 0"><b>关键维</b>(单项反号即翻转):${r.keyDimensions.join('、')}</p>` : '<p style="margin:6px 0 0">无单项反号可翻转结论的维度。</p>'}
           ${r.adjacentSensitive.length ? `<p style="margin:4px 0 0"><b>相邻档敏感</b>(明显↔略↔相当 一档即翻):${r.adjacentSensitive.join('、')}</p>` : ''}
           ${r.weightSensitive.length ? `<p style="margin:4px 0 0"><b>关注量敏感</b>(±20% 即翻,检验约定):${r.weightSensitive.join('、')}</p>` : ''}`)
    : ''
  return `
  <div style="display:flex;flex-wrap:wrap;gap:24px;align-items:center;margin-top:12px">
    <div><div class="muted" style="font-size:12px">对照结果</div><div class="big">${statusText[r.status]}</div>
      ${r.conditional ? '<p class="helper" style="font-size:12px;color:var(--warn)">存在待核实底线:以上为条件性结果,不得作无条件推荐。</p>' : ''}</div>
    <div style="min-width:300px;flex:1">
      ${r.interval ? `<div class="rangebar"><div class="track"></div><div class="band" style="left:${(lo + 1) * 50}%;width:${Math.max((hi - lo) * 50, 0.8)}%"></div>
        <span class="lab" style="left:0%">偏 B</span><span class="lab" style="left:50%">相当</span><span class="lab" style="left:100%">偏 A</span></div>
      <p class="muted tnum" style="font-size:13.5px">K=${r.k!.toFixed(2)};未知权重 ${Math.round(r.unknownWeight * 100)}% ⇒ D ∈ [${lo.toFixed(2)}, ${hi.toFixed(2)}](未知的最坏/最好,非置信区间)</p>
      <p class="helper" style="font-size:13px">${r.summary}</p>${sens}` : `<p class="helper">${r.summary}</p>`}
    </div>
  </div>`
}

/** 挂载:面板结构只建一次;输入事件做定向更新(不重建、不夺焦点) */
export function wireCompare(root: HTMLElement, stRaw: CompareUiState, ctx: () => CompareCtx, onChange: () => void) {
  const st = sanitizeCompareState(stRaw)
  let current = ctx()
  applyStaleReset(st, current)
  root.innerHTML = compareSectionHTML(st, current)

  const refreshDynamic = () => {
    const r = compareAB(st)
    const total = DIMENSIONS.reduce((s, d) => s + st.weights[d], 0) || 1
    for (const d of DIMENSIONS) {
      const lab = root.querySelector<HTMLElement>(`[data-wlab="${d}"]`)
      if (lab) lab.textContent = `${Math.round((st.weights[d] / total) * 100)}%`
      const cell = root.querySelector<HTMLElement>(`[data-contrib="${d}"]`)
      if (cell) {
        const c = r.contributions.find((x) => x.dim === d)
        cell.textContent = c ? `贡献 ${c.contribution.toFixed(2)}` : '权重保留'
      }
    }
    const result = root.querySelector<HTMLElement>('[data-cmp-result]')
    if (result) result.innerHTML = compareResultHTML(st)
  }

  root.addEventListener('input', (e) => {
    const el = e.target as HTMLInputElement
    if (el.dataset.pref) {
      const d = el.dataset.pref as Dimension
      st.prefs[d] = (el.value === 'null' ? null : Number(el.value)) as Preference
      if (d === 'income') st.incomeSig = { cash: current.cash, anchor: current.anchor ? (current.anchor.id ?? current.anchor.name) : null, value: current.anchor?.[st.profile] ?? null, profile: st.profile }
      if (d === 'time') { st.timeSig = current.hours; st.timeRefSig = current.refHours }
    } else if (el.dataset.wdim) {
      const v = Number(el.value)
      st.weights[el.dataset.wdim as Dimension] = Number.isFinite(v) && v >= 0 ? v : 0
    } else if (el.dataset.profile) {
      st.profile = el.value as CompareUiState['profile']
      // 画像分位变化 ⇒ 收入维对照条件变化,旧判断失效
      st.prefs.income = null
      st.incomeSig = null
      const sel = root.querySelector<HTMLSelectElement>('[data-pref="income"]')
      if (sel) sel.value = 'null'
      const hint = root.querySelector<HTMLElement>('[data-bhint="income"]')
      if (hint) hint.textContent = bHint('income', current, st)
      const profSel = root.querySelector<HTMLSelectElement>('[data-profile]')
      if (profSel && ctx().anchor) {
        for (const opt of profSel.options) opt.textContent = `${opt.value.toUpperCase()} = ${wan(ctx().anchor![opt.value as 'p25' | 'p50' | 'p75'])}`
      }
    } else if (el.dataset.veto === 'A' || el.dataset.veto === 'B') {
      if (el.dataset.veto === 'A') st.vetoA = el.value as VetoState
      else st.vetoB = el.value as VetoState
    } else return
    onChange()
    refreshDynamic()
  })

  refreshDynamic()
}
