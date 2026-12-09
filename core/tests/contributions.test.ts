import { describe, it, expect } from 'vitest'
import { contributions } from '../src/contributions'
import { computeR } from '../src/legacy/real-compensation'
import { personas } from '../src/legacy/fixtures/personas'
const p = personas[0].profile
describe('用户填写的缴费基数与比例', () => {
 it('分别按社保、公积金基数计算个人和单位缴费', () => {
  const profile = {...p, socialBase: 10000, socialEmployeeRate: 10, socialEmployerRate: 20, hfBase: 20000, hfEmployeeRate: 7, hfEmployerRate: 12}
  expect(contributions(profile)).toEqual({socialEmployee:1000,socialEmployer:2000,housingEmployee:1400,housingEmployer:2400,employeeAnnual:28800,employerSocialAnnual:24000})
  expect(computeR(profile).housingFund).toBe(28800)
  expect(computeR(profile).rCash).toBe(computeR(p).rCash)
  expect(computeR(profile).rTotal).toBe(computeR(p).rCash+28800)
 })
 it('零基数/零比例不会沿用旧缴存额', () => {
  expect(computeR({...p,hfBase:0,hfEmployerRate:12}).housingFund).toBe(0)
  expect(contributions({...p,socialBase:20000,socialEmployeeRate:0}).socialEmployee).toBe(0)
 })
 it('兼容原有样例，并不重复计入个人缴费', () => {
  expect(contributions(p).housingEmployer).toBe(p.hfMonthly)
  expect(contributions(p).socialEmployer).toBe(0)
 })
})
