import {describe,it,expect} from 'vitest'
import {defaultJob,DIMENSIONS,type Ratings} from '../src/v2/model'
import {scoreJob,timeScore} from '../src/v2/scoring'
const all=(v:number|null)=>Object.fromEntries(DIMENSIONS.map(d=>[d,[v,v]])) as Ratings
const job=()=>({...defaultJob(),monthlySalary:10000,ratings:all(3)})
describe('v2.3定稿评分',()=>{
 it('时间节点、插值与边界',()=>{
  for(const [ratio,value] of [[.6,100],[.8,75],[1,50],[1.2,25],[1.4,0],[.9,62.5],[2,0]])expect(timeScore(2178*ratio)).toBeCloseTo(value)
  expect(()=>timeScore(100,0)).toThrow()
 })
 it('P50–P75保留区间，绝不取62.5',()=>{
  const r=scoreJob(job(),{lower:50,upper:75})
  expect(r.complete).toBe(true);expect(r.score).toBeNull()
  expect(r.upper-r.lower).toBeCloseTo(.3*.7*25)
  expect(r.dimensions[0]).toMatchObject({min:50,max:67.5})
 })
 it('无参考感受完整可得分；严格模式不出确定分',()=>{
  expect(scoreJob(job())).toMatchObject({score:50,complete:true,label:'未含市场对标的评估'})
  expect(scoreJob({...job(),scoringMode:'strict'})).toMatchObject({score:null,complete:false})
 })
 it('缺失感受不补分，保留未知范围',()=>{
  const p=job();p.ratings.income=[3,null]
  const r=scoreJob(p);expect(r.complete).toBe(false);expect(r.score).toBeNull();expect(r.upper).toBeGreaterThan(r.lower)
 })
 it('增加通勤仅降低时间通道，不影响收入',()=>{
  const a=scoreJob(job(),{lower:50,upper:75}),b=scoreJob({...job(),commuteMinutes:120},{lower:50,upper:75})
  expect(a.dimensions[0]).toEqual(b.dimensions[0]);expect(b.dimensions[1].min).toBeLessThan(a.dimensions[1].min)
 })
 it('背景信息、单位标签和风险不额外加减分，风险独立触发止损标签',()=>{
  const a=scoreJob(job()),b=scoreJob({...job(),education:'博士',school:'985',totalExperienceYears:20,unitNature:'government',riskFlags:['latePay']})
  expect(b.lower).toEqual(a.lower);expect(b.upper).toEqual(a.upper);expect(b.score).toEqual(a.score);expect(b.dimensions).toEqual(a.dimensions)
  expect(b.background.enabled).toBe(false)
  expect(b.verdict.id).toBe('stop-loss')
 })
 it('零权重未知不阻止其余维度，比较口径不同有标识',()=>{
  const p=job();p.ratings.growth=[null,null];p.weights={income:30,time:30,wellbeing:20,security:20,growth:0}
  expect(scoreJob(p).complete).toBe(true)
  expect(scoreJob(p).comparisonKey).not.toBe(scoreJob(p,{lower:50,upper:75}).comparisonKey)
 })
 it('可自由支配休息减少时间，非法时长拒绝',()=>{
  expect(scoreJob({...job(),freeBreakMinutes:60}).dimensions[1].min).toBeGreaterThan(scoreJob(job()).dimensions[1].min)
  expect(()=>scoreJob({...job(),freeBreakMinutes:1440})).toThrow()
 })
})
