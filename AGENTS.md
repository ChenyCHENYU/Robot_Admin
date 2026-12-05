# Robot Admin — AI Agent 指南

> 适用于：**Claude Code · Cursor · Codex CLI · Windsurf · Cline** 等所有 AI 编码工具
>
> 开发命令与接入 → [docs/README.md](docs/README.md) · [docs/commands.md](docs/commands.md)
> 可用 Skills → `.github/skills/`（7 个流程化技能）
> MCP 工具 → `bun run mcp/server.ts`（组件库 / 路由 / API 实时查询）

---

## 强制约束

### 包管理器

```bash
# ✅ 唯一允许
bun install
bun run <script>

# ❌ 禁止使用
npm / yarn / pnpm
```

### 命名规范（违反则不合规）

| 类型             | 约定                                     | 正确                       | 错误                         |
| ---------------- | ---------------------------------------- | -------------------------- | ---------------------------- |
| Store 导出       | `s_` + camelCase + `Store`               | `s_userStore`              | `useUserStore`               |
| 全局组件目录     | `C_` + PascalCase                        | `C_Header/`                | `header/`                    |
| 项目复用组件目录 | `c_` + camelCase                         | `c_detail/`                | `Detail/`                    |
| 页面私有组件     | PascalCase，放在所属模块的 `components/` | `components/ProcessTrace/` | `components/c_processTrace/` |
| 工具函数文件     | `d_` 前缀                                | `d_authSession.ts`         | `auth.ts`                    |
| Composable       | `use` + PascalCase                       | `useLoginController`       | `loginController`            |
| API 函数         | 动词 + 资源 + `Api`                      | `getUserListApi`           | `getUsers`                   |

### 组件必须声明 name

```vue
<script setup lang="ts">
  defineOptions({ name: 'ComponentName' }) // 必须，用于 KeepAlive 和 DevTools
</script>
```

### 样式写法

```vue
<style lang="scss" scoped>
  @use './index.scss';
</style>
```

### 类型与格式

- 使用 `<script setup lang="ts">`。Props 用类型声明并按需设置默认值，Emits 用泛型的命名元组写法。
- TypeScript 使用单引号、两个空格缩进和无尾分号格式。函数声明、方法和类补充 JSDoc。遵循 ESLint 的嵌套深度与复杂度约束。
- 按外部样式、框架与组件包、项目别名和相对路径组织导入。类型使用 `import type`，项目内优先使用既有 `@/` 和 `_views/` 别名。

---

## 自动导入（无需手动 import）

以下 API 在 `.vue` / `.ts` 中**自动可用**，生成代码中不要写 import 语句：

```
Vue:     ref · computed · watch · onMounted · nextTick · reactive · readonly · h
Router:  useRoute · useRouter
Pinia:   defineStore · storeToRefs
VueUse:  useLocalStorage · useClipboard · useDebounceFn
NaiveUI: NCard · NButton · NSpace · NInput · NSelect · NTag · NModal · NDrawer
         NGrid · NGi · NTabs · NTabPane · useMessage · useDialog · useNotification
C_*:     C_Table · C_Form · C_ActionBar · C_Icon · C_Tree … (78 个，用 MCP 查询)
```

`src/components/global` 的 `C_` 和 `src/components/local` 的 `c_` 在模板中按原名自动导入。明确要求提取页面或模块私有组件时，放在 `src/views/<模块>/components/`，使用 PascalCase，由消费页面显式导入。

领域 Store 和页面控制器显式导入。通用组合函数自动扫描 `src/composables/`。

---

## 页面、状态与请求

