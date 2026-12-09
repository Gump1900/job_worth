import {describe,it,expect} from 'vitest'
import {defaultScenario,marketReference,futureValue,equivalentAnnual} from '../src/v2/analysis'
describe('有明确假设的原理分析',()=>{
 it('对标原始现金，中位数和P90能回到拟合位置',()=>{
  const s={...defaultScenario(),p50:100000,p90:200000,source:'参考样本'}
  expect(marketReference(100000,s)?.percentile).toBeCloseTo(50,4)
  expect(marketReference(200000,s)?.percentile).toBeCloseTo(90,4)
  expect(marketReference(150000,s)?.percentile).toBeGreaterThan(50)
 })
 it('未知数据不输出排名，无来源或不合理分位拒绝计算',()=>{
  expect(marketReference(100000,defaultScenario())).toBeNull()
  expect(()=>marketReference(100000,{...defaultScenario(),p50:1,p90:2})).toThrow()
  expect(()=>marketReference(100000,{...defaultScenario(),p50:2,p90:1,source:'x'})).toThrow()
 })
 it('现值按年末折现，增长自第二年生效',()=>{
  const v=futureValue(100,{...defaultScenario(),years:2,growth:10,discount:10})
  expect(v.rows[0].income).toBe(100)
  expect(v.rows[1].income).toBeCloseTo(110)
  expect(v.total).toBeCloseTo(200/1.1)
  expect(futureValue(100,{...defaultScenario(),years:2,discount:0}).total).toBe(200)
 })
 it('拒绝非法情景并保持占用时间增加等效年薪下降',()=>{
  expect(()=>futureValue(100,{...defaultScenario(),years:1.5})).toThrow()
  expect(()=>futureValue(100,{...defaultScenario(),discount:NaN})).toThrow()
  expect(equivalentAnnual(100000,2178).value).toBe(100000)
  expect(equivalentAnnual(100000,3000).value).toBeLessThan(100000)
 })
})
