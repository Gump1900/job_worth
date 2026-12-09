/** 统一官方参照数据注册表（政务公开官方人社工资分位表） */
import type { RefDataset } from './schema'
import szIndustryEdu from './official/sz_industry_edu.json'
import szEduTenure from './official/sz_edu_tenure.json'
import szMgmtLevel from './official/sz_mgmt_level.json'
import hzOccMid from './official/hangzhou_occupation_mid.json'
import hzOccMinor from './official/hangzhou_occupation_minor.json'
import hzTenure from './official/hangzhou_tenure.json'
import hzEdu from './official/hangzhou_education.json'
import hzIndustryEdu from './official/hangzhou_industry_edu.json'
import xaOcc from './official/xian_occupation.json'
import xaIndustryOcc from './official/xian_industry_occupation.json'
import xaPosition from './official/xian_position_level.json'
import cqIndustry from './official/chongqing_industry.json'
import cqOccupation from './official/chongqing_occupation.json'
import cqPosition from './official/chongqing_position_level.json'
import cysIndustry from './official/chuanyu_industry.json'
import cysEducation from './official/chuanyu_education.json'
import cysPosition from './official/chuanyu_position_level.json'
import cysTenure from './official/chuanyu_tenure.json'
import cysOccupation from './official/chuanyu_occupation.json'
import nbInd from './official/ningbo_industry.json'
import nbEdu from './official/ningbo_education.json'
import nbPos from './official/ningbo_position_level.json'
import nbOcc from './official/ningbo_occupation.json'

export const REFERENCE_DATASETS: RefDataset[] = [
  szIndustryEdu as RefDataset,
  szEduTenure as RefDataset,
  szMgmtLevel as RefDataset,
  hzOccMid as RefDataset,
  hzOccMinor as RefDataset,
  hzTenure as RefDataset,
  hzEdu as RefDataset,
  hzIndustryEdu as RefDataset,
  xaOcc as RefDataset,
  xaIndustryOcc as RefDataset,
  xaPosition as RefDataset,
  cqIndustry as RefDataset,
  cqOccupation as RefDataset,
  cqPosition as RefDataset,
  cysIndustry as RefDataset,
  cysEducation as RefDataset,
  cysPosition as RefDataset,
  cysTenure as RefDataset,
  cysOccupation as RefDataset,
  nbInd as RefDataset,
  nbEdu as RefDataset,
  nbPos as RefDataset,
  nbOcc as RefDataset,
]

export * from './schema'
export { findRefs, groupByCaliber } from './resolver'
export type { RefHit } from './resolver'
