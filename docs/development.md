<!--
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-10-12
 * @FilePath: \Robot_Admin\docs\development.md
 * @Description: README 配套的开发命令、生态包联调与常见排查
 * Copyright (c) 2026 by CHENY, All Rights Reserved.
-->

# 开发环境

项目要求 Node.js ≥22.18.0、Bun ≥1.4.2，CI 使用 Bun 1.4.5。在项目根目录运行 `bun run` 可列出 [package.json](../package.json) 中的命令，运行 `bun run help` 可查看[中文用途和使用提示](./commands.md)。

## 开发与构建

| 命令                                    | 用途                                       |
| --------------------------------------- | ------------------------------------------ |
| `bun run dev`                           | 本地开发，启动横幅显示版本、Git 与访问地址 |
| `bun run dev --host`                    | 开放局域网访问                             |
| `VITE_CONSOLE_BANNER=false bun run dev` | 关闭启动横幅                               |
| `VITE_DEVTOOLS=true bun run dev`        | 启用 Vue DevTools                          |
| `bun run build`                         | 当前生产环境的公开演示构建                 |
| `bun run preview`                       | 预览已有的演示产物                         |

自定义监听地址使用 `bun run dev --host <本机实际IP> --port 1988`；IP 必须已配置在本机网卡上。HMR 跟随访问地址。localhost 与 IP 属于不同浏览器源，登录态与本地偏好独立保存。

首次预览使用 `bun run build && bun run preview`。

| 命令                        | 用途                           |
| --------------------------- | ------------------------------ |
| `bun run build:application` | 预发业务构建，支持 `--profile` |
| `bun run build:test`        | 测试环境的 Mock 构建           |
| `bun run build:runtime`     | 运行时回归的独立产物           |
| `bun run analyze`           | 构建并查看包体分布             |

## 生态包源码联调

普通 `dev`、构建与类型检查使用已安装的线上包。只有修改生态包本身时才启用源码联调：

| 命令                                    | 范围                                       |
| --------------------------------------- | ------------------------------------------ |
| `bun run dev:components`                | 本地 `naive-ui-components`                 |
| `USE_LOCAL_MACH_TABLE=true bun run dev` | 仅本地 `MachTable`，其他包仍用正式安装版本 |
| `bun run dev:table`                     | 本地组件库、MachTable 与 request-core      |
| `bun run dev:local`                     | 本地全部生态包、组件库与 MachTable         |

Vite 和 `bun run typecheck:local` 共用联调仓库目录。默认使用同级的 `../naive-ui-components` 和 `../MachTable`。可在项目根目录的 `.env.local` 通过 `NAIVE_UI_COMPONENTS_LOCAL_ROOT` 或 `MACH_TABLE_LOCAL_ROOT` 指向其他工作树。相对路径以 RobotAdmin 根目录为基准。 [Vite 别名](../src/config/vite/localPackagesAlias.ts) · [类型配置](../tsconfig/tsconfig.local.json)

联调通过 Vite alias 读取源码并使用隔离缓存。`bun run typecheck:local` 优先读取选定仓库构建的公开声明，缺少对应声明时回退到已安装的包。公开 API 变化后，在对应仓库重新构建声明。正式构建使用已安装的包。

## 验证与提交

```bash
bun run lint
bun run typecheck
bun run test
bun run verify
# 首次运行浏览器测试时安装 Chromium。
bunx playwright install chromium
bun run test:e2e
```

`lint` 依次运行 Oxlint 和 ESLint，任一警告都会让检查失败。需要自动修复时使用 `bun run lint:fix`，格式化使用 `bun run format`。浏览器测试单独运行。

`verify` 依次执行静态规则、类型、测试和双构建，最后读取两套当次产物的体积。工具调用及检查顺序直接写在 `package.json`，构建预算、联调声明等需要处理数据的逻辑放在 `scripts/`。

`bun run typecheck` 先生成自动导入声明，再检查根 [tsconfig.json](../tsconfig.json) 引用的应用、Node 工具和专项测试项目。使用 `bun run typecheck:watch` 监听应用类型，联调本地声明时使用 `bun run typecheck:local`。

