import {describe,it,expect} from 'vitest'
import {backgroundReferences,validateBackground} from '../src/v2/background-reference'
import {defaultJob,type JobInput} from '../src/v2/model'
const job=():JobInput=>({...defaultJob(),city:'hangzhou',industry:'C',education:'本科',totalExperienceYears:5})
describe('确定性背景输入与参照',()=>{
 it('命中现有行业×学历表，但不伪造包含工龄的联合参照',()=>{
  const hits=backgroundReferences(job())
  expect(hits.some(h=>h.record.dims.some(d=>d.type==='industry')&&h.record.dims.some(d=>d.type==='education'))).toBe(true)
  expect(hits.every(h=>!h.record.dims.some(d=>d.type==='province')&&h.record.dims.find(d=>d.type==='city')?.value==='杭州')).toBe(true)
  expect(hits.some(h=>h.record.dims.length===4)).toBe(false)
 })
 it('学历改变更新可匹配记录，不改变输入薪资',()=>{
  const p=job(),before=backgroundReferences(p).map(h=>h.record.id)
  const cash=p.monthlySalary;p.education='硕士'
  expect(backgroundReferences(p).map(h=>h.record.id)).not.toEqual(before)
  expect(p.monthlySalary).toBe(cash)
 })
 it('不把未知、旧版合并学历或学校映射成虚构分组',()=>{
  const p=job();p.education='高中及以下';p.school='任意学校'
  expect(backgroundReferences(p).some(h=>h.record.dims.some(d=>d.type==='education'))).toBe(false)
  p.education='';p.totalExperienceYears=null
  expect(backgroundReferences(p).some(h=>h.record.dims.some(d=>d.type==='tenure'))).toBe(false)
 })
 it('不静默四舍五入经验，也不将20年放进两个桶',()=>{
  const p=job();p.totalExperienceYears=3.5
  expect(backgroundReferences(p).some(h=>h.record.dims.some(d=>d.type==='tenure'))).toBe(false)
  p.totalExperienceYears=20
  expect(backgroundReferences(p).filter(h=>h.record.dims.some(d=>d.type==='tenure'))).toHaveLength(1)
 })
 it('川渝资料保留区域范围，不冒充成都单城',()=>{
  const p=job();p.city='chengdu'
  const hits=backgroundReferences(p)
  expect(hits.length).toBeGreaterThan(0)
  expect(hits.every(h=>h.record.dims.some(d=>d.type==='province'&&d.value==='川渝地区'))).toBe(true)
 })
 it('其他城市可按实际城市名称检索；不跨城找相同学历',()=>{
  const p=job();p.city='other';p.otherCity='宁波市'
  expect(backgroundReferences(p).every(h=>h.record.dims.some(d=>d.type==='city'&&d.value==='宁波'))).toBe(true)
  p.otherCity='未知城市';expect(backgroundReferences(p)).toEqual([])
 })
 it('相关经验不能超过总工龄，允许空白且不以毕业年份反推',()=>{
  const p=job();p.experienceYears=6;expect(()=>validateBackground(p)).toThrow('不能超过')
  p.totalExperienceYears=undefined;p.graduationYear=2020;expect(()=>validateBackground(p)).not.toThrow()
  p.experienceYears=NaN;expect(()=>validateBackground(p)).toThrow()
 })
})
