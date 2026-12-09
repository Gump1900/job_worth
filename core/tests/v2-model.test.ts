import {describe,it,expect} from 'vitest'
import {defaultJob,annualCash,timeLedger,financialLedger,fitAssessment,normalizeWeights,evaluateJob,DIMENSIONS,WEIGHT_PRESETS,payrollMonthlySalary,type Ratings} from '../src/v2/model'
import {INDUSTRIES,UNIT_NATURES,EMPLOYMENTS,JOB_SUGGESTIONS} from '../src/v2/taxonomy'
const job=()=>({...defaultJob(),monthlySalary:10000})
const fees={employee:2000,housingEmployer:1200,socialEmployer:2500}
const all=(value:number|null):Ratings=>Object.fromEntries(DIMENSIONS.map(id=>[id,[value,value]])) as Ratings
describe('v2 客观账本',()=>{
 it('固定薪数已含的奖金不重复，全年总收入不再叠加奖金',()=>{
  expect(annualCash({...job(),salaryMonths:13,bonusAnnual:20000})).toBe(150000)
  expect(annualCash({...job(),payMode:'annual',annualSalary:180000,bonusAnnual:20000})).toBe(180000)
 })
 it('时薪按独立计薪小时计算；波动收入已含提成奖金',()=>{
  expect(annualCash({...job(),payMode:'hourly',hourlyRate:50,paidHoursPerMonth:120,bonusAnnual:3000})).toBe(75000)
  expect(annualCash({...job(),payMode:'variable',monthlySalary:15000,bonusAnnual:3000})).toBe(180000)
 })
 it('未填年薪时允许界面显示待填状态，正式计算仍拒绝0收入',()=>{
  const p={...defaultJob(),payMode:'annual' as const}
  expect(payrollMonthlySalary(p)).toBe(0)
  expect(()=>annualCash(p)).toThrow()
 })
 it('通勤和下班额外工作都计入完整占用；远程通勤减少',()=>{
  const p=job(),base=timeLedger(p)
  expect(base.attendanceDays).toBe(242)
  expect(base.workHours).toBe(1936)
  expect(base.commuteHours).toBe(242)
  expect(base.totalHours).toBe(2178)
  expect(timeLedger({...p,wfhDays:5}).commuteHours).toBe(0)
  expect(timeLedger({...p,offHoursPerWeek:5}).offHours).toBe(242)
 })
 it('增加工时或通勤降低时薪，年假增加提高时薪',()=>{
  const p=job(),base=financialLedger(p,fees)
  expect(financialLedger({...p,hoursAtWork:12},fees).cashPerHour).toBeLessThan(base.cashPerHour)
  expect(financialLedger({...p,commuteMinutes:120},fees).cashPerHour).toBeLessThan(base.cashPerHour)
  expect(financialLedger({...p,annualLeave:20},fees).cashPerHour).toBeGreaterThan(base.cashPerHour)
 })
 it('按周填写可用于轮班，与等价每天工时一致',()=>{
  const p=job()
  expect(timeLedger({...p,scheduleMode:'weekly',weeklyPresenceHours:40})).toEqual(timeLedger({...p,hoursAtWork:8}))
 })
 it('单位公积金计入总报酬，单位社保不混入现金，个人不重复加总',()=>{
  const r=financialLedger({...job(),workCostsMonthly:500},fees)
  expect(r.cash).toBe(120000)
  expect(r.compensation).toBe(134400)
  expect(r.employeeAnnual).toBe(24000)
  expect(r.disposableBeforeTax).toBe(90000)
  expect(r.employerSocialAnnual).toBe(30000)
 })
 it('未知缴费不填0；仍能查看税前现金时薪',()=>{
  const r=financialLedger(job(),{employee:null,housingEmployer:null,socialEmployer:null})
  expect(r.cashPerHour).toBeGreaterThan(0)
  expect(r.compensation).toBeNull()
  expect(r.disposablePerHour).toBeNull()
 })
 it('工资、工时、远程天数或假期无效时拒绝计算',()=>{
  expect(()=>annualCash({...job(),monthlySalary:NaN})).toThrow()
  expect(()=>timeLedger({...job(),wfhDays:6})).toThrow()
  expect(()=>timeLedger({...job(),annualLeave:300})).toThrow()
  expect(()=>timeLedger({...job(),hoursAtWork:24,weeklyWorkDays:7})).toThrow()
 })
})
describe('v2 偏好与缺失值',()=>{
 it('完整回答3对应50；预设不是来源于年龄的自动权重',()=>{
  const r=fitAssessment(all(3),WEIGHT_PRESETS.balanced.weights)
  expect(r.score).toBe(50);expect(r.coverage).toBe(1)
 })
 it('未回答不补50、不补0，不展示总分点值',()=>{
  const r=fitAssessment(all(null),WEIGHT_PRESETS.balanced.weights)
  expect(r.score).toBeNull();expect(r.lower).toBe(0);expect(r.upper).toBe(100);expect(r.coverage).toBe(0)
 })
 it('单题已答保留证据，覆盖范围只扩展未知题',()=>{
  const ratings=all(5);ratings.income=[5,null]
  const r=fitAssessment(ratings,WEIGHT_PRESETS.balanced.weights)
  expect(r.score).toBeNull();expect(r.lower).toBe(90);expect(r.upper).toBe(100);expect(r.coverage).toBeCloseTo(.9)
 })
 it('权重为0的未知项不会阻止其余结果；总权重归一化',()=>{
  const ratings=all(null);ratings.income=[5,5]
  const r=fitAssessment(ratings,{income:10,time:0,wellbeing:0,security:0,growth:0})
  expect(r.score).toBe(100);expect(r.coverage).toBe(1)
  expect(normalizeWeights({income:10,time:10,wellbeing:10,security:10,growth:10})).toEqual({income:.2,time:.2,wellbeing:.2,security:.2,growth:.2})
 })
 it('五种预设均合计100；全零、负值、无穷、非法感受值被拒绝',()=>{
  for(const preset of Object.values(WEIGHT_PRESETS))expect(Object.values(preset.weights).reduce((a,b)=>a+b,0)).toBe(100)
  expect(()=>normalizeWeights({income:0,time:0,wellbeing:0,security:0,growth:0})).toThrow()
  expect(()=>normalizeWeights({...WEIGHT_PRESETS.balanced.weights,income:-1})).toThrow()
  expect(()=>normalizeWeights({...WEIGHT_PRESETS.balanced.weights,income:Infinity})).toThrow()
  expect(()=>fitAssessment(all(6),WEIGHT_PRESETS.balanced.weights)).toThrow()
 })
 it('只换权重改变适配度，不改变客观账本',()=>{
  const p={...job(),ratings:{income:[5,5],time:[1,1],wellbeing:[3,3],security:[3,3],growth:[4,4]} as Ratings}
  const a=evaluateJob({...p,weights:WEIGHT_PRESETS.income.weights},fees),b=evaluateJob({...p,weights:WEIGHT_PRESETS.life.weights},fees)
  expect(a.financial).toEqual(b.financial)
  expect(a.fit.score).toBeGreaterThan(b.fit.score!)
 })
 it('单位性质、行业、用工关系不产生隐藏加分，风险单列',()=>{
  const p={...job(),ratings:all(5),riskFlags:['latePay','safety']}
  const a=evaluateJob(p,fees),b=evaluateJob({...p,unitNature:'government',employment:'public-post',industry:'P',experienceYears:30},fees)
  expect(a.financial).toEqual(b.financial);expect(a.fit).toEqual(b.fit)
  expect(a.flags.map(f=>f.id)).toEqual(['latePay','safety']);expect(a.fit.score).toBe(100)
 })
 it('无同口径真实样本时，不生成市场百分位',()=>{
  const r=evaluateJob(job(),fees)
  expect(r.market.status).toBe('unavailable');expect(r.market).not.toHaveProperty('percentile')
 })
})
describe('跨行业输入导航',()=>{
 it('20行业门类及其他入口，与岗位建议分开',()=>{
  expect(INDUSTRIES).toHaveLength(21)
  expect(JOB_SUGGESTIONS.Q).toContain('护士')
  expect(JOB_SUGGESTIONS.P).toContain('教师')
  expect(JOB_SUGGESTIONS.C).toContain('数控技工')
  expect(JOB_SUGGESTIONS.G).toContain('货车司机')
  expect(UNIT_NATURES.map(x=>x[0])).toContain('nonprofit')
  expect(EMPLOYMENTS.map(x=>x[0])).toContain('dispatch')
 })
})
