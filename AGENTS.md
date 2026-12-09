# job_worth（职得）协作规则

本地运行的工作回报与去留评估工具（Vite + TypeScript，无后端，不上传任何用户输入）。
核心规范见 [docs/product.md](docs/product.md)、[docs/scoring-and-rules.md](docs/scoring-and-rules.md) 与 [docs/architecture.md](docs/architecture.md)。

## 仓库分层

- **代码与测试**：`src/`、`core/`、`scripts/`、`index.html`、`README.md`。
- **活文档**：`docs/` 只保留按主题维护的无日期文档（`product.md`、`scoring-and-rules.md`、`architecture.md`、`decisions.md`、`roadmap.md`、`data-sources/`），禁止在 `docs/` 堆叠带日期或历史版本号的过程稿。
- **产物忽略**：`dist/`、`node_modules/` 等构建产物全部 gitignore，不入库。
- `core/src/legacy/` 为历史只读归档，不驱动现行页面；`core/src/contributions/` 为缴费计算共享层。

## 产品红线（完整版见 `docs/decisions.md`）

- 学历、年龄、单位性质**不给收入或总分乘系数**；学历与总工龄只用于查找内置官方同背景参考切片。
- 底线风险独立展示、一票否决，不暗中扣分，不被高薪抵消。
- 缺数据显式保留：跳过题不补 50/0，官方五分位只给区间不拟合精确名次。
- 任何进入生产报告的基准数字必须带官方来源链接与实际工资年份。
- 时薪与等效年薪仅作展示，不参与收入维度评分（防长工时双重扣分）。
- 感受题问具体可观察状态；禁用“你觉得值不值”类循环论证题。

## 薪资数据更新 SOP（`docs/data-sources/README.md`）

先存档政务公开原始 PDF/页面至 `docs/data-sources/archives/` → 记录 `sha256.json` → 运行 `scripts/import-*.py` 复现 → 核对 JSON 与维度名质量 → `npm test && npm run build` 双绿。报告名称年份 ≠ 工资实际年份，必须分开标注；不按估计增长率刷新旧数据。

## 数据采集与版权红线

- **单次单页**：只做人工触发的单 URL 抓取；禁止并发、循环翻页、爬虫框架。
- **频率上限**：同一域名一个会话 ≤3 次；遇 429/403/超时立即停止并记录，不重试轰炸。**绝不允许影响来源网站正常运行。**
- **不绕防护 / 只读不写**：不绕 robots/ToS/登录墙/反爬；对第三方站点只读。
- **版权与隐私边界**：公开仓库只收录原创代码与政务公开官方统计资料（注明来源）；禁止将个人真实薪资隐私或未经授权的第三方文章/汇编数据提交入库。

## 验证与常用命令

```sh
npm install        # 安装依赖
npm run dev        # 本地开发（http://127.0.0.1:5173/）
npm test           # Vitest 全量测试
npm run build      # tsc --noEmit + vite build
```

任何改动提交前必须保证 `npm test` 与 `npm run build` 双绿。
