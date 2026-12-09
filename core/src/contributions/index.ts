import type { Profile } from '../types'
import { policyContributions } from './policy'

/** 新网页使用分城市分险种政策，未启用时兼容旧版输入。比例单位为百分数。 */
export function contributions(p: Profile) {
  if(p.contributionPolicyVersion) return policyContributions(p)
  const monthly = (base = 0, rate = 0) => base * rate / 100
  const housingEmployer = p.hfBase === undefined ? p.hfMonthly : monthly(p.hfBase, p.hfEmployerRate)
  const housingEmployee = monthly(p.hfBase, p.hfEmployeeRate)
  const socialEmployer = monthly(p.socialBase, p.socialEmployerRate)
  const socialEmployee = monthly(p.socialBase, p.socialEmployeeRate)
  return { housingEmployer, housingEmployee, socialEmployer, socialEmployee,
    employeeAnnual: (housingEmployee + socialEmployee) * 12,
    employerSocialAnnual: socialEmployer * 12 }
}
