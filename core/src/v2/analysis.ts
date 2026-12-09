/** Scenario tools: assumptions are explicit and never mixed into factual pay. */
export interface Scenario {p50:number|null;p90:number|null;source:string;years:number;growth:number;discount:number}
export const defaultScenario=():Scenario=>({p50:null,p90:null,source:'',years:10,growth:0,discount:3})
function normalCdf(x:number){
 const sign=x<0?-1:1,z=Math.abs(x)/Math.sqrt(2),t=1/(1+.3275911*z)
 const erf=1-(((((1.061405429*t-1.453152027)*t)+1.421413741)*t-.284496736)*t+.254829592)*t*Math.exp(-z*z)
 return (1+sign*erf)/2
}
export function marketReference(cash:number,s:Scenario){
 if(s.p50===null&&s.p90===null)return null
 if(!s.source.trim())throw new RangeError('请填写参考来源、年份及对标群体')
 if(!Number.isFinite(cash)||cash<=0||!Number.isFinite(s.p50)||!Number.isFinite(s.p90)||s.p50!<=0||s.p90!<=s.p50!)throw new RangeError('参考年薪须满足 P90 > P50 > 0，且两者均需填写')
 const sigma=Math.log(s.p90!/s.p50!)/1.2815515655446004
 return {percentile:100*normalCdf(Math.log(cash/s.p50!)/sigma),medianRatio:cash/s.p50!,source:s.source.trim()}
}
export function futureValue(cash:number,s:Scenario){
 if(!Number.isFinite(cash)||cash<=0||!Number.isInteger(s.years)||s.years<1||s.years>40||!Number.isFinite(s.growth)||s.growth< -50||s.growth>50||!Number.isFinite(s.discount)||s.discount<0||s.discount>30)throw new RangeError('情景范围：1–40年、增长率−50%至50%、折现率0%至30%')
 const rows=Array.from({length:s.years},(_,i)=>{const year=i+1,income=cash*(1+s.growth/100)**i;return {year,income,presentValue:income/(1+s.discount/100)**year}})
 return {rows,total:rows.reduce((sum,r)=>sum+r.presentValue,0)}
}
export function equivalentAnnual(cash:number,totalHours:number){
 if(!Number.isFinite(cash)||cash<=0||!Number.isFinite(totalHours)||totalHours<=0)throw new RangeError('收入和占用时间须为正数')
 // A comparison convention: 5 days, 8 hours + 1 hour commute, 18 leave/holiday days.
 const referenceHours=(52*5-18)*9
 return {referenceHours,value:cash/totalHours*referenceHours}
}
