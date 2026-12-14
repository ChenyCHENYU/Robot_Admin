<!-- @Author: ChenYu ycyplus@gmail.com | @Date: 2026-12-02 | @FilePath: \Robot_Admin\docs\commands.md | @Description: RobotAdmin 中文命令速查 -->

# RobotAdmin 中文命令速查

在项目根目录运行命令。`bun run` 会列出项目脚本，`bun run --help` 会显示 Bun 自带的参数说明。项目配置和接入说明见[开发与接入](./README.md)。

## 开发与源码联调

- `bun run help`　查看这份中文命令速查。
- `bun run dev`　按 Vite 默认的开发模式启动服务，使用已安装的依赖，默认端口 1988。
- `bun run dev:components`　启动开发服务，使用本地组件库源码。
- `bun run dev:local`　启动开发服务，使用本地生态包、组件库及 MachTable 源码。
- `bun run dev:table`　启动开发服务，联调本地组件库、MachTable 与 request-core。

## 构建与预览

- `bun run build`　按 Vite 默认的生产模式构建公开演示版，产物写入 `dist/`。
- `bun run build:application`　使用预发配置构建业务版，产物写入 `dist/application/`。
- `bun run build:test`　使用测试环境和 Mock 数据构建，构建前清理指定的输出目录。
- `bun run build:runtime`　构建运行时浏览器测试使用的独立产物。
- `bun run analyze`　构建并生成包体分析报告 `dist/report.html`。
- `bun run preview`　预览已构建的演示版，首次使用先执行 `bun run build`。

## 代码检查

- `bun run typecheck`　生成自动导入声明，检查应用、Node 工具和专项测试类型。
- `bun run typecheck:watch`　监听应用文件变化，持续报告类型错误。
- `bun run typecheck:local`　用本地联调仓库的类型声明检查应用。
- `bun run lint`　运行 Oxlint 和 ESLint，发现警告或错误即失败。
- `bun run lint:fix`　运行 Oxlint 和 ESLint，写入可自动修复的变更。
- `bun run lint:oxlint`　仅运行 Oxlint，常用于提交前的快速检查。
- `bun run lint:staged`　对 Git 暂存文件执行配置的检查和格式化。
- `bun run format`　用 Prettier 格式化 `src/`。
- `bun run check:styles`　检查页面及全局样式产物是否越过隔离边界。
- `bun run check:bundle`　检查已构建产物的体积。默认检查演示版，可传入 `demo application` 同查两套。

## 测试与验收

- `bun run test`　用 Bun 运行单元测试和契约测试。
- `bun run test:components`　用 Vitest 运行组件挂载测试。
- `bun run test:e2e`　用 Playwright 对正式构建产物运行端到端回归。
- `bun run test:e2e:tables`　运行表格业务专项浏览器回归。
- `bun run test:e2e:runtime`　运行组件渲染、媒体和资源释放专项回归，先执行 `bun run build:runtime`。
- `bun run test:performance`　先构建大样本业务场景，再验证排产和检测矩阵的浏览器性能。
- `bun run verify`　依次运行静态检查、类型检查、单元及组件测试、双模式构建和产物体积检查。

## 维护与发布

- `bun run security:audit`　审计依赖公告并校验项目的补丁与例外规则。
- `bun run i18n:generate`　生成路由词条并联网更新翻译，需要配置有道 API 凭据。
- `bun run deploy`　交互识别当前个人分支，确认后依次同步 `dev`、`main`。显式指定分支可执行只读预检，再加 `--sync` 可直接同步。成功后交互确认是否清理功能分支，默认保留。`bun run deploy --help` 可查看用法。
- `bun run sync-deploy-branch`　Release Please 更新版本后，把 `origin/main` 的发布记录合回 `dev`。加 `--check` 可拉取并预览待同步内容。
- `bun run release:preflight`　执行只读预检，需要指定个人分支。
- `bun run prepare`　安装 Husky Git hooks，安装依赖时通常自动执行。
- `bun run commit`　交互式生成符合项目规范的 Git 提交。
- `bun run commitlint`　校验提交说明格式，通常由提交钩子调用。

## 联调与排查

- 普通开发、构建和类型检查使用已安装的发布包。仅联调本地 MachTable 时，使用 `USE_LOCAL_MACH_TABLE=true bun run dev`，其余依赖仍使用发布包。
- 本地组件库与 MachTable 默认位于同级目录。用根目录 `.env.local` 中的 `NAIVE_UI_COMPONENTS_LOCAL_ROOT`、`MACH_TABLE_LOCAL_ROOT` 指向其他工作树。Vite 与本地类型检查共用目录配置；公开 API 变更后，在对应仓库重新构建声明。 [本地解析配置](../src/config/vite/localPackagesAlias.ts)
- 组件联调会核对本地包名称。同级目录切到 Element Plus 分支时，运行时、组件自动导入和本地类型检查均回到项目安装的 Naive UI 组件包。
- `bun run dev --host --port 1988` 可开放本机网卡访问。通过本机 IP 和 localhost 打开时，浏览器会分别保存会话和偏好。端口占用时先确认服务的工作目录。`VITE_DEVTOOLS=true bun run dev` 启用 DevTools，`VITE_CONSOLE_BANNER=false bun run dev` 关闭启动横幅。
- 首次执行浏览器回归可用 `bunx playwright install chromium` 安装对应浏览器。联调组件源码时使用 `bunx --no-install playwright test --config e2e/config/playwright.local-components.config.ts`。

## 发布流程

1. 在明确授权的个人开发分支运行 `bun run verify`，完成提交并检查工作区。共享分支和游离 HEAD 无法作为发布源。
2. `bun run deploy <个人分支>` 只读核对工作树、上游和远端。`bun run deploy` 会交互确认当前个人分支；非交互同步使用 `bun run deploy <个人分支> --sync`。
3. 按个人分支 → `dev` → `main` 同步。脚本从最新远端目标创建合并，推送前核对父提交，推送后验证远端提交和祖先关系。网络失败、远端变化和合并冲突会停止后续步骤。功能分支默认保留。
4. Release Please 的版本 PR 进入 `main` 后，用 `bun run sync-deploy-branch --check` 预览，再用 `bun run sync-deploy-branch` 合回发布记录。脚本核对版本、清单和日志，发现超出发布范围的改动或冲突会停止。
