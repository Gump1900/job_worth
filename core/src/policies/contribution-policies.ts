import { EXPANDED_POLICIES } from './expanded-policies'
/** 城镇在职职工缴费快照。与薪酬分位样本独立维护；数据复核于 2026-10-29。 */
export const POLICY_VERSION = '2026-10-29-r2'
export const POLICY_REVIEWED = '2026-10-29'
export interface PolicySource { title: string; url: string; note?: string }
export interface ContributionRule {
 id: string; label: string; min: number; max: number | null
 employeeRate: number; employerRate: number; employeeFixed?: number; employerFixed?: number; rounding?: 'yuan'
 effective: string; until: string; note?: string
}
export interface CityContributionPolicy {
 name: string; housing: ContributionRule; social: ContributionRule[]
 sources: PolicySource[]; note: string
 regions?: { id: string; label: string; housingMin: number }[]
}
const rule = (id:string,label:string,min:number,max:number|null,employeeRate:number,employerRate:number,effective='2026-01-01',note=''):ContributionRule =>
 ({id,label,min,max,employeeRate,employerRate,effective,until:'2026-12-31',note})
const housing = (min:number,max:number,rate=12,effective='2026-07-01'):ContributionRule =>
 ({...rule('housing','住房公积金',min,max,rate,rate,effective),until:'2027-06-30'})