- 页面默认使用 `index.vue`、`data.ts` 和 `index.scss`，按职责就地维护。明确要求提取时，再拆出有独立职责的模块或组件。
- `index.vue` 负责模板骨架、样式引入和组件接线。在 `<script setup>` 就地维护页面状态及短交互，例如切换页签、打开详情、搜索、重置和保存后刷新。
- `data.ts` 负责字段、列、校验、枚举、默认值、示例数据和对应的类型。可用纯函数生成配置或转换数据。列配置可接收动作回调，由持有相关状态的页面或 composable 实现动作。组件专用类型和导入放在使用处。
- `index.scss` 负责页面布局、间距和局部样式，由 `index.vue` 引入。
- 状态保留单一来源，简单接线直接在页面完成。明确要求抽出草稿、确认或提交前复核等独立流程时，使用页面目录下具名的 `useXxx` composable。
- 同一个业务字段的名称、数据类型、字典和通用校验在 `data.ts` 中共用一份定义。搜索、编辑表单和表格各自声明使用哪些字段、排列顺序及本处配置。表格可以显示服务端状态、关联信息与计算值，表单也可以维护列表无需展示的字段。主键、版本号等请求字段按接口契约传递。
- 路由页保留真实 DOM 根节点，`C_Density` 等上下文组件置于根节点内部。路由使用现有动态菜单与权限注册。涉及根结构、缓存或身份切换时，验证真实菜单和页签往返，核对草稿及旧请求清理。
- 接口经 `src/api/` 和 `@robot-admin/request-core` 访问。输入与返回值使用现有契约和类型，透传支持的取消信号。服务端确认权限与保存结果。流程须区分加载、空数据和请求失败。
- 公共表格与表单优先沿用组件和插件默认行为，通过公开 Props、事件和类型配置页面差异。字典由应用插件加载，业务页通过普通选项、状态和格式化函数消费。保持静默加载和身份作用域隔离。
- 通用交互和已有规则必须使用项目的组件库、表格插件及 `@robot-admin/form-validate` 的公开能力。通过 Props、事件、预设和公开扩展点接入，应用层统一声明项目默认值。页面保留业务规则和有实际用途的配置，避免仅透传参数、事件或重复现有能力的封装。
- 业务组件样式使用组件公开 Token 与按需入口。页面配色走应用主题配置，第三方样式按组件边界隔离。涉及全局样式时运行 `bun run check:styles` 并验证亮暗主题。

## 检查与提交

针对实际改动运行静态检查、类型检查及相关测试，发布前使用 `bun run verify`。普通业务提交遵循 `<type>(<scope>): 中文描述`。工作区级的分支、提交与合并规则见工作区根目录的 `AGENTS.md`。

---

## 业务操作按钮

业务操作按钮统一使用语义图标，覆盖工具栏、行操作和弹窗的确认、取消、关闭。优先使用 `C_ActionBar` 的预设。直接使用 `NButton` 时用 `#icon` 或 `renderIcon` 提供图标，保留文字标签。仅图标按钮提供 `aria-label`，装饰图标标记 `aria-hidden="true"`。页面专用图标随路由按需加载。

## 项目生态包（优先使用，禁止引入功能重复的第三方包）

| 包                                 | 用途                                                   |
| ---------------------------------- | ------------------------------------------------------ |
| `@robot-admin/naive-ui-components` | 78 业务组件（C_Form / C_Table / C_ActionBar…）         |
| `@robot-admin/request-core`        | HTTP 请求（getData / postData / useTableCrud）         |
| `@robot-admin/form-validate`       | 表单验证（Naive / Element 双框架，48+ 规则）           |
| `@robot-admin/directives`          | 11 个 Vue 指令（v-copy / v-permission / v-watermark…） |
| `@robot-admin/layout`              | 6 种布局模式、精简上下文适配与安全设置协议             |
| `@robot-admin/file-utils`          | Excel / ZIP / 分片上传                                 |
| `@robot-admin/theme`               | 主题切换（Light / Dark / System）                      |

---

## MCP 工具（编写代码前优先查询）

MCP Server 路径：`mcp/server.ts`，配置见 `.vscode/mcp.json`

| 工具                      | 何时调用                                |
| ------------------------- | --------------------------------------- |
| `list_components`         | 不确定哪些 C\_ 组件可用时               |
| `get_component_api(name)` | 使用某个组件前，查其 Props / Emits 定义 |
| `list_routes`             | 注册新路由或做路由跳转前                |
| `list_api_endpoints`      | 引用 API 函数前，确认函数名是否已存在   |
| `get_preset_rules`        | 编写表单验证规则前                      |

---

## 可用 Skills（流程化任务自动触发）

| Skill              | 触发词                                    |
| ------------------ | ----------------------------------------- |
| `page-codegen`     | 生成页面 · 建个页面 · 口述需求 · scaffold |
| `api-contract`     | 接口约定 · 生成 api · swagger 转 ts       |
| `prototype-scan`   | 原型解析 · axure 扫描 · 详设文档          |
| `route-sync`       | 注册路由 · 添加菜单                       |
| `convention-audit` | 规范检查 · 代码审查 · code review         |
| `branch-sync`      | 分支同步 · 版本升级 · 依赖同步            |
| `mock-codegen`     | 生成 mock · mock 数据（可选技能）         |

---

## 文件头注释（所有文件必须包含）

`@Date` 和 `@LastEditTime` 统一使用 `YYYY-MM-DD HH:mm:ss`。

```typescript
/**
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-03-08 22:00:00
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2026-03-08 22:00:00
 * @FilePath: \Robot_Admin\src\views\demo\03-progress\data.ts
 * @Description: 进度条组件演示数据配置
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
```
