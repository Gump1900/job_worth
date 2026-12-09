# legacy — v1 公式归档(只读)

本目录是 v1(公式 v1.2 分位引擎,2026-10 M1 交付)的只读归档,含九个公式模块、
benchmarks 校准先验桶、personas fixtures 与对应测试(core/tests/legacy/)。

- **不再驱动任何生产路径**:v2 网页只用 `../index.ts` 导出的 v2 API 与 `personas`
  (作为缴费表单字段基座,v2→legacy 单向依赖)
- v1 的校准先验/占位桶**不得**进入生产报告(v2 redesign §5,红线见 docs/decisions.md)
- 测试持续运行,守护归档不损坏
- **复活任何模块前先开 issue**(label: discussion),说明理由与替代方案
- 来历:M1 计划的 11 个 TDD 任务,验收记录见归档分支 worktree-m1-core(远端留档)
