import { annualCash, type JobInput, type MonthlyFees } from './model'
/** User-reported withholding only; no tax-law assumptions or tax estimation. */
export function incomeReview(p:JobInput,fees:MonthlyFees){
 const cash=annualCash(p)
 const tax=p.incomeTaxMonthly??null
 if(tax!==null&&(!Number.isFinite(tax)||tax<0))throw new RangeError('实际月均个税须为非负金额，不知道可留空')
 if(!Number.isFinite(p.workCostsMonthly)||p.workCostsMonthly<0)throw new RangeError('工作额外支出须为非负金额')
 if(fees.employee!==null&&(!Number.isFinite(fees.employee)||fees.employee<0))throw new RangeError('个人月缴费须为非负金额')
 const employee=fees.employee===null?null:fees.employee*12,taxAnnual=tax===null?null:tax*12,cost=p.workCostsMonthly*12
 return {cash,employee,tax:taxAnnual,cost,afterKnownDeductions:employee===null||taxAnnual===null?null:cash-employee-taxAnnual-cost}
}