const src = (title:string,url:string,note?:string):PolicySource => ({title,url,note})
const gdPension=src('广东省 2026 年养老保险基数公告','https://hrss.gd.gov.cn/zwgk/gsgg/content/post_4957552.html')
const hzBase=src('浙江省 2026 年社会保险基数公告','https://rlsbt.zj.gov.cn/col/col1229506773/art/2026/art_2b4555c11a034b9e874038cbff2f84fb.html','原站读取受限，数值通过通知转载交叉核对')
const hzReprint=src('浙江基数通知政策解读转载','https://hrlib.ciic-cloud.cn/news/info?id=01m4f3zq07fxcw61gnzv9j4pxy')
export const CONTRIBUTION_POLICIES:Record<string,CityContributionPolicy>={
 ...EXPANDED_POLICIES,
 hangzhou:{name:'杭州',housing:housing(2660,42151),
  social:[rule('pension','养老保险',5122,25611,8,16),rule('medical','医疗（含生育）',5122,25611,2,9.5,'2026-01-01','单位医保费率依据杭医保〔2022〕41号；按实际工资单可修改'),rule('unemployment','失业保险',5122,25611,.5,.5),rule('injury','工伤保险',5122,25611,0,.2,'2026-01-01','一类基准试算，实际按行业浮动')],
  regions:[{id:'main',label:'杭州市区',housingMin:2660},{id:'county',label:'桐庐 / 淳安 / 建德',housingMin:2430}],
  note:'公积金比例范围 5%–12%；默认 12% 是试算选项，按单位实际比例修改。',
  sources:[hzBase,hzReprint,src('杭州发布：2026 公积金年度调整通知（杭州网转载）','https://hznews.hangzhou.com.cn/jingji/content/2026-07/25/content_9263759.htm'),src('杭州职工医保费率通知','https://zfgb.hangzhou.gov.cn/11/105220253/t116220253054/518112.shtml'),src('杭州养老费率参考','https://hz.bendibao.com/live/2026109/173302.shtm')]},
 beijing:{name:'北京',housing:housing(2540,36348),
  social:[rule('pension','养老保险',7270,36348,8,16,'2026-07-01'),{...rule('medical','医疗（含生育）',7270,36348,2,9.8,'2026-07-01','个人另含大额医疗互助 3 元/月'),employeeFixed:3},rule('unemployment','失业保险',7270,36348,.5,.5,'2026-07-01'),rule('injury','工伤保险',7270,36348,0,.2,'2026-07-01','一类基准试算，实际按行业浮动')],
  note:'公积金比例范围 5%–12%；领取基本生活费职工的特殊下限不适用本页默认方案。',
  sources:[src('北京职工医保费率及固定附加费','https://zyk.bjhd.gov.cn/zwdt/tdzt/2018/csrlsb/cjwtcs/shbxdj/202510/t20251022_4790568.shtml'),src('北京 2026 年社保缴费基数','https://www.beijing.gov.cn/zhengce/zcjd/202608/t20260821_4831683.html'),src('北京 2026 年公积金缴存标准','https://www.beijing.gov.cn/fwcj/jiage/zxfb/69c68d72e6316310852dceac.html'),src('北京职工养老、失业及工伤费率','https://www.bjfsh.gov.cn/zsk/zcwd/202608/t20260818_40116625.shtml')]},
 shanghai:{name:'上海',housing:housing(2740,37731,7),
  social:[rule('pension','养老保险',7546,37731,8,16,'2026-07-01'),{...rule('medical','医疗（含生育）',7546,37731,2,9,'2026-07-01'),until:'2027-02-28'},rule('unemployment','失业保险',7546,37731,.5,.5,'2026-07-01'),rule('injury','工伤保险',7546,37731,0,.2,'2026-07-01','一类基准试算，实际按行业浮动')],
  note:'基础公积金比例 5%–7%，默认 7%；本页未单列自愿补充公积金（1%–5%）。',
  sources:[src('上海人社：单位养老、失业、工伤费率','https://rsj.sh.gov.cn/tdjjf_17554/20250120/t0035_1430072.html'),src('上海 2026 在职职工个人缴费比例','https://www.shanghai.gov.cn/nw17239/20260913/37398bbb63ad4fffa64e0b9deb0f6afc.html'),src('上海税务：2026 社保年度缴费基数','https://shanghai.chinatax.gov.cn/bsfw/nszx/hdfk/202609/t481435.html'),src('上海 2026 年公积金基数及比例公告','https://www.shanghai.gov.cn/gwk/affairs/content/0064%40f3d788ec72e9404ebcbf3d27fda98435'),src('上海 2026 年医保降费政策解读','https://ybj.sh.gov.cn/zcjd/20260313/e65ab362a9b3447e95bed82a4ae32e3e.html')]},
 shenzhen:{name:'深圳',housing:housing(2520,48471),
  social:[rule('pension','养老保险',5521,27603,8,16,'2026-07-01','非深户默认 16%；深户单位另加地方补充养老 1%'),rule('medical','职工医保一档',6727,33633,2,6),rule('maternity','生育保险',6727,33633,0,.5),{...rule('unemployment','失业保险',2700,48471,.2,.8,'2026-09-01'),until:'2027-06-30'},rule('injury','工伤保险',0,null,0,.2,'2026-01-01','工资总额口径，无统一封顶；一类基准试算')],
  regions:[{id:'main',label:'存量职工（年度调整口径）',housingMin:2520},{id:'new',label:'2026年9月起新入职 / 新调入',housingMin:2700}],
  note:'公积金比例 5%–12%；上限为 2025 年在岗月均工资 16157 元×3。医保档位与户籍影响费率。',
  sources:[gdPension,src('深圳医保局：2026 医保基数答复','https://www.sz.gov.cn/hdjlpt/detail?pid=3336522&via=pc'),src('深圳 2026 年公积金年度调整规则','https://zjj.sz.gov.cn/zcjzts/'),src('深圳统计局：2025 年平均工资','https://tjj.sz.gov.cn/zwgk/zfxxgkml/tjsj/tjgb/content/post_12907747.html','上限按公告在岗月均工资推算；原站读取受限'),src('深圳新入职职工公积金下限调整','https://zjj.sz.gov.cn/csml/zfgjjtlzx/zmhd/cjwtjd_236/jcyw/content/post_12977412.html'),src('深圳各险种缴费标准及官方原文索引','https://m.bendibao.com/mip/bsy3352.html','部分费率及失业上限通过此转载核对')]},
 guangzhou:{name:'广州',housing:housing(2680,41697,12,'2026-09-01'),
  social:[rule('pension','养老保险',5521,27603,8,16,'2026-07-01'),rule('medical','医疗（含生育）',6234,31170,2,6.85,'2026-01-01','单位为基本医保 6% + 生育 0.85%'),{...rule('unemployment','失业保险',2680,42933,.2,.8,'2026-09-01'),until:'2027-06-30'},rule('injury','工伤保险',2680,null,0,.2,'2026-09-01','按工资总额，无统一上限；一类基准试算')],
  note:'公积金比例 5%–12%；下限于 2026-09-01 调至 2680 元。',
  sources:[gdPension,src('广州 2026 年公积金年度调整公告','https://gjj.gz.gov.cn/gg/tzgg/content/post_10879601.html','原站读取受限，通过中智通知转载核对'),src('广州公积金下限调整公告','https://gjj.gz.gov.cn/gkmlpt/content/10/10983/post_10983424.html#1063'),src('广州公积金年度公告转载','https://hrlib.ciic-cloud.cn/news/info?id=01m0yscpk4e65y2n50nwchhd34'),src('广州公积金下限公告转载','https://hrlib.ciic-cloud.cn/news/info?id=01m1jwmwrkfv9rde9yh08a3p7c'),src('广州职工医保、生育筹资标准','https://www.gz.gov.cn/gfxwj/sbmgfxwj/gzsylbzj/content/post_8689834.html'),src('广州各险种 2026 基数参考','https://gz.bendibao.com/life/202519/355895.shtml','医保、失业基数通过转载核对，原文核验待补')]},
 chengdu:{name:'成都',housing:{...housing(2330,32969,12,'2026-01-01'),until:'2026-12-31'},
  social:[rule('pension','养老保险',4699,23493,8,16),rule('medical','医疗（含大病互助）',4699,23493,2,7.5,'2026-10-01','单位基本医保 6.75% + 大病互助 0.75%'),rule('maternity','生育保险',4699,23493,0,.8,'2026-10-01'),rule('unemployment','失业保险',4699,23493,.4,.6,'2026-01-01','沿用历史拆分试算，2026 税务缴费表参考，按工资单核对'),rule('injury','工伤保险',4699,23493,0,.24,'2026-07-01','一类基准试算，实际按行业浮动')],
  regions:[{id:'main',label:'城市新区 / 中心城区',housingMin:2330},{id:'county',label:'县市新城',housingMin:2200}],
  note:'公积金比例 5%–12%；职工医保从 2026年10月属期采用新基数，当前不回算历史补缴。',
  sources:[src('人社部中国就业网：四川 2026 社保基数','https://chinajob.mohrss.gov.cn/c/2026-09-11/602828.shtml'),src('成都发布：2026 职工医保基数通知','https://m.thepaper.cn/newsDetail_forward_34113772'),src('四川省级公积金中心：成都 2026 公积金基数通知','https://www.scsjgjj.cn/zcfg/dfzc/1133.htm'),src('成都分险种费率及官方原文索引','https://xiaoweisuan.cn/policy/chengdu/shebao/jiaofei-jishu-feilv-2026/','部分费率通过参考资料核对；失业拆分沿用历史值')]}
}

export function getContributionPolicy(city:string):CityContributionPolicy {
 const p=CONTRIBUTION_POLICIES[city]
 if(!p) throw new RangeError(`无城市缴费规则：${city}`)
 return p
}
