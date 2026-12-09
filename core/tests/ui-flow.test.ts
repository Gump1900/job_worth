import { describe, expect, it } from 'vitest'
import { applyExample } from '../../src/state'
import { renderQuickForm } from '../../src/components/quick-form'
import { renderDetailForm } from '../../src/components/detail-form'
import { buildReportData, renderReportView } from '../../src/components/report-view'

describe('快填分流、精细项与报告渲染回归', () => {
  it('Step 1 快填页包含 5 道具体状态题、诉求单选、底线勾选与跳过/继续双入口', () => {
    const state = applyExample('software')
    const html = renderQuickForm(state)
    expect(html).toContain('这笔收入对当下生活的覆盖度？')
    expect(html).toContain('下班和休息日，工作外时间能真正归自己吗？')
    expect(html).toContain('跳过精细项，直接看分数和结论')
    expect(html).toContain('继续补充精细账')
    expect(html).toContain('刚入职 / 说不清（跳过）')
    expect(html).not.toContain('v2.3')
    // 防 HTML5 stepMismatch 回归：月薪与年工时参照使用 step=1，接受任意整数值
    expect(html).toContain('name="monthlySalary" type="number" min="1" max="10000000" step="1"')
  })

  it('Step 2 精细项包含 10 城社保、实扣个税、打卡休假与跳过入口', () => {
    const state = applyExample('software')
    const html = renderDetailForm(state)
    expect(html).toContain('社保统一申报工资基数')
    expect(html).toContain('平均每月实际扣缴个税')
    expect(html).toContain('精确打卡时间')
    expect(html).toContain('暂不保存精细项，直接看结果')
    expect(html).toContain('name="timeReferenceHours" type="number" min="500" max="5000" step="1"')
  })

  it('跳过精细项直出报告：展示明确标签、分数、快速估算口径与官方多切片，切换切片不丢状态', () => {
    const state = applyExample('software')
    state.job.detailCompleted = false
    const htmlQuick = renderReportView(state)
    expect(htmlQuick).toContain('快速估算口径')
    expect(htmlQuick).toContain('补充精细项')
    expect(htmlQuick).toContain('隐含交换账')
    expect(htmlQuick).toContain('状态：覆盖后有一定结余或储蓄')

    // 切换为不对标模式，状态分与五维拆解仍完整保留
    state.selectedMarketKey = '__none'
    const htmlNoMarket = renderReportView(state)
    expect(htmlNoMarket).toContain('未含市场对标')
    expect(htmlNoMarket).toContain('状态：覆盖后有一定结余或储蓄')

    // 走完精细项，口径升级为精细账本口径
    state.job.detailCompleted = true
    state.selectedMarketKey = null
    const htmlDetailed = renderReportView(state)
    expect(htmlDetailed).toContain('精细账本口径')
  })

  it('勾选底线风险后，报告顶部直接锁定「触碰底线 · 建议止损」并单列风险区', () => {
    const state = applyExample('software')
    state.job.riskFlags = ['latePay']
    const { scored } = buildReportData(state)
    expect(scored.verdict.id).toBe('stop-loss')
    const html = renderReportView(state)
    expect(html).toContain('触碰底线 · 建议止损')
    expect(html).toContain('存在严重欠薪或恶意克扣')
  })
})