根配置继承应用配置，供 Bun 解析测试中的 `@/` 和 `_views/`。项目引用负责给编辑器分配文件及指明完整类型检查的范围。

| 单独执行的检查 | 命令                                    |
| -------------- | --------------------------------------- |
| 样式边界       | `bun run check:styles`                  |
| 组件挂载       | `bun run test:components`               |
| 两套产物体积   | `bun run check:bundle demo application` |
| 表格回归       | `bun run test:e2e:tables`               |
| 运行时回归     | `bun run test:e2e:runtime`              |
| 性能回归       | `bun run test:performance`              |

Playwright 配置集中在 [`e2e/config/`](../e2e/config/)。`bun run test:e2e` 通过根目录默认入口加载配置，专项命令直接引用对应配置。联调组件库源码时，运行 `bunx --no-install playwright test --config e2e/config/playwright.local-components.config.ts`。

性能脚本在独立产物中扩大排产和检测矩阵样本，并用固定 Chromium 视口验证虚拟化行数与页面卸载。耗时和资源数据写入 `node_modules/.cache/production-performance.json`，CI 保留报告，便于在相同环境下对比。

提交使用 `bun run commit` 或符合 `<type>(<scope>): 中文描述` 的 Git 提交。应用版本与正式日志由 Release Please 管理。日志预览使用 `bunx --no-install conventional-changelog -p angular`。

## 发布预检与分支同步

在明确授权的个人分支上运行 `bun run verify`。提交后执行 `bun run deploy <个人分支>`，检查工作区、其他 worktree、个人分支上游，以及 `origin` 上个人分支、`dev` 和 `main` 的最新提交。`deploy` 执行的只读预检也可通过 `bun run release:preflight <个人分支>` 调用。

确认本次同步范围后，按个人分支 → `dev` → `main` 手动同步。

1. 检查仓库根、`git status --short --branch`、`git branch --show-current`、`git worktree list --porcelain` 与本次相关引用。推送已验证的个人分支，核对远端 SHA，再运行预检确认个人分支已同步。
2. 合入 `dev` 前执行 `git fetch origin --prune`。以最新 `origin/dev` 为基线，用 `git merge --no-ff` 合并已推送的个人分支，标题为 `Merge branch '<个人分支>' into 'dev'`。遇到冲突逐项核对。推送前再次拉取并确认目标分支未前进，用 `git log -1 --format=%P` 确认两个父提交依次为本次最新目标和已推送的源分支头。
3. 合入 `main` 前重新拉取，以最新 `origin/main` 为基线，用同样的方式合并已推送的 `dev`，标题为 `Merge branch 'dev' into 'main'`。只有远端基线已核实且两个父提交核对通过才推送目标分支。
4. 推送完成后核对远端 SHA，用 `git merge-base --is-ancestor` 确认个人分支进入 `dev`，`dev` 进入 `main`，最后返回个人分支并检查工作区。

## 常见排查

| 问题                   | 处理方式                                                                                                                     |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| 端口 1988 已占用       | 先确认是否已有同项目服务；需要第二实例时使用 `bun run dev --port 1989`，或在未跟踪的 `envs/.env.local` 设置 `VITE_PORT=1989` |
| 依赖与锁文件不一致     | 保留仓库锁文件，执行 `bun install --frozen-lockfile`；不要通过删锁文件改变依赖树                                             |
| 本地包模式报路径不存在 | 核对联调路径，或返回普通 `bun run dev` 使用线上包                                                                            |
| 开发代理未转发         | `API_PROXY_TARGET` 默认无值；远端联调时显式配置真实后端，见 [环境说明](../envs/README.md)                                    |
| 类型或构建失败         | 先运行 `bun run typecheck` 定位公开类型，再运行 `bun run verify`                                                             |

浏览器目标是 Chrome、Firefox、Safari、Edge 的最近两个版本；具体场景仍需在目标设备验收。部署与后端接入见 [生产接入基线](./production-readiness.md)。
