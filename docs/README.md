<!--
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-10-08
 * @FilePath: \Robot_Admin\docs\README.md
 * @Description: Robot Admin 开发、组件与生产接入
 * Copyright (c) 2026 by CHENY, All Rights Reserved.
-->

# Robot Admin 开发与接入

项目介绍见[根 README](../README.md)，运行命令见[中文速查](./commands.md)，编码约定见[AGENTS.md](../AGENTS.md)。业务接口优先查看 [API 源码](../src/api/) 和页面目录中的接口说明。

## 开发与验证

项目要求 Node.js ≥22.18.0 和 Bun ≥1.4.2。使用 `bun install --frozen-lockfile` 安装依赖，`bun run dev` 默认监听 1988。源码联调、缓存、端口和发版流程见[命令速查](./commands.md#联调与排查)。

`bun run verify` 组合静态检查、类型检查、单元与组件测试、双构建和体积预算。浏览器回归单独运行，配置位于 [e2e/config](../e2e/config/)。浏览器报告和构建指标以当次产物或 CI 结果为依据。

### 表格业务回归

`bun run test:e2e:tables` 覆盖复合表格的远端列、独立调宽、编辑弹窗、页签恢复及账号与公司偏好隔离。三浏览器配置见 [playwright.table.config.ts](../e2e/config/playwright.table.config.ts)。查看表格时同时核对当前选行、草稿和实际提交结果。

### 运行时回归

先运行 `bun run build:runtime`，再运行 `bun run test:e2e:runtime`。运行时用例验证挂载、媒体切源、资源释放和可见性边界。配置见 [playwright.runtime.config.ts](../e2e/config/playwright.runtime.config.ts)。涉及样式隔离时执行 `bun run check:styles`，并通过实际菜单和页签往返验证局部样式、焦点及草稿状态。

## 组件接入

使用组件的公开 Props、事件和类型。项目在 [组件插件](../src/plugins/naive-ui-plugin.ts) 统一提供密度和外观。示例配置位于 [演示目录](../src/views/demo/)。

### 导入与类型推断

- 模板里的 `C_*` 交给 Resolver 按需导入。多个组件的纯类型可从包根集中 `import type`。手动渲染的组件及其样式使用对应的公开子路径。
- 脚本中的操作组、表单配置、选择器数据源、搜索序列化和弹窗编辑会话可统一从 `@robot-admin/naive-ui-components/workflows` 导入。组合示例见 [操作组与表单](../src/views/demo/40-action-bar/useActionBarDemos.ts)。
- 从有类型的模型、行数据或保存回调推断配置。同一个业务模型在能提供上下文的位置声明一次。单独维护的字段配置用 `satisfies` 检查字段名和回调参数。
- MachTable 的列定义和表格配置由它自己的公开入口提供，控制器经 `/workflows` 使用。示例见 [订单列与表格配置](../src/views/demo/57-mach-table/columns.ts)。

### 表单配置

`C_Form` 接收模型、字段 `options` 和行为 `config`。通过 `defineFormOptions<T>`、`defineFormConfig<T>` 与 `PRESET_RULES` 直接声明，选择项用字段的 `children`。项目默认紧凑密度，单表可通过 `config.density` 调整。参见 [表单示例](../src/views/demo/07-form/)。

异步保存交给 `config.onSubmit(payload, context)`。把取消信号传给支持它的接口，业务失败应抛出错误。组件负责校验和提交锁，`@submit` 处理成功后的关闭或刷新。弹窗外部按钮可以调用表单的 `submit()`。

### 搜索与选择

`C_FormSearch` 的搜索和重置复用同一查询入口，页面在成功时更新结果。远程实体使用选择组件的分页搜索，大量数据按关键字查找。业务条件、接口参数和默认搜索值由页面持有。

紧凑模式的小号标签和内置控件默认使用 `12px`。在上层容器设置 `--c-search-font-size` 可统一调整，也可以在单个 `C_FormSearch` 上设置 `style="--c-search-font-size: 13px"`。

### MachTable 场景

密集只读表格、编辑、虚拟滚动和批处理使用 MachTable。公共外观见 [MachTable 配置](../src/config/mach-table.ts)，普通列表可用组件库的 `C_Table`。列宽、顺序和显隐属于列偏好；主从切换、确认放弃草稿和保存属于业务状态。分页、排序和筛选由表的实际查询方式统一管理。优先复用 [MachTable 示例](../src/views/demo/57-mach-table/) 中已有的配置。

### MachReport 场景

需要固定纸张、分组小计、分页打印或导出时，参考[区域订单对账单](../src/views/demo/59-mach-report/)。在 [data.ts](../src/views/demo/59-mach-report/data.ts) 用 `createTableTemplate` 定义版式，`createReportSource` 按参数加载明细。页面直接使用 `ReportPreview`，复用内置查询、分页和导出。详见 [Vue 接入](https://www.tzat.top/mach/report-vue) 和 [导出说明](https://www.tzat.top/mach/report-export)。

示例 PDF 使用 [Noto Sans SC 字体子集](../public/fonts/OFL.txt)，仅覆盖示例订单字符。接入真实数据时，将 `pdfFontUrl` 指向覆盖业务字符的字体，核对中文、金额和分页。

### 字典接入

[字典配置](../src/config/dictionary.ts)集中声明静态枚举和远端 loader。[插件](../src/plugins/dictionary.ts)按用户、公司和语言隔离缓存。详情用 `useDictLabels(record, mapping)`，筛选和表单接普通选项与状态。表格在格式化时翻译已加载数据，避免在单元格发请求。保留原值类型，区分空字典和请求失败，维护成功后按码失效缓存。

## 生产接入

- `bun run build` 输出公开演示，使用 `demo + mock`。业务预发通过 `bun run build:application` 输出到 `dist/application/`，接入时使用 `application + remote`。业务接口通过同源 `/api` 代理，按 [环境变量说明](../envs/README.md)配置。
- 前端菜单与按钮帮助导航和反馈。租户、公司、角色及数据权限由服务端会话判定。远端错误保留实际错误状态；部署核对 [CSP 和响应头](../vercel.json)，上线前验证鉴权、切换公司、权限撤销和失败恢复。
- 构建时将 `public/startup.js` 内嵌到 HTML，避免首屏等待主题脚本。自托管时请同步 `vercel.json` 中的 `script-src` 哈希，修改脚本后运行 `bun test tests/production-contract.test.ts` 校验。
- 本地或 CI 凭据通过环境配置注入。公开构建信息、诊断与遥测仅记录约定字段。ALTCHA 挑战与验证依赖同源后端和一次性令牌；高德地图安全密钥保存在服务端，生产使用同源代理。

### 企业认证

类型见 [auth.contract.ts](../src/api/auth.contract.ts)，请求见 [auth.ts](../src/api/auth.ts)。登录先验证凭据，单公司进入会话，多公司返回短时票据并在选中公司后激活。激活前不写入业务会话。公司切换成功后清理旧权限、动态路由、页签和页面缓存，旧请求不得写回新会话。

远端适配当前仍接收 `refreshToken`。生产切换到 Cookie 刷新需前后端一起调整，并验证续期、退出和多标签行为。公司激活与失败重试见 [登录回归](../e2e/login-discovery.pw.ts)。

### 订单工作台只读接入

授权远程订单协同菜单后，网关提供以下 GET 接口。具体字段和序列化见 [请求适配](../src/views/production-sales/remote-workbench/remoteApi.ts) 与 [数据类型](../src/views/production-sales/remote-workbench/api.ts)。

| 路径                                          | 查询参数                                                  | `data`                                |
| --------------------------------------------- | --------------------------------------------------------- | ------------------------------------- |
| `/api/production-sales/orders`                | `page`、`pageSize`、`keyword`、`status`、`urgent`、`sort` | `{ records, total }`                  |
| `/api/production-sales/orders/:orderId/lines` | `page`、`pageSize`、`variant`、`sort`                     | `{ records, total, variant, fields }` |

分页从 1 开始，`total` 是筛选后总数，记录 ID 跨页稳定。`sort` 按约定序列化，后端白名单校验并稳定排序。明细变体 `delivery`、`quality` 在同一次响应返回列定义和行，空页也返回列定义。

### 企业消息

消息中心区分分类、阅读、待办、审批和投递状态。页首预览和完整列表共享同一状态，但各自查询。远端写入由服务端返回的能力决定，消息操作校验授权、版本和幂等键。正式接入见 [消息 API 说明](../src/views/account/messages/api.md) 与 [前端契约](../src/api/notifications.contract.ts)。

### 构建身份

用页首用户菜单里的「构建信息」或 `/build-info.json` 核对部署。比较应用版本、环境、部署用途和完整提交 SHA；部署层应避免缓存该文件。字段与生成时机见 [Vite 构建身份插件](../src/config/vite/viteBuildInfoPlugin.ts)。

## 工程观测

默认以当前浏览器本地样本展示。全站事件接收与聚合需要显式配置同源端点；后端校验租户与读取权限，按事件 ID 去重。时间、路由和指标口径见 [观测契约](../src/api/observability.contract.ts) 与 [类型定义](../src/types/observability.ts)。Vercel Analytics 和 Speed Insights 仅在生产显式开启时加载。

## 国际化维护

中文为源词条。普通开发和构建使用仓库已有的语言产物；更新路由词条时显式执行 `bun run i18n:generate`，核对生成差异并与功能改动一起提交。语言、菜单和页签归属参见 [项目入口](../src/main.ts) 与 [命令速查](./commands.md)。

## 主题与设计

主题包拥有明暗模式、设计风格和系统偏好；布局包拥有主色、圆角及布局；菜单风格由应用独立管理。业务页面使用 [主题 Store](../src/stores/theme/index.ts) 与已公开的 Token。亮暗组件配色从 [项目配色](../src/config/theme/component-colors.ts)调整，退出或卸载时由对应插件管理生命周期。验收覆盖主题切换、系统偏好和减少动效设置。

## 架构分支

当前分支是 SPA 应用。Monorepo、Module Federation 和 MicroApp 的可用能力以各分支清单为准。`systemApp / public / template` 是计划中的平台基座、门户和业务模板分层，属于后续演进路线。

## 版本表

版本声明以 [package.json](../package.json) 为准，实际安装以 [bun.lock](../bun.lock) 为准。

| 技术       | 版本   |
| ---------- | ------ |
| Vue        | 3.5.46 |
| TypeScript | ~5.8.3 |
| Vite       | 8.4.1  |
| Naive UI   | 2.44.1 |
| Pinia      | 4.1.0  |
| Vue Router | 5.6.0  |
| UnoCSS     | 66.6.6 |
| Sass       | 1.97.3 |

| 生态包                             | 版本    |
| ---------------------------------- | ------- |
| `@robot-admin/naive-ui-components` | 0.43.10 |
| `@robot-admin/layout`              | 3.3.5   |
| `@robot-admin/dictionary`          | 0.6.1   |
| `@robot-admin/request-core`        | 0.7.0   |
| `@robot-admin/theme`               | 0.6.1   |
| `@robot-admin/directives`          | 2.1.0   |
| `@robot-admin/form-validate`       | 3.5.0   |
| `@robot-admin/file-utils`          | 3.1.1   |
| `@robot-admin/git-standards`       | 1.0.5   |
