---
name: 薪资/政策数据更新
about: 按 SOP 更新公开薪资数据或城市缴费规则
labels: data
---

## 数据来源

<!-- 官方名称、URL、发布日期、工资实际年份(区别于报告年份) -->

## SOP 核对清单

- [ ] 原始 PDF/页面已存档至 docs/data-sources/
- [ ] sha256 已记录
- [ ] scripts/import-salary-tables.py 可复现(或说明差异原因)
- [ ] 样本量/口径/局限已随数据登记
- [ ] npm test && npm run build 双绿

## 影响范围

<!-- 哪些数据集/城市;是否需要更新 UI 标注 -->
