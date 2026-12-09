import { REFERENCE_DATASETS, type RefDataset, type RefRecord } from '../data/reference'
import type { JobInput } from './model'

// Explicit correspondence to GB/T4754 section labels used by the source tables.
const industries:Record<string,string>={A:'农、林、牧、渔业',B:'采矿业',C:'制造业',D:'电力、热力、燃气及水生产和供应业',E:'建筑业',F:'批发和零售业',G:'交通运输、仓储和邮政业',H:'住宿和餐饮业',I:'信息传输、软件和信息技术服务业',J:'金融业',K:'房地产业',L:'租赁和商务服务业',M:'科学研究和技术服务业',N:'水利、环境和公共设施管理业',O:'居民服务、修理和其他服务业',P:'教育',Q:'卫生和社会工作',R:'文化、体育和娱乐业',S:'公共管理、社会保障和社会组织',T:'国际组织'}
const cities:Record<string,string>={hangzhou:'杭州',beijing:'北京',shanghai:'上海',shenzhen:'深圳',guangzhou:'广州',chengdu:'成都',nanjing:'南京',suzhou:'苏州',wuhan:'武汉',xian:'西安'}
const education:Record<string,string[]>={
 '初中及以下':['初中及以下'],'高中 / 中专 / 技校':['高中、中专或技校'],
 '专科':['大学专科','大学专科（高职、大专、高技）'],'本科':['大学本科'],
 '硕士':['硕士研究生','研究生（含博士、硕士）'],'博士':['博士研究生及以上','研究生（含博士、硕士）'],
}
// Do not interpolate between source buckets or silently round experience.
function matchesTenure(label:string,years:number|null|undefined){
 if(years==null||!Number.isFinite(years)||years<0)return false
 const ranges:Record<string,[number,number]>={
 '1（含）年以下':[0,1],'2～3年':[2,3],'4～5年':[4,5],'6～10年':[6,10],'11年以上':[11,Infinity],
 '3（含）年以下':[0,3],'0~3年':[0,3],'4~5年':[4,5],'6~10年':[6,10],'11~20年':[11,20],
 }
 if(label==='20年以上')return years>20 // source preceding bucket includes 20
 const r=ranges[label];return !!r&&years>=r[0]&&years<=r[1]
}
export interface BackgroundReference { dataset:RefDataset;record:RefRecord }
export function backgroundReferences(p:JobInput,datasets:RefDataset[]=REFERENCE_DATASETS):BackgroundReference[]{
 const city=p.city==='other'?p.otherCity.trim().replace(/市$/,''):cities[p.city]
 if(!city)return []
 return datasets.flatMap(dataset=>dataset.source.caliber!=='official-payroll'?[]:dataset.records.filter(record=>{
  if(record.caliber!=='official-payroll'||!record.quantiles)return false
  let geography=false,condition=false
  for(const dim of record.dims){
   switch(dim.type){
    case 'city':if(dim.value!==city)return false;geography=true;break
    case 'province':if(dim.value!=='川渝地区'||!['成都','重庆'].includes(city))return false;geography=true;break
    case 'industry':if(dim.value!==industries[p.industry])return false;condition=true;break
    case 'occupation':if(dim.value!==p.jobTitle.trim())return false;condition=true;break
    case 'education':if(!education[p.education??'']?.includes(dim.value))return false;condition=true;break
    case 'tenure':if(!matchesTenure(dim.value,p.totalExperienceYears))return false;condition=true;break
    default:return false // no evidence for management / skill / position levels yet
   }
  }
  return geography&&condition
 }).map(record=>({dataset,record})))
}
export function validateBackground(p:JobInput){
 for(const [label,value] of [['总工龄',p.totalExperienceYears],['相关职业经验',p.experienceYears]] as const){
  if(value!=null&&(!Number.isFinite(value)||value<0||value>70))throw new RangeError(`${label}须为0至70年，不清楚可留空`)
 }
 if(p.totalExperienceYears!=null&&p.experienceYears!=null&&p.experienceYears>p.totalExperienceYears)throw new RangeError('相关职业经验不能超过实际总工龄，请核对')
 if(p.graduationYear!=null&&(!Number.isInteger(p.graduationYear)||p.graduationYear<1950||p.graduationYear>2100))throw new RangeError('请填写有效的四位毕业年份，或留空')
}
