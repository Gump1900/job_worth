import { describe, expect, it } from 'vitest'
import { personas } from '../src/legacy/fixtures/personas'
import { computeR } from '../src/legacy/real-compensation'
import { overrideKey, policyContributions, resolveContributionRows } from '../src/contributions/policy'
import { CONTRIBUTION_POLICIES, POLICY_VERSION } from '../src/policies/contribution-policies'
import type { Profile } from '../src/types'
const profile = (city='hangzhou',monthlySalary=28000):Profile=>({...personas[0].profile,city,monthlySalary,contributionPolicyVersion:POLICY_VERSION})
const row=(p:Profile,id:string)=>resolveContributionRows(p).find(r=>r.id===id)!
describe('城市缴费规则与工资自动联动',()=>{
 it('杭州 28K 月薪：社保封顶，公积金仍按实际工资',()=>{
  const p=profile()
  expect(row(p,'pension').base).toBe(25611)
  expect(row(p,'housing').base).toBe(28000)
  expect(row(p,'housing').employer).toBe(3360)
  expect(row({...p,monthlySalary:20000},'pension').base).toBe(20000)
  expect(row({...p,monthlySalary:60000},'housing').base).toBe(42151)
 })
 it('六城市高薪分别按各自公积金上限计算',()=>{
  const expected={hangzhou:42151,beijing:36348,shanghai:37731,shenzhen:48471,guangzhou:41697,chengdu:32969}
  for(const [city,max] of Object.entries(expected))expect(row(profile(city,100000),'housing').base).toBe(max)
  expect(row(profile('shanghai',100000),'housing').employerRate).toBe(7)
 })
 it('广州养老、医保、失业使用不同上限',()=>{
  const p=profile('guangzhou',100000)
  expect(row(p,'pension').base).toBe(27603)
  expect(row(p,'medical').base).toBe(31170)
  expect(row(p,'unemployment').base).toBe(42933)
  expect(row(p,'injury').base).toBe(100000)
 })
 it('低薪分别保底；杭州、成都和深圳特殊地区下限可选',()=>{
  expect(row(profile('hangzhou',1000),'pension').base).toBe(5122)
  expect(row(profile('hangzhou',1000),'housing').base).toBe(2660)
  expect(row({...profile('hangzhou',1000),contributionRegion:'county'},'housing').base).toBe(2430)
  expect(row({...profile('chengdu',1000),contributionRegion:'county'},'housing').base).toBe(2200)
  expect(row({...profile('shenzhen',1000),contributionRegion:'new'},'housing').base).toBe(2700)
 })
 it('手动基数与费率跟随字段保存，工资变化不会覆盖，清除后恢复自动',()=>{
  const p=profile(),key=overrideKey(p,'housing')
  p.contributionOverrides={[key]:{base:10000,employeeRate:5,employerRate:7}}
  expect(row({...p,monthlySalary:60000},'housing').base).toBe(10000)
  expect(row(p,'housing').employer).toBe(700)
  expect(row({...p,city:'shanghai'},'housing').base).toBe(28000)
  expect(row({...p,contributionOverrides:{}},'housing').base).toBe(28000)
  expect(p.contributionOverrides[key].base).toBe(10000)
 })
 it('手动零值按实际计算，超出参考范围显示标记，不静默覆盖',()=>{
  const p=profile(),key=overrideKey(p,'housing')
  expect(row({...p,contributionOverrides:{[key]:{base:0}}},'housing').employer).toBe(0)
  const manual=row({...p,contributionOverrides:{[key]:{base:90000}}},'housing')
  expect(manual.base).toBe(90000)
  expect(manual.outsideRange).toBe(true)
 })
 it('深圳户籍与医保档位独立影响费率，生育不会重复计入医保',()=>{
  const p=profile('shenzhen',10000)
  expect(row(p,'pension').employerRate).toBe(16)
  expect(row({...p,shenzhenLocal:true},'pension').employerRate).toBe(17)
  expect(row(p,'medical').employee).toBe(200)
  expect(row({...p,shenzhenMedicalTier:'2'},'medical').employee).toBeCloseTo(80.79,1) // #4-B2:二档基数=市平16157×0.5%,不随本人工资
  expect(row(p,'maternity').employer).toBe(50)
 })
 it('深圳医保二档基数按市平工资固定,不随本人工资(#4-B2)', () => {
  const p = profile('shenzhen', 30000)
  const tier2 = resolveContributionRows({ ...p, shenzhenMedicalTier: '2' })
  const med = tier2.find(r => r.id === 'medical')!
  expect(med.base).toBe(16157)  // 深圳市上年度在岗职工月均工资(统计局 2025,公积金上限 48471=16157×3 同源)
  expect(med.employee).toBeCloseTo(80.79, 1)   // 16157×0.5%
  expect(med.employer).toBeCloseTo(242.36, 1)  // 16157×1.5%
  expect(med.label).toBe('职工医保二档')
  const tier1 = resolveContributionRows(p)
  expect(tier1.find(r => r.id === 'medical')!.base).toBe(30000)  // 一档仍按本人工资
})

 it('北京医保固定3元计入个人扣款；公积金计入真实报酬但个人社保不重复加总',()=>{
  const p=profile('beijing',10000)
  expect(row(p,'medical').employee).toBe(203)
  const fees=policyContributions(p)
  expect(fees.employeeAnnual).toBeCloseTo((fees.socialEmployee+fees.housingEmployee)*12,2)
  expect(computeR(p).rTotal).toBe(computeR(p).rCash+fees.housingEmployer*12)
 })
 it('拒绝损坏的覆盖值和未支持的城市，不输出NaN',()=>{
  const p=profile(),key=overrideKey(p,'housing')
  for(const value of [NaN,Infinity,-1])expect(()=>row({...p,contributionOverrides:{[key]:{base:value}}},'housing')).toThrow()
  expect(()=>resolveContributionRows(profile('unknown'))).toThrow()
 })
 it('每城内置上下限、生效期、参考来源；不以统一社保上限代替分险种',()=>{
  expect(Object.keys(CONTRIBUTION_POLICIES)).toHaveLength(10)
  for(const p of Object.values(CONTRIBUTION_POLICIES)){
   expect(p.sources.length).toBeGreaterThan(1)
   for(const r of [p.housing,...p.social]){
    expect(r.min).toBeGreaterThanOrEqual(0)
    if(r.max!==null)expect(r.max).toBeGreaterThanOrEqual(r.min)
    expect(r.effective).toMatch(/^2026-/)
    expect(r.until>=r.effective).toBe(true)
   }
  }
 })
})
