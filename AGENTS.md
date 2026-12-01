# pi-lead 开发说明

## 项目是什么
pi 的扩展包。`/lead` 开启 lead 模式：主会话只保留 `subagent` 工具，
具体工作交给 scout（只读）和 worker（全权限）子进程。
基于 pi 的 examples/extensions/subagent 改写。

## 目录
- `index.ts`：包入口，注册 subagent 工具和 lead 模式
- `src/index.ts`：`subagent` 工具，包括子进程调度和结果渲染（派生自上游）
- `src/agents.ts`：agent 发现（派生自上游）
- `src/lead.ts`：lead 模式，包括 `/lead`、`--lead`、工具切换、状态保存、提示词
- `src/config.ts`：包内 agent 目录，以及 `~/.pi/agent/lead.json` 里的单机配置
- `agents/`：scout 和 worker 的提示词，随包发布（派生自上游）
- `plan-format.md`：在 lead 模式下注入的计划格式（取自上游 `agents/planner.md`）
- `scripts/upstream-check.mjs`：发现上游变化，不发布
- `LICENSE`：MIT，含上游和本项目两行版权

## 约束
- 发布内容由 `package.json` 的 `files` 白名单控制。新增运行时文件要加进去；
  `AGENTS.md` 等开发文件不要加
- pi 相关依赖（pi-coding-agent / pi-ai / pi-tui / pi-agent-core / typebox）
  只放 peerDependencies，版本写 `"*"`，不要打包进来
- 没有构建步骤，pi 直接加载 .ts 源码
- 改动用户可见行为时，同步更新 README 和 CHANGELOG，并更新 version
  （pi 根据 version 判断是否显示 changelog）
- 代码风格：tab 缩进
- README、AGENTS.md 用中文写

## 上游代码
上游是 pi 自带的 `examples/extensions/subagent`。基准版本只记在 `package.json` 的 `upstream.pi`。

### 标注规则
只标自己写的代码，未标注的代码视为与上游一致。
- 成块的自有代码放进自己的文件（`src/lead.ts`、`src/config.ts`），上游文件里只留调用
- 上游文件里的自有代码：
  - 单行：行尾加 `// pi-lead`，需要时加说明，如 `// pi-lead: 说明`
  - 多行：用 `// pi-lead: begin 说明` 和 `// pi-lead: end` 包起来
- 删除上游代码：不真删，在 begin/end 块里注释掉
- 替换上游代码：在 begin/end 块里先注释掉上游原行，再写新代码
- 不改动上游代码，包括格式、命名和注释
- 派生文件第一行写来源
- 验收：去掉标注的代码、恢复注释掉的上游行之后，派生文件应和上游基准版本完全一致
- 非代码文件（`agents/*.md`、`plan-format.md`）只保留最终内容，不标注

### 注释语言
自己写的注释用中文；上游代码的注释保持英文，不翻译。

### 同步上游
- `npm run upstream:check`：手动运行，在开发 pi-lead 时检查
- 它比较基准版本和本机 pi 版本，有变化时输出整个上游示例目录的 diff，只负责发现
- 发现变化后手动合并。合并完成后更新 `upstream.pi`，和合并的改动放在同一个提交里
- 上游目录没有变化时，也要更新 `upstream.pi`

## 本地调试
- `pi install ./pi-lead` 或 `pi -e ./pi-lead` 加载本地版本
- 改代码后在 pi 里执行 `/reload`
- 改 `lead.json` 不需要 reload（每次调用都会重新读取）
- `npm pack --dry-run` 检查发布内容
- 目前没有测试和类型检查

## 参考
- pi 文档：pi 安装目录下的 docs/（extensions.md、packages.md）
