import {describe,it,expect} from 'vitest'
import {SALARY_DATASETS,salaryDatasetsForCity,salaryReference,suggestSalaryRows} from '../src/v2/salary-reference'
import {resolveContributionRows} from '../src/contributions/policy'
import {personas} from '../src/legacy/fixtures/personas'
const profile=(city:string,salary=100000,contributionRegion='main')=>({...personas[0].profile,city,monthlySalary:salary,contributionRegion,contributionOverrides:{}})
describe('公开薪资数据与范围',()=>{
 it('导入的数据逐项有五个正数分位，顺序正确，标识与职业唯一',()=>{
  for(const dataset of SALARY_DATASETS){
   expect(dataset.url).toMatch(/^https:/)
   expect(new Set(dataset.rows.map(r=>r.id)).size).toBe(dataset.rows.length)
   expect(new Set(dataset.rows.map(r=>r.name)).size).toBe(dataset.rows.length)
   for(const r of dataset.rows){expect(r.values).toHaveLength(5);expect(Math.min(...r.values)).toBeGreaterThan(0);expect(r.values).toEqual([...r.values].sort((a,b)=>a-b))}
  }
 })
 it('深圳、广州报告名称年份不冒充工资数据年份',()=>{
  expect(SALARY_DATASETS.find(s=>s.id==='shenzhen')?.period).toBe('2024')
  expect(SALARY_DATASETS.find(s=>s.id==='guangzhou')?.period).toBe('2024')
  expect(SALARY_DATASETS.find(s=>s.id==='national')?.period).toBe('2025')
 })
 it('深圳软件工程师原始行保留，原始分位直接定位，不伪造精确排名',()=>{
  const d=SALARY_DATASETS.find(s=>s.id==='shenzhen')!,row=d.rows.find(r=>r.name==='计算机软件工程技术人员')!
  expect(row.values).toEqual([96000,132000,184648,266342,366246])
  expect(salaryReference(d.id,row.id,184648)).toMatchObject({lower:50,upper:50,medianRatio:1})
  expect(salaryReference(d.id,row.id,200000)).toMatchObject({lower:50,upper:75})
  expect(salaryReference(d.id,row.id,500000)).toMatchObject({lower:90,upper:100})
  expect(salaryReference(d.id,row.id,10000)).toMatchObject({lower:0,upper:10})
 })
 it('广州与深圳同名护理职业不共用薪资；全国不按城市系数变造',()=>{
  const sz=SALARY_DATASETS.find(s=>s.id==='shenzhen')!,gz=SALARY_DATASETS.find(s=>s.id==='guangzhou')!
  expect(sz.rows.find(r=>r.name==='护理人员')?.values).not.toEqual(gz.rows.find(r=>r.name==='护理人员')?.values)
  expect(salaryDatasetsForCity('hangzhou').map(d=>d.id)).toEqual(['national'])
  expect(salaryDatasetsForCity('nanjing').map(d=>d.id)).toEqual(['jiangsu','national'])
  expect(salaryDatasetsForCity('shenzhen').map(d=>d.id)).toEqual(['shenzhen','national'])
 })
 it('全国表 61 类全量,锚行与一手发布页逐位一致(#4-B1)', () => {
  const nat = SALARY_DATASETS.find(s => s.id === 'national')!
  expect(nat.rows).toHaveLength(61)
  const eng = nat.rows.find(r => r.name === '工程技术人员')!
  expect(eng.values).toEqual([42000, 55200, 79500, 123700, 192300])
  expect(nat.rows.find(r => r.name === '教学人员(企业)')).toBeTruthy()
  expect(nat.limits).toContain('一手存档逐行复核重建')
})

 it('岗位建议不等于确认参考；损坏选择和无效工资被拒绝',()=>{
  const dataset=SALARY_DATASETS.find(s=>s.id==='shenzhen')!
  expect(suggestSalaryRows(dataset,'护士').map(r=>r.name)).toContain('护理人员')
  expect(()=>salaryReference('shenzhen','',100000)).toThrow()
  expect(()=>salaryReference('national','national-202',NaN)).toThrow()
 })
})
describe('扩展城市缴费政策',()=>{
 it('江苏正式基数替代年初暂行值；两个城市公积金分别封顶',()=>{
  for(const city of ['nanjing','suzhou'])expect(resolveContributionRows(profile(city)).find(r=>r.id==='pension')?.base).toBe(25127)
  expect(resolveContributionRows(profile('nanjing')).find(r=>r.id==='housing')?.base).toBe(42400)
  expect(resolveContributionRows(profile('suzhou')).find(r=>r.id==='housing')?.base).toBe(40600)
 })
 it('苏州普通职工与低工资核准下限不同；园区医保独立',()=>{
  expect(resolveContributionRows(profile('suzhou',1000)).find(r=>r.id==='housing')?.base).toBe(5025)
  expect(resolveContributionRows(profile('suzhou',1000,'approved')).find(r=>r.id==='housing')?.base).toBe(2660)
  expect(resolveContributionRows(profile('suzhou',10000,'park')).find(r=>r.id==='medical')).toMatchObject({employee:205,employer:600,until:'2027-03-31'})
 })
 it('武汉公积金自然年上限与社保上限独立，医疗附加7元',()=>{
  const rows=resolveContributionRows(profile('wuhan'))
  expect(rows.find(r=>r.id==='housing')?.base).toBe(36072.25)
  expect(rows.find(r=>r.id==='pension')?.base).toBe(22761)
  expect(rows.find(r=>r.id==='medical')?.employee).toBe(462.22)
 })
 it('西安三险和医保各自封顶，大额补充固定，公积金依通知取整',()=>{
  const rows=resolveContributionRows(profile('xian'))
  expect(rows.find(r=>r.id==='pension')?.base).toBe(23685)
  expect(rows.find(r=>r.id==='medical')).toMatchObject({base:25660,employerRate:7,until:'2026-11-30'})
  expect(rows.find(r=>r.id==='largeMedical')).toMatchObject({base:0,employee:1.6,employer:6.4})
  expect(rows.find(r=>r.id==='housing')).toMatchObject({base:32726,employee:3927,employer:3927})
 })
})
