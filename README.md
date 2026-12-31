<!-- 封面源文件与导出方式：docs/assets/robot-admin-banner.svg · bun scripts/render-readme-banner.ts -->

![Robot Admin — 可组合的企业中后台工程底座](docs/assets/robot-admin-banner.png)

<div align="center">
  <p><strong>用 <a href="./src/views/demo/57-mach-table/">MachTable</a> 编辑订单，用 <a href="./src/views/demo/59-mach-report/">MachReport</a> 生成区域订单对账单。</strong></p>
  <p>Vue 3 · TypeScript · Vite · Naive UI · UnoCSS · Bun</p>
  <p>
    <a href="https://robotadmin.cn">在线体验</a> ·
    <a href="https://www.tzat.top"><strong>Agile Team 文档站</strong></a> ·
    <a href="#快速开始">快速开始</a> ·
    <a href="#场景体验">场景体验</a> ·
    <a href="#企业级业务实战">业务实战</a> ·
    <a href="#多架构选择">多架构</a> ·
    <a href="#插件生态">插件生态</a> ·
    <a href="./README_EN.md">English</a>
  </p>
  <p>
    <a href="https://github.com/ChenyCHENYU/Robot_Admin/actions/workflows/ci.yml"><img src="https://github.com/ChenyCHENYU/Robot_Admin/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
    <a href="./package.json"><img src="https://img.shields.io/badge/bun-1.5.0-8FB6FF?style=flat-square&amp;logo=bun&amp;logoColor=white" alt="Bun 1.5.0"></a>
    <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-8FB6FF?style=flat-square" alt="MIT License"></a>
    <a href="#能力地图"><img src="https://img.shields.io/badge/demos-59-orange?style=flat-square" alt="59 个演示页面"></a>
    <a href="https://github.com/ChenyCHENYU/Robot_Admin"><img src="https://img.shields.io/github/stars/ChenyCHENYU/Robot_Admin?style=flat-square&amp;label=Star" alt="GitHub Stars"></a>
  </p>
</div>

## 项目定位

**Robot Admin** 是面向企业 PC 中后台的 Vue 3 工程模板，也是独立组件与插件的应用实践。页面定义业务模型、字段、接口和权限，通用的渲染、校验、加载、取消与交互由包实现。

当前单体主线 **v2.7.0** 包含多公司登录、系统治理、企业消息、工程分析与使用统计。SPA、Monorepo、Module Federation、MicroApp 分支分别维护，按团队协作和部署边界选择。

| 维度     | 当前提供                                                                   |
| -------- | -------------------------------------------------------------------------- |
| 组件生态 | 78 个业务组件、11 个指令；8 个运行时 `@robot-admin/*` 包 + 1 个 Git 工程包 |
| 示例入口 | 59 个演示页面，覆盖表单、搜索、选择、表格、报表、树、流程、文件和媒体      |
| 工程保障 | 类型检查、双 Lint、逻辑与组件测试、构建预算、浏览器回归与构建身份          |

