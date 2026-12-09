import type { Profile } from '../types'
import { getContributionPolicy, POLICY_VERSION, type ContributionRule } from '../policies/contribution-policies'
export type OverrideField = 'base' | 'employeeRate' | 'employerRate' | 'employeeFixed' | 'employerFixed'
export const overrideKey = (p:Profile,id:string) => `${p.city}:${p.contributionRegion || 'main'}:${id}`
export function contributionRules(p:Profile):ContributionRule[] {
 const policy=getContributionPolicy(p.city)
 const housing={...policy.housing,min:policy.regions?.find(r=>r.id===(p.contributionRegion||'main'))?.housingMin??policy.housing.min}
 const social=policy.social.map(r=>({...r}))
 if(p.city==='suzhou'&&p.contributionRegion==='park')Object.assign(social.find(r=>r.id==='medical')!,{employerRate:6,effective:'2026-04-01',until:'2027-03-31'})
 if(p.city==='shenzhen') {
  if(p.shenzhenLocal) social.find(r=>r.id==='pension')!.employerRate=17
  if(p.shenzhenMedicalTier==='2') Object.assign(social.find(r=>r.id==='medical')!,{label:'职工医保二档',employeeRate:.5,employerRate:1.5,min:16157,max:16157,note:'二档缴费基数为深圳市上年度在岗职工月平均工资(2025 年 16157 元,统计局口径,与公积金上限 48471=16157×3 同源),不随本人工资;手动基数仍可覆盖'})
 }
 return [housing,...social]
}
export function resolveContributionRows(p:Profile) {
 if(!Number.isFinite(p.monthlySalary)||p.monthlySalary<=0)throw new RangeError('月薪须为正数')
 return contributionRules(p).map(rule=>{
  const overrides=p.contributionOverrides?.[overrideKey(p,rule.id)]??{}
  for(const [key,value] of Object.entries(overrides)) {
   if(typeof value!=='number'||!Number.isFinite(value)||value<0||((key==='employeeRate'||key==='employerRate')&&value>100))throw new RangeError('缴费基数、金额或比例不合法')
  }
  const autoBase=Math.min(rule.max??Infinity,Math.max(rule.min,rule.id!=='housing'&&rule.id!=='largeMedical'?(p.socialBase??p.monthlySalary):p.monthlySalary))
  const rawBase=overrides.base??autoBase
  const base=rule.rounding==='yuan'?Math.round(rawBase):rawBase
  const employeeRate=overrides.employeeRate??rule.employeeRate
  const employerRate=overrides.employerRate??rule.employerRate
  const employeeFixed=overrides.employeeFixed??rule.employeeFixed??0
  const employerFixed=overrides.employerFixed??rule.employerFixed??0
  const round=(n:number)=>Math.round((n+Number.EPSILON)*100)/100
  return {...rule,key:overrideKey(p,rule.id),autoBase,base,employeeRate,employerRate,employeeFixed,employerFixed,
   manualFields:Object.keys(overrides) as OverrideField[],
   employee:rule.rounding==='yuan'?Math.round(base*employeeRate/100+employeeFixed):round(base*employeeRate/100+employeeFixed),employer:rule.rounding==='yuan'?Math.round(base*employerRate/100+employerFixed):round(base*employerRate/100+employerFixed),
   outsideRange:base<rule.min||(rule.max!==null&&base>rule.max)}
 })
}
export function policyContributions(p:Profile) {
 const rows=resolveContributionRows(p)
 const housing=rows.find(r=>r.id==='housing')!
 const sum=(side:'employee'|'employer')=>Math.round(rows.filter(r=>r.id!=='housing').reduce((s,r)=>s+r[side],0)*100)/100
 const socialEmployee=sum('employee'),socialEmployer=sum('employer')
 return {housingEmployer:housing.employer,housingEmployee:housing.employee,socialEmployee,socialEmployer,
  employeeAnnual:Math.round((housing.employee+socialEmployee)*1200)/100,
  employerSocialAnnual:Math.round(socialEmployer*1200)/100,policyVersion:POLICY_VERSION,rows}
}
