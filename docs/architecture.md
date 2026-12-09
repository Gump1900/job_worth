# 系统架构与模块边界

本文件约定代码分层、职责边界与数据加载策略，目标是**“改哪块只动哪块”**，防止逻辑再次淤积到单一入口文件。

---

## 1. 总体分层

纯前端 TypeScript + Vite 应用，无后端、无外发请求（全部测算与数据检索在浏览器本地完成）：

```text
Browser UI (src/)
 ├── main.ts                       启动入口、步骤路由与全局事件分发
 ├── state.ts                      本地状态管理（localStorage 读写、消毒、虚构示例）
 ├── components/
 │    ├── quick-form.ts            Step 1：1 分钟核心快填 + 5 道状态题 + 诉求/底线 + 双入口分流
 │    ├── detail-form.ts           Step 2：可选精细化账本（10 城社保、个税、打卡/休假、权重微调）
 │    ├── report-view.ts           Step 3：总分与 5 档标签、归因/反转提示、隐含交换账、客观账本、导出
 │    ├── salary-panel.ts          官方薪资与 9 地区条件切片对标面板
 │    ├── contribution-form.ts     10 城分险种基数/比例覆盖表单
 │    └── compare-panel.ts         报告底部可选折叠的 A/B 工作对照面板
 └── styles/app.css                统一视觉与打印样式

Pure Domain Engine (core/src/)
 ├── v2/
 │    ├── model.ts                 核心数据结构、计薪/工时/财务账本、5 道状态题、诉求预设与风险定义
 │    ├── scoring.ts               0–100 混合评分引擎、5 档去留标签判定、归因与隐含交换账
 │    ├── market-match.ts          统一市场参照检索（桥接 4 主薪资表 + 9 地区官方条件表 → MarketRange）
 │    ├── salary-reference.ts      4 主官方薪资表（全国/深圳/广州/江苏）与高频岗位别名
 │    ├── background-reference.ts  多地区官方条件表精确检索（城市/区域 × 学历/工龄/行业/职业）
 │    ├── occupations.ts           行业推荐 + 通用 + 官方职业词典汇总
 │    ├── taxonomy.ts              国标 20 行业门类、单位性质、用工关系与推荐岗位
 │    ├── income-review.ts         实扣个税与个人缴费后的可用现金核对
 │    ├── analysis.ts              等效年薪、自定义 P50/P90 拟合参考与未来收入现值
 │    └── compare.ts               A/B 相对对照模型（区间算术、底线三态、敏感性检验）
 ├── contributions/                缴费规则执行引擎（共享层）
 ├── policies/                     10 城社保公积金政策快照与来源
 ├── data/                         内置官方 JSON 数据资产（salary/ + reference/）
 └── legacy/                       历史归档（只读，不参与生产渲染）
```

---

## 2. “改哪块只动哪块”速查

| 变更诉求 | 只改哪里 | 对应测试 |
|---|---|---|
| 调整状态题选项、诉求权重、底线标签 | `core/src/v2/model.ts`、`core/src/v2/scoring.ts` | `core/tests/scoring-v23.test.ts`、`core/tests/v2-model.test.ts` |
| 更新城市社保公积金基数或费率 | `core/src/policies/`、`core/src/contributions/policy.ts` | `core/tests/policy-contributions.test.ts`、`core/tests/public-data.test.ts` |
| 更新或新增官方薪资/条件表 | `docs/data-sources/` + `scripts/import-*.py` → `core/src/data/` | `core/tests/reference.test.ts` + 对应城市测试 |
| 调整快填表单、精细化步骤或报告布局 | `src/components/{quick-form,detail-form,report-view}.ts` | `core/tests/ui-flow.test.ts` |
| 调整 A/B 相对对照逻辑 | `core/src/v2/compare.ts`、`src/components/compare-panel.ts` | `core/tests/compare.test.ts`、`core/tests/compare-panel.test.ts` |

---

## 3. 工程纪律

- **依赖方向**：`src/` → `core/src/v2/` & `core/src/contributions/` & `core/src/policies/`；禁止 `core/src/legacy/` 反向依赖现行代码；禁止生产报告读取 `core/src/legacy/` 的校准先验。
- **构建分包**：通过 `vite.config.ts` 的 `manualChunks` 将大型官方薪资与条件参照 JSON 独立分块，避免业务代码与数据打进单一超大 bundle。
- **提交门禁**：任何改动提交前必须保证 `npm test` 与 `npm run build`（`tsc --noEmit && vite build`）全绿。