**[Agile Team 文档站](https://www.tzat.top)** · [组件示例](https://www.tzat.top/robot/components/preface) · [MachTable 接入](https://www.tzat.top/mach/table-vue) · [MachReport 接入](https://www.tzat.top/mach/report-vue) · [报表导出](https://www.tzat.top/mach/report-export)

## 快速开始

需要 **Node.js ≥22.18.0**、**Bun ≥1.4.2**。CI 固定使用 **Bun 1.5.0**。依赖声明见 [package.json](./package.json)，实际安装版本由 [bun.lock](./bun.lock) 固定。

```bash
git clone https://github.com/ChenyCHENYU/Robot_Admin.git
cd Robot_Admin
bun install --frozen-lockfile
bun run dev
```

打开 **http://localhost:1988/**。本指南以 [GitHub 主线](https://github.com/ChenyCHENYU/Robot_Admin/tree/main) 为准，[Gitee 镜像](https://gitee.com/ycyplus163/Robot_Admin) 可能滞后。体验 MachReport 时请使用主线代码和随附的锁文件。

| 本地体验   | 说明                                                                  |
| ---------- | --------------------------------------------------------------------- |
| 管理员账号 | `CHENY / 123456`，按页面提示完成人机验证                              |
| 公司选择   | 多公司账号验证后选择一次公司，登录后可切换。单公司账号直接进入        |
| 权限场景   | 用 `STAFF` 体验单公司登录，用 `NOACCESS` 查看无可用公司时的提示       |
| 网络访问   | `bun run dev` 默认监听 localhost；`bun run dev --host` 开放局域网访问 |

本地开发和公开演示站使用 Mock。演示账号可输入任意含非空白字符的密码，请勿填写真实密码。真实业务通过 `application + remote` 接入后端，步骤见 [接入业务](#接入业务)。

## 项目品牌

管理端直接读取 `src/brand.config.json`，克隆仓库和使用 Robot CLI 创建项目均可配置。默认标题为 **Robot Admin**。

| 字段        | 用途                                                               |
| ----------- | ------------------------------------------------------------------ |
| `title`     | 加载页、登录页、菜单与浏览器标题                                   |
| `subtitle`  | 登录页与菜单副标题                                                 |
| `logo`      | 本地图片。将文件放入 `public/brand/logo.svg` 后填 `brand/logo.svg` |
| `copyright` | 页脚文字                                                           |

标题必填。其余字段留空沿用原有文案和图案。修改后重启开发服务，部署前重新构建。Logo 路径无需填写域名或部署前缀。

## 能力地图

### 业务组件与数据交互

| 能力           | 已提供的行为                                                                                               | 从哪里开始                                                   |
| -------------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| 表单与弹窗     | 动态字段与规则、字段联动、网格/步骤/动态布局；异步校验、提交锁定、取消与草稿保护；紧凑模式保留完整错误提示 | [表单配置](./docs/README.md#表单配置)                        |
| 搜索区         | 配置 3/4 列，随容器收拢；展开折叠、条件历史、字段设置、固定条件；搜索和重置共用查询入口                    | [搜索与选择](./docs/README.md#搜索与选择)                    |
| 日期与选项     | 日期/时间及范围、联动约束、远程选项、自由文本建议；多选标签、长文本收敛与清空语义                          | [组件体验入口](#演示页面入口)                                |
| 实体选择       | 按编码、名称或区域检索客户，多个页签共享查询条件并独立分页                                                 | [客户选择示例](./src/views/demo/09-form-search/index.vue)    |
| 普通业务表格   | `C_Table`：配置列、CRUD 编辑、树/展开行、原生分页、序号、状态标签、内容适宽与行操作                        | [两种表格怎么选](#两种表格怎么选)                            |
| 高密度数据网格 | MachTable：虚拟化、固定列、编辑、合并、选择、粘贴、拖拽排序、导入校验与完整快照输出                        | [MachTable 场景](./docs/README.md#machtable-场景)            |
| 分页报表       | MachReport 按区域汇总订单，自动计算小计和总计，支持分页预览、打印与 Excel、PDF 导出                        | [报表示例](./src/views/demo/59-mach-report/index.vue)        |
| 字典与枚举     | 统一远程加载、去重缓存、类型保留、空数据/失败区分、局部重试；表单、搜索、列表、详情共享翻译                | [独立字典接入](./docs/README.md#字典接入)                    |
| 编辑与流程     | 代码、Markdown、富文本、Cron 预览、公式试算、流程图与工作流节点配置                                        | [工作流示例](./src/views/demo/28-work-flow-editor/index.vue) |
| 文件与展示     | Excel/CSV/ZIP、上传下载、预览、打印、签名裁剪、音视频、日历、时间线、甘特与图表                            | [在线体验](https://robotadmin.cn)                            |

### 身份、工作空间与工程观测

| 领域           | 当前实现                                                                                                   |
| -------------- | ---------------------------------------------------------------------------------------------------------- |
| 公司与会话     | 账号验证后激活授权公司，支持主/兼任公司、公司内角色及登录后切换                                            |
| 权限与治理     | 用户、角色、菜单、字典、动态路由、按钮权限、临时角色授权；按后端能力开放操作并检查并发版本                 |
| 工作空间       | 6 种布局、亮/暗/跟随系统、多标签页、页面缓存、主题设置与功能引导                                           |
| 企业消息       | 共享收件箱、待办、模板、发送投递、审计与偏好；[本地演示及远端协议](./docs/README.md#企业消息)              |
| 工程与使用统计 | 当前仓库与构建分析、浏览器加载时间线、导航 PV、功能操作及耗时分位数；[统计口径](./docs/README.md#工程观测) |

公司切换会清理旧权限、动态路由、页签及页面缓存；身份代次阻止旧请求覆盖新会话。治理页的 Remote 写入范围由能力接口决定，字段权限与范围配置的演示不代表后端已提供相应写入能力。详见[企业认证](./docs/README.md#企业认证)与[生产接入基线](./docs/README.md#生产接入)。

## 场景体验

### 演示页面入口

| 场景        | 入口                                                           | 验证重点                                                                         |
| ----------- | -------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| 表单 / 搜索 | `/#/demo/form-manage/form` · `/#/demo/form-manage/form-search` | 多布局、密度切换、动态规则、条件折叠、历史、多选与布尔原值                       |
| 日期 / 时间 | `/#/demo/date` · `/#/demo/time`                                | 单值、范围、格式化值、联动约束及单独/组合使用                                    |
| 树 / 分栏   | `/#/demo/tree` · `/#/demo/split-pane`                          | 受控选择、虚拟树、本地懒加载失败重试、嵌套三表与独立滚动                         |
| 列表排序    | `/#/preview/draggable`                                         | 指针拖拽、键盘调序、禁用项和排序结果回写                                         |
| 超级表格    | `/#/demo/table-manage/table`                                   | 弹窗/行/单元格/混合编辑，密度、分页、序号与中文枚举显示                          |
| MachTable   | `/#/demo/table-manage/mach-table`                              | 标准 CRUD、单元格/整行编辑、数据工作台、树形、顺序调整、导入校验、千万行逻辑视口 |
| MachReport  | `/#/demo/table-manage/mach-report`                             | 区域筛选、分组小计与总计、选区计算、履约进度条、打印与 Excel、PDF 导出           |
| 工作流      | `/#/editor/work-flow-editor`                                   | 节点配置、审批方式、条件、只读预览、本机草稿及导出                               |

演示目录包含 **59 个演示页 + 8 个表单布局 + 4 个页内组件（71 个 index.vue）**。更多交互入口和组合写法见[当前组件接入指南](./docs/README.md#组件接入)。

MachTable 的「顺序调整」提供多项拖动、键盘移动、撤销/重做及本地保存失败/版本冲突演练。「导入校验」先预览规范值和逐行问题，再确认导入。「千万行视口」使用按块生成的逻辑数据源，每次生成 200 行、最多缓存 8 块，不预先创建千万行数组。

MachTable 的「标准 CRUD」默认展示表头说明。悬停或用键盘聚焦「订单金额」「履约进度」即可查看。

在 MachReport 的[区域订单对账单](./src/views/demo/59-mach-report/index.vue)中，选择一个区域，按住 Shift 选取多笔订单的金额核对合计，再打印或导出 Excel、PDF。报表和 MachTable 共用[初始订单样本](./src/views/demo/57-mach-table/data.ts)，在表格中编辑订单不会改动报表。字段和版式见[报表模板](./src/views/demo/59-mach-report/data.ts)。

### 页面预览

|                  [MachTable · 订单台账](https://www.tzat.top/mach/table-vue)                  |                    [MachReport · 区域对账](https://www.tzat.top/mach/report-vue)                     |
| :-------------------------------------------------------------------------------------------: | :--------------------------------------------------------------------------------------------------: |
| [![MachTable 的订单编辑、筛选和分页](docs/assets/mach-table.png)](docs/assets/mach-table.png) | [![MachReport 的区域分组、小计和履约进度](docs/assets/mach-report.png)](docs/assets/mach-report.png) |

<details>
<summary>首页与深色工程分析</summary>

|                                       工作空间 · 浅色                                       |                                       工程分析 · 深色                                       |
| :-----------------------------------------------------------------------------------------: | :-----------------------------------------------------------------------------------------: |
| [![Robot Admin 浅色首页](docs/assets/workspace-light.png)](docs/assets/workspace-light.png) | [![Robot Admin 深色工程分析](docs/assets/analysis-dark.png)](docs/assets/analysis-dark.png) |

</details>

截图来自本地演示构建，在线站点的功能以部署版本为准。

## 企业级业务实战

登录后打开 **业务实战**，可查看 [6 个业务工作台](./src/views/production-sales/) 和 [8 个制造执行示例](./src/views/production-sales/manufacturing/)。演示使用虚构的公司、工厂和运输信息。点击下方图片可直接体验本地模拟数据，无需登录。

- **从排产追溯实绩**。在智能排产中选择已下达的计划，点击「查看同炉实绩」，再打开「工序追踪」核对各工序的记录。
- **从明细生成报表**。在物流调度中打开「发运汇总」，选择分组维度，查看原始任务或预览报表。质量检测矩阵使用同一份检测快照分页打印、导出 Excel 和 CSV，保留零值和未取样的区别。

|                                                         智能排产                                                          |                                                             订单协同                                                              |
| :-----------------------------------------------------------------------------------------------------------------------: | :-------------------------------------------------------------------------------------------------------------------------------: |
| [![智能排产](docs/assets/business-production-plan.png)](https://robotadmin.cn/#/preview/production-sales/production-plan) |        [![订单协同](docs/assets/business-sales-orders.png)](https://robotadmin.cn/#/preview/production-sales/sales-orders)        |
|                                                       **物流调度**                                                        |                                                         **质量检测矩阵**                                                          |
|        [![物流调度](docs/assets/business-shipping.png)](https://robotadmin.cn/#/preview/production-sales/shipping)        | [![质量检测矩阵](docs/assets/business-production-matrix.png)](https://robotadmin.cn/#/preview/production-sales/production-matrix) |

## 两种表格怎么选

| 场景                       | 使用入口                                | 页面提供                                             |
| -------------------------- | --------------------------------------- | ---------------------------------------------------- |
| 常规列表、CRUD、树与展开行 | `C_Table`                               | `columns` + `data`，按需提供 `config` 或 `crud`      |
| 大数据、宽表、高密度编辑   | MachTable，默认 `preset="list"`，可省略 | `column-defs` + `row-data` 或公开数据源              |
| 详情、同屏多张只读小表     | MachTable `preset="detail"`             | 列和数据；纯文字表头、有界自动高度，无需重复关闭工具 |

```vue
<C_Table :columns="columns" :data="rows" />
<MachTable :column-defs="columnDefs" :row-data="rows" />
<MachTable
  preset="detail"
  :column-defs="detailColumns"
  :row-data="detailRows"
/>
```

示例使用本项目已安装的自动导入与异步网格插件。两类表格各用自己的列协议和分页条，默认显示序号、普通及数值列居中；`pagination`、`row-number` 均可显式关闭，`detail` 场景已有相应默认值。

- **适宽与调宽**：未显式定宽的业务列按完整表头与有界显示内容测宽，余量按基准比例分配；序号/选择/操作列保持紧凑。拖动只改变目标列，表头文字和控件构成下限；正文独立省略并可查看完整值。保存手动宽度不改变列的原始展示规则。
- **高度与主题**：完整列表在工作区内部滚动；短明细随内容收起，超过上限后滚动。保留两种表格各自主题与空态，不由页面重复绘制。状态标签、普通枚举和关键数值分别配置，可覆盖语义色与显示规则。
- **紧凑默认值**：MachTable 的 `size: 'compact'` 默认正文 30px、表头 34px，显式 `rowHeight/headerHeight` 优先。`C_Table` 注入 `density: 'compact'`，行高依按钮、编辑器和内容展开，局部密度及控件尺寸可覆盖。主按钮文字/图标与 Checkbox 勾在明暗主题中默认白色；局部 `NConfigProvider` 可用 `createComponentTheme({ onSolid })` 覆盖实色背景上的前景。
- **动态数据**：接口层映射到各自公开列定义；远程示例将列与行作为同一查询结果提交，旧响应不会覆盖新方案。字典更新仅刷新显示，不必重查业务数据。
- **跨页选择**：MachTable 查询全选后，`selectedRows` 只保留最近成功页面的选中行快照；跨页批量操作使用查询与 `selectionState`，排除 ID 跨页保留。
- **个人偏好**：启用 `persistKey/persistence` 的表格按租户、公司、用户与表格隔离；身份未就绪时暂停存储。C_Table 全局范围只配置一次，MachTable 在 setup 捕获范围并由布局在身份切换时重建实例。B 首次使用显示默认值，切回 A 恢复 A；A 的延迟保存仍归属 A。可在 MachTable 演示中体验。

动态报表把稳定报表/列方案 ID 纳入偏好键；owner/key 管理偏好读写归属，选择属于查询与行身份，dirty 属于编辑草稿。切换偏好键不会自动清空后两者，页面仍需按业务边界处理选择重置及未保存保护。

公共外观在 [MachTable 配置](./src/config/mach-table.ts) 与 [组件插件](./src/plugins/naive-ui-plugin.ts) 集中提供；表单/搜索、字典和表格的组合见[接入指南](./docs/README.md#组件接入)。

## 多架构选择

根据**代码协作方式与部署边界**选择架构。四种方案维护在独立分支，各自具有配置、入口与验证命令。

| 架构                  | 当前结构与机制                                                   | 适用场景                                 | 代码与接入指南                                                                                                                                                                     |
| --------------------- | ---------------------------------------------------------------- | ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **SPA**               | 当前主线：单应用、动态权限路由、独立 npm 生态包                  | 单一中后台、团队模板、业务交付起点       | [`main`](https://github.com/ChenyCHENYU/Robot_Admin/tree/main) · 本文档                                                                                                            |
| **Monorepo**          | Bun Workspaces；`admin-internal` / `admin-saas` 应用与共享配置包 | 多产品共仓库维护、复用配置、分别构建部署 | [`monorepo`](https://github.com/ChenyCHENYU/Robot_Admin/tree/monorepo) · [升级指南](https://github.com/ChenyCHENYU/Robot_Admin/blob/monorepo/docs/MONOREPO_UPGRADE.md)             |
| **Module Federation** | 独立 `remoteEntry.js` 产物、Vue 桥接、物流消费端与联调验证       | 运行时消费远程模块、拆分发布边界         | [`module-federation`](https://github.com/ChenyCHENYU/Robot_Admin/tree/module-federation) · [分支说明](https://github.com/ChenyCHENYU/Robot_Admin/blob/module-federation/README.md) |
| **MicroApp**          | 门户与独立子应用、iframe 沙箱、主题与上下文通信                  | 已有系统接入门户、多团队独立维护         | [`micro-app`](https://github.com/ChenyCHENYU/Robot_Admin/tree/micro-app) · [升级指南](https://github.com/ChenyCHENYU/Robot_Admin/blob/micro-app/docs/MICRO_APP_UPGRADE.md)         |

分支的依赖与功能版本以各自清单为准，切换架构需要按对应指南接入与验收。Monorepo 的 SaaS 应用目前是架构演示壳层；`systemApp / public / template` 平台分层是[后续演进计划](./docs/README.md#架构分支)，与已存在的模块联邦分支分别说明。

## 插件生态

独立包提供公开 API，应用在配置与领域控制器中组合。字典向应用提供普通选项和翻译函数，表单与表格不识别字典实例或业务字典码。

```mermaid
flowchart TB
    App[Robot Admin · 页面与领域控制器]
    App --> UI[业务组件 · 表单 / 搜索 / 选择 / 编辑器]
    App --> Grid[MachTable · 网格与 Vue 适配]
    App --> Report[MachReport · 报表模板与分页输出]
    App --> Dictionary[独立字典 · 枚举 / 加载 / 缓存 / 翻译]
    App --> Runtime[请求 / 布局 / 主题 / 指令 / 文件]
    UI --> Validation[验证核心与框架适配]
```

以下是**本项目锁定的接入版本**，完整 API 与上游能力以各包文档为准。

页面直接绑定公开属性与业务数据，抽出配置时复用组件包的公开类型。搜索重置复用统一查询入口，展开表的父子选择、拖拽排序和编辑器生命周期由组件负责。具体组合见[接入指南](./docs/README.md#组件接入)。

| 包                                                                                                   | 接入版本  | 核心能力                                                   | 在项目中的职责                         |
| ---------------------------------------------------------------------------------------------------- | --------- | ---------------------------------------------------------- | -------------------------------------- |
| [`@robot-admin/naive-ui-components`](https://www.npmjs.com/package/@robot-admin/naive-ui-components) | `0.43.10` | 78 个业务组件、子路径加载、自动导入 Resolver、独立样式入口 | 表单、表格、菜单、编辑器和全局反馈     |
| [`@agile-team/mach-table-vue`](https://www.npmjs.com/package/@agile-team/mach-table-vue)             | `0.42.19` | 虚拟滚动、编辑、树形数据与批量校验                         | 订单台账与高密度数据录入               |
| [`@agile-team/mach-report`](https://www.npmjs.com/package/@agile-team/mach-report)                   | `2.30.4`  | 模板排版、分页预览与导出                                   | 通过 `/vue` 入口渲染报表               |
| [`@robot-admin/dictionary`](https://www.npmjs.com/package/@robot-admin/dictionary)                   | `0.6.1`   | 静态枚举、远程字典、隔离缓存及详情字段绑定                 | 表单、搜索、详情与两种表格共享翻译     |
| [`@robot-admin/request-core`](https://www.npmjs.com/package/@robot-admin/request-core)               | `0.7.0`   | 实例化请求编排、认证恢复、取消与 Headless CRUD             | 类型化 API、会话一致性、列表与编辑状态 |
| [`@robot-admin/form-validate`](https://www.npmjs.com/package/@robot-admin/form-validate)             | `3.5.0`   | 规则核心、组合与批量校验、Naive UI / Element Plus 适配     | 已内置于 `C_Form`，页面直接配置规则    |
| [`@robot-admin/layout`](https://www.npmjs.com/package/@robot-admin/layout)                           | `3.4.0`   | 6 种布局、框架无关设置协议、Vue Headless 与 Naive 入口     | 宿主提供菜单、路由和插槽，布局由包实现 |
| [`@robot-admin/theme`](https://www.npmjs.com/package/@robot-admin/theme)                             | `0.6.3`   | 主题核心、Vue 状态、Naive UI 适配、亮／暗／跟随系统        | 统一组件外观与主题状态                 |
| [`@robot-admin/directives`](https://www.npmjs.com/package/@robot-admin/directives)                   | `2.1.0`   | 11 个指令：权限、复制、拖拽、防抖、节流等                  | 声明式交互，组件卸载时回收资源         |
| [`@robot-admin/file-utils`](https://www.npmjs.com/package/@robot-admin/file-utils)                   | `3.1.1`   | 隔离实例、Excel / CSV / ZIP、可取消分片与文件处理          | 文件场景复用，按需加载重型依赖         |
| [`@robot-admin/git-standards`](https://www.npmjs.com/package/@robot-admin/git-standards)             | `1.0.5`   | 配置保护与 Git 工程标准                                    | 开发期提交规范与初始化工具             |

引擎源码见 [MachTable](https://github.com/ChenyCHENYU/MachTable) 和 [MachReport](https://github.com/ChenyCHENYU/MachReport)。业务组件和运行时包分别维护在 [naive-ui-components](https://github.com/ChenyCHENYU/naive-ui-components) 和 [robot-admin-packages](https://github.com/ChenyCHENYU/robot-admin-packages)。

## 工程机制与质量保障

| 机制           | 验证入口与边界                                                                                     |
| -------------- | -------------------------------------------------------------------------------------------------- |
| 配置与部署校验 | 校验环境、代理和部署用途；业务发布拒绝 Mock 与本地源码 alias                                       |
| 按需加载与缓存 | 路由分包、组件子路径、受网络/设备条件约束的预取；依赖清单变化后重启开发服务                        |
| 构建预算       | 入口、预加载、CSS、首屏合计、请求数量及最大异步块；`bun run check:bundle`                          |
| 类型与行为     | 双 Lint、样式边界、类型检查、Bun 逻辑测试和真实 Vue 组件挂载                                       |
| 页面回归       | 正式构建上的表格交互、明暗主题、窄/矮屏、tags 往返、账号/公司切换及实际绘制                        |
| 构建身份       | `/build-info.json` 记录版本、环境、部署类型、提交及构建时间；[溯源说明](./docs/README.md#构建身份) |

```bash
bun run verify                   # 双 Lint、样式、类型、逻辑/组件测试、双模式构建、预算
bunx playwright install chromium  # 首次安装浏览器
bun run test:e2e                  # 使用正式构建产物执行页面回归
```

[CI 配置](./.github/workflows/ci.yml)包含完整验证、依赖审计、浏览器与高 DPI 绘制检查。测试数量与测量结果对应具体提交和环境，不作为永久性能承诺；指标口径见[工程观测](./docs/README.md#工程观测)。

页面组织、组件复用和提交约定见 [AGENTS.md](./AGENTS.md)。可以用 `bun run mcp/server.ts` 启动项目 MCP，查询组件 API、路由、接口与验证预设。 [MCP 接入说明](./mcp/use-mcp.md)

## 接入业务

### 1. 选择部署用途与数据模式

在未跟踪的 `envs/.env.local` 或目标部署环境配置：

```dotenv
VITE_DEPLOYMENT_PROFILE=application
VITE_AUTH_MODE=remote
VITE_DATA_MODE=remote
VITE_API_BASE=/api
# 本地需要代理时配置；部署后由同源网关提供 /api。
API_PROXY_TARGET=https://your-api.example.com
```

`bun run build` 默认生成公开演示产物 `dist/`；`bun run build:application` 生成业务预发验收产物 `dist/application/`。远端失败不回填演示数据，真实接口与网关按[生产接入基线](./docs/README.md#生产接入)配置。

### 2. 对齐会话、资源与写入契约

| 场景       | 当前 Remote 契约                                                                                             |
| ---------- | ------------------------------------------------------------------------------------------------------------ |
| 多公司登录 | 验证账号密码后，单公司直接建立会话，多公司通过短时一次性票据激活；票据仅保留在页面内存                       |
| 菜单与授权 | 稳定 `robot-menu:${menuId}` 路由身份；无首页角色进入首个授权页，无菜单显示无访问权限；后端校验按钮与数据范围 |
| 并发写入   | 保留读模型 `revision`，按资源提交 `revision/expectedRevision`；冲突重新读取，不补取新版本后覆盖              |
| 临时角色   | 按角色、时间窗口和理由创建/撤销；UTC 传输、本地时间显示，撤销带读取时的版本                                  |
| 治理边界   | 能力接口决定可写项；数据范围、约束与审计当前只读，字段权限未接入，读取失败保持禁写                           |
| 个人账户   | Remote 保存昵称/邮箱/手机号；联系方式显式 `null` 清空。头像/简介及安全开关遵循当前只读边界，改密走专用接口   |

企业认证、成员与公司归属见[认证契约](./docs/README.md#企业认证)；资源字段见 `src/api/*contract.ts`。与 [Robot Cloud](https://github.com/ChenyCHENYU/Robot_Cloud) 联调时保留双方构建身份及网关响应，验收版本冲突、撤权、停用成员和临时授权边界。

### 3. 接入统计与部署平台

访问统计默认是当前浏览器的本机样本；全站汇总需要配置同源采集/查询接口。Vercel Analytics / Speed Insights 仅在生产且显式启用时加载。仓库提供 [vercel.json](./vercel.json) 的路由回退与安全响应头，其他平台按[生产文档](./docs/README.md#生产接入)提供等效部署配置。

## 国际化与设计系统

主题使用 CSS 变量和 Naive UI Provider，亮/暗/跟随系统与六种布局共享状态。语言支持 `zh-cn / en / ja / ko`，中文为源码，外语按当前词典加载；普通开发和生产构建不请求翻译服务。

新词条通过 `bun run i18n:generate` 显式生成并审核后提交；语言切换保留一次刷新以同步静态文案、菜单和页签。详见[国际化维护](./docs/README.md#国际化维护)与[设计系统](./docs/README.md#主题与设计)。

## 技术栈与项目结构

精确版本对应当前锁文件；框架声明范围与完整依赖以 `package.json` 为准。

| 层级     | 当前技术                                                                                |
| -------- | --------------------------------------------------------------------------------------- |
| 应用     | **Vue 3.5.46** · **TypeScript 5.8.3** · **Pinia 4.1.0** · **Vue Router 5.6.0**          |
| 界面     | **Naive UI 2.45.3** · **UnoCSS 66.9.1** · **VueUse 14.4.0**                             |
| 构建     | **Vite 8.4.1** · **Bun 1.5.0** · Sass · 自动导入与按需组件 Resolver                     |
| 数据网格 | **MachTable 0.42.19** · Vue 适配层                                                      |
| 分页报表 | **MachReport 2.30.4** · Vue 预览组件                                                    |
| 验证     | Oxlint / ESLint · vue-tsc · Bun Test · Vitest / Vue Test Utils / happy-dom · Playwright |

```text
Robot_Admin/
├── src/
│   ├── api/                 # 资源契约、Mock 适配与远端接口
│   ├── components/          # 全局宿主组件与局部业务组件
│   ├── composables/         # 登录、布局、缓存等应用组合逻辑
│   ├── config/              # Vite、主题、引导与观测配置
│   ├── constant/            # 应用共享常量
│   ├── plugins/             # 请求、布局、主题与观测初始化
│   ├── router/              # 动态权限路由与独立预览
│   ├── stores/              # 用户、权限、语言与设置状态
│   ├── styles/              # 全局入口与主题变量
│   ├── types/               # 应用与领域类型
│   ├── utils/               # 会话、路由、国际化与错误处理
│   └── views/               # 首页、分析统计、系统管理与场景演示
├── envs/                    # 环境与部署用途配置
├── lang/                    # 按语言拆分的扁平词典
├── patches/                 # 锁定版本的国际化插件适配
├── scripts/                 # 构建、样式、预算与分支同步
├── tests/                   # 逻辑、契约与组件挂载测试
├── e2e/                     # 生产产物的浏览器回归
├── mcp/                     # 项目事实查询工具
└── docs/                    # 接入、设计与维护文档
```

### 常用命令

| 目标                    | 命令                                          |
| ----------------------- | --------------------------------------------- |
| 启动开发服务            | `bun run dev`                                 |
| 类型检查                | `bun run typecheck`                           |
| 代码检查 / 自动修复     | `bun run lint` / `bun run lint:fix`           |
| 单元测试 / 完整校验     | `bun run test` / `bun run verify`             |
| 生产演示 / 业务预发构建 | `bun run build` / `bun run build:application` |
| 预览已有演示产物        | `bun run preview`                             |
| 规范化提交              | `bun run commit`                              |
| dev / main 分支同步     | `bun run deploy` 识别当前分支并在确认后同步   |

生态包源码联调、独立缓存、端口排查与更多命令见 [开发环境](./docs/commands.md#联调与排查)。应用版本与正式日志由 Release Please 管理，历史变更集中在 [CHANGELOG.md](./CHANGELOG.md)。

## Robot 生态

同一品牌面向不同交付平台，各项目沿用适合自身平台的组件、工具链与接入契约。

| 项目                                                              | 定位                                         | 与 Robot Admin 的关系             |
| ----------------------------------------------------------------- | -------------------------------------------- | --------------------------------- |
| **Robot Admin**                                                   | 企业 PC 中后台、多架构工程与插件生态         | Web 管理端与公共 npm 包的应用实践 |
| [**Robot H5**](https://github.com/ChenyCHENYU/Robot_H5)           | Vue 企业移动应用，浏览器 / App / PDA WebView | 面向移动业务与宿主设备能力        |
| [**Robot UniApp**](https://github.com/ChenyCHENYU/Robot_uniApp)   | uni-app 跨平台应用，H5 / 微信小程序 / App    | 面向跨端页面与原生平台接入        |
| [**Robot H5 Core**](https://github.com/ChenyCHENYU/Robot_H5_Core) | 移动端设备能力与平台适配                     | 承接 H5 的浏览器与宿主能力边界    |
| [**Robot CLI**](https://github.com/ChenyCHENYU/robot-cli)         | 项目模板脚手架                               | 创建与初始化项目的工具入口        |
| [**Agile Team 文档站**](https://www.tzat.top)                     | 组件、插件和工程文档                         | API、接入示例与交互预览           |

浏览器标签页、主屏幕图标和 [README 封面](./docs/assets/robot-admin-banner.svg) 沿用 Robot H5 的蓝紫色 [R 形机器人标识](./public/robot-admin.svg)。

## 文档与参与

| 主题                 | 入口                                                                                                                  |
| -------------------- | --------------------------------------------------------------------------------------------------------------------- |
| 当前能力与组件组合   | [组件、搜索与表格指南](./docs/README.md#组件接入)                                                                     |
| 字典、枚举与详情翻译 | [字典接入](./docs/README.md#字典接入)                                                                                 |
| 表单、校验与异步提交 | [表单配置](./docs/README.md#表单配置)                                                                                 |
| 开发、源码联调与维护 | [开发环境](./docs/commands.md#联调与排查) · [文档索引](./docs/README.md)                                              |
| 真实业务接入         | [生产基线](./docs/README.md#生产接入) · [认证](./docs/README.md#企业认证) · [环境](./envs/README.md)                  |
| 观测、构建与回归     | [观测](./docs/README.md#工程观测) · [构建身份](./docs/README.md#构建身份) · [运行时回归](./docs/README.md#运行时回归) |
| 表格业务验证         | [三浏览器复合表格回归](./docs/README.md#表格业务回归)：动态列、独立调宽、弹窗校验、tags 恢复及账号/公司偏好隔离       |
| 设计与协作           | [设计系统](./docs/README.md#主题与设计) · [贡献指南](./CONTRIBUTING.md) · [Agent 指南](./AGENTS.md)                   |
| 历史变化             | [CHANGELOG](./CHANGELOG.md) · [Releases](https://github.com/ChenyCHENYU/Robot_Admin/releases)                         |

问题反馈请附路由、复现步骤、浏览器版本和构建身份：[GitHub Issues](https://github.com/ChenyCHENYU/Robot_Admin/issues)。作者：[CHENY](https://github.com/ChenyCHENYU) · [ycyplus@gmail.com](mailto:ycyplus@gmail.com)。

Robot Admin 本身采用 [MIT License](./LICENSE)。依赖包遵循各自的许可证，详见 [MachTable 授权说明](https://github.com/ChenyCHENYU/MachTable/blob/main/LICENSING.md) 和 [MachReport 授权说明](https://github.com/ChenyCHENYU/MachReport/blob/main/LICENSING.md)。感谢 Vue、Vite、Naive UI、UnoCSS、Bun 及生态依赖的维护者。
