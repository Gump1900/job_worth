import type { Profile } from '../types'

/** 市场时间锚:国家统计局周工时 48.6h ÷ 5 = 9.72h/天在司 + 通勤约 1h(spec §4.1 ③),常数不随用户变 */
export const H_MARKET_PER_DAY = 10.72

/** 年工作日 = 52×周工作天数 −(年假 + 法定假日 + 病假×0.6) */
export function annualWorkDays(p: Profile): number {
  return 52 * p.weeklyWorkDays - (p.annualLeave + p.publicHolidays + p.sickLeave * 0.6)
}

/** 到岗比 =(周工作天数 − WFH 天数)/ 周工作天数,clamp 0–1 */
export function attendanceRatio(p: Profile): number {
  if (p.weeklyWorkDays <= 0) return 0
  return Math.min(1, Math.max(0, (p.weeklyWorkDays - p.wfhDays) / p.weeklyWorkDays))
}

/** 在司 + 通勤×到岗比 − 0.5×摸鱼(h/天);≤0 抛错防强度除零 */
export function hYouPerDay(p: Profile): number {
  const h = p.hoursAtWork + p.commuteHours * attendanceRatio(p) - 0.5 * p.slackHours
  if (h <= 0) {
    throw new RangeError(`hYouPerDay must be > 0, got ${h}(在司 ${p.hoursAtWork}h,摸鱼 ${p.slackHours}h)`)
  }
  return h
}

export function hYouAnnual(p: Profile): number {
  return hYouPerDay(p) * annualWorkDays(p)
}
