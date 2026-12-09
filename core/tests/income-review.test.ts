import {describe,it,expect} from 'vitest'
import {defaultJob} from '../src/v2/model'
import {incomeReview} from '../src/v2/income-review'
const fees={employee:1000,housingEmployer:500,socialEmployer:1000}
describe('收入页扣款核对',()=>{
 it('按实填个税、个人缴费和工作成本年化，不把单位缴费当个人现金',()=>{
  const p={...defaultJob(),monthlySalary:15000,incomeTaxMonthly:500,workCostsMonthly:200}
  expect(incomeReview(p,fees)).toEqual({cash:180000,employee:12000,tax:6000,cost:2400,afterKnownDeductions:159600})
 })
 it('未知个税与明确0分开；旧存储没有字段时不自动补0',()=>{
  const p={...defaultJob(),monthlySalary:15000}
  expect(incomeReview(p,fees).afterKnownDeductions).toBeNull()
  expect(incomeReview({...p,incomeTaxMonthly:0},fees).afterKnownDeductions).toBe(168000)
 })
 it('个人实缴未知时仍不生成确定的扣后现金',()=>{
  const p={...defaultJob(),monthlySalary:15000,incomeTaxMonthly:0}
  expect(incomeReview(p,{...fees,employee:null}).afterKnownDeductions).toBeNull()
 })
 it('非法扣款不被当作合法现金增加，修改工时不改收入核对',()=>{
  const p={...defaultJob(),monthlySalary:15000,incomeTaxMonthly:500}
  expect(()=>incomeReview({...p,incomeTaxMonthly:-1},fees)).toThrow()
  expect(()=>incomeReview({...p,incomeTaxMonthly:NaN},fees)).toThrow()
  expect(incomeReview({...p,hoursAtWork:12},fees)).toEqual(incomeReview(p,fees))
 })
})
