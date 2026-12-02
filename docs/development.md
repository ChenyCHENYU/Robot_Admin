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

`dev:table` 从同一 MachTable 仓库加载表格、顺序调整、导入、业务格式化入口与样式。体验正式版时，先用 `bun install --frozen-lockfile` 安装锁定依赖，再运行 `bun run dev`。依赖更新后重启开发服务以刷新 Vite 的依赖预构建。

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

在明确授权的个人分支上运行 `bun run verify`，完成提交后即可使用以下命令。

```bash
bun run deploy                    # 识别当前个人分支，确认后同步
bun run deploy <个人分支>          # 只读预检
bun run deploy <个人分支> --sync   # 同步到 origin/dev 和 origin/main
```

直接运行 `bun run deploy` 时，终端会展示当前分支和同步路径，回车默认取消。`dev`、`main`、`sit` 和游离 HEAD 无法作为发布源。CI 和其他非交互环境需要显式指定个人分支，执行同步时加 `--sync`。

同步要求个人工作区干净，并检查本地 `dev`、`main` 的使用状态。个人分支已推送时直接进入合并阶段。脚本在临时工作区以最新远端提交为基线依次执行两次 `git merge --no-ff`。推送前重新拉取并核对两个父提交，完成后核实远端 SHA 和祖先关系，再快进本地共享分支。

网络失败、远端变化或合并冲突会停止后续步骤。确认原因后可重跑同一条命令，已进入目标的提交会跳过该次合并。成功后，交互终端会分别确认是否删除本地和远端功能分支。默认保留功能分支；确认删除本地分支时会切到 `dev`。远端清理会校验个人分支的最后一个提交。

### 发布后的版本回同步

Release Please 的版本 PR 合入 `main` 后，在干净的工作区运行 `bun run sync-deploy-branch`。命令核对 `package.json` 的版本号、Release Please 清单和 `CHANGELOG.md`，再将这批发布记录合入并推送 `dev`。发现业务文件、依赖或脚本改动，或者合并冲突时，会在推送前停止。使用 `bun run sync-deploy-branch --check` 可拉取远端引用并预览，已有版本可重复运行。

## 常见排查

| 问题                   | 处理方式                                                                                                                     |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| 端口 1988 已占用       | 先确认是否已有同项目服务；需要第二实例时使用 `bun run dev --port 1989`，或在未跟踪的 `envs/.env.local` 设置 `VITE_PORT=1989` |
| 依赖与锁文件不一致     | 保留仓库锁文件，执行 `bun install --frozen-lockfile`；不要通过删锁文件改变依赖树                                             |
| 本地包模式报路径不存在 | 核对联调路径，或返回普通 `bun run dev` 使用线上包                                                                            |
| 开发代理未转发         | `API_PROXY_TARGET` 默认无值；远端联调时显式配置真实后端，见 [环境说明](../envs/README.md)                                    |
| 类型或构建失败         | 先运行 `bun run typecheck` 定位公开类型，再运行 `bun run verify`                                                             |

浏览器目标是 Chrome、Firefox、Safari、Edge 的最近两个版本；具体场景仍需在目标设备验收。部署与后端接入见 [生产接入基线](./production-readiness.md)。
