<!-- Banner source and export: docs/assets/robot-admin-banner.svg · bun scripts/render-readme-banner.ts -->

![Robot Admin — A composable foundation for enterprise web applications](docs/assets/robot-admin-banner.png)

<div align="center">
  <p><strong>Edit orders with <a href="./src/views/demo/57-mach-table/">MachTable</a> and generate regional account statements with <a href="./src/views/demo/59-mach-report/">MachReport</a>.</strong></p>
  <p>Vue 3 · TypeScript · Vite · Naive UI · UnoCSS · Bun</p>
  <p>
    <a href="https://robotadmin.cn">Live demo</a> ·
    <a href="https://www.tzat.top"><strong>Agile Team docs</strong></a> ·
    <a href="#quick-start">Quick start</a> ·
    <a href="#scene-experiences">Scenarios</a> ·
    <a href="#enterprise-workflows">Workflows</a> ·
    <a href="#architecture-options">Architectures</a> ·
    <a href="#package-ecosystem">Packages</a> ·
    <a href="./README.md">中文</a>
  </p>
  <p>
    <a href="https://github.com/ChenyCHENYU/Robot_Admin/actions/workflows/ci.yml"><img src="https://github.com/ChenyCHENYU/Robot_Admin/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
    <a href="./package.json"><img src="https://img.shields.io/badge/bun-1.5.0-8FB6FF?style=flat-square&amp;logo=bun&amp;logoColor=white" alt="Bun 1.5.0"></a>
    <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-8FB6FF?style=flat-square" alt="MIT License"></a>
    <a href="#capability-map"><img src="https://img.shields.io/badge/demos-59-orange?style=flat-square" alt="59 demo pages"></a>
    <a href="https://github.com/ChenyCHENYU/Robot_Admin"><img src="https://img.shields.io/github/stars/ChenyCHENYU/Robot_Admin?style=flat-square&amp;label=Star" alt="GitHub Stars"></a>
  </p>
</div>

## Project scope

**Robot Admin** is a Vue 3 foundation for enterprise PC web applications and a working integration of independent components and plugins. Pages define business models, fields, APIs and permissions; packages implement rendering, validation, loading, cancellation and interaction.

The SPA mainline **v2.7.0** includes company-context authentication, system governance, enterprise messaging, project analysis and usage statistics. SPA, Monorepo, Module Federation and MicroApp are maintained in separate branches.

| Area        | Available today                                                                                      |
| ----------- | ---------------------------------------------------------------------------------------------------- |
| Ecosystem   | 78 business components, 11 directives; 8 runtime `@robot-admin/*` packages and 1 Git tooling package |
| Examples    | 59 demo pages covering forms, search, selection, grids, reports, trees, workflows, files and media   |
| Engineering | Types, dual lint, logic/component tests, bundle budgets, browser regression and build identity       |

**[Agile Team docs](https://www.tzat.top)** (Chinese) · [UI components](https://www.tzat.top/robot/components/preface) · [MachTable for Vue](https://www.tzat.top/mach/table-vue) · [MachReport for Vue](https://www.tzat.top/mach/report-vue) · [Report exports](https://www.tzat.top/mach/report-export)

## Quick start

Requires **Node.js ≥22.18.0** and **Bun ≥1.4.2**. CI uses **Bun 1.5.0**. [package.json](./package.json) declares dependency ranges; [bun.lock](./bun.lock) pins the actual installation.

```bash
git clone https://github.com/ChenyCHENYU/Robot_Admin.git
cd Robot_Admin
bun install --frozen-lockfile
bun run dev
```

Open **http://localhost:1988/**. A code mirror is available on [Gitee](https://gitee.com/ycyplus163/Robot_Admin).

| Local experience     | Details                                                                                                                                                     |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Administrator        | `CHENY / 123456`; complete the verification shown on the login page                                                                                         |
| Company selection    | Verify credentials first; activate an authorized company using the short-lived ticket. Single-company accounts enter directly; switch companies after login |
| Permission scenarios | `STAFF` demonstrates one company; `NOACCESS` demonstrates no authorized company. Mock accepts any nonempty password                                         |
| Network access       | `bun run dev` listens on localhost; `bun run dev --host` enables LAN access                                                                                 |

Development enables Mock by default. The public demo uses an explicit `demo` deployment profile. Real applications use `application + remote` and a backend, as described in [Business integration](#business-integration).

## Capability map

### Components and data interaction

| Capability              | Implemented behavior                                                                                                                                                         | Start here                                                         |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Forms and dialogs       | Dynamic fields/rules, dependencies, grid/step/dynamic layouts; async validation, submission locks, cancellation and draft protection; compact density with complete feedback | [Form configuration](./docs/README.md#表单配置)                    |
| Search                  | Configurable 3/4-column tracks, container adaptation, expand/collapse, history, field settings, fixed conditions and a shared search/reset query callback                    | [Search and selection](./docs/README.md#搜索与选择) (Chinese)      |
| Dates and options       | Dates, times, ranges, dependent constraints, remote options and free-text suggestions; multiple tags, long-label overflow and explicit clearing                              | [Demo entries](#demo-routes)                                       |
| Entity selection        | Find customers by code, name or region. Tabs share the query and keep separate page numbers.                                                                                 | [Customer selection](./src/views/demo/09-form-search/index.vue)    |
| Business tables         | `C_Table`: configured columns, CRUD editors, tree/expanded rows, native paging, row numbers, status tags, content sizing and row actions                                     | [Choosing a grid](#choosing-a-grid)                                |
| Dense data grids        | MachTable: virtualization, pinning, editing, merges, selection, paste, row ordering, import validation and complete snapshot output                                          | [MachTable scenarios](./docs/README.md#machtable-场景) (Chinese)   |
| Paginated reports       | MachReport groups orders by region, calculates subtotals and totals, and supports page previews, printing and Excel or PDF export.                                           | [Report example](./src/views/demo/59-mach-report/index.vue)        |
| Dictionaries and enums  | Remote loading, deduplicated cache, typed values, distinct empty/error states and local retries; shared labels across forms, search, tables and details                      | [Dictionary integration](./docs/README.md#字典接入)                |
| Editing and workflows   | Code, Markdown, rich text, Cron previews, formula evaluation, diagrams and configurable workflow nodes                                                                       | [Workflow example](./src/views/demo/28-work-flow-editor/index.vue) |
| Files and visualization | Excel/CSV/ZIP, upload/download, previews, printing, signatures, crop, audio/video, calendars, timelines, Gantt and charts                                                    | [Live demo](https://robotadmin.cn)                                 |

### Identity, workspace and observability

| Domain                     | Current implementation                                                                                                                                        |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Company sessions           | Activate an authorized company after verifying credentials; primary/additional memberships, company roles and company switching                               |
| Permissions and governance | Users, roles, menus, dictionaries, dynamic routes, button permissions and temporary role grants; writes follow backend capability and revision checks         |
| Workspace                  | 6 layouts, light/dark/system mode, tabs, page caching, theme settings and feature tours                                                                       |
| Notifications              | Shared inbox, todos, templates, dispatches, audit and preferences; [local demo and remote contract](./docs/README.md#企业消息)                                |
| Engineering and usage      | Current repository/build analysis, loading timeline, navigation PV, feature actions and duration percentiles; [metric definitions](./docs/README.md#工程观测) |

Company switching clears old permissions, routes, tabs and cached pages. Identity generations reject stale requests. Remote governance writes follow the capability API; a frontend field-permission or data-scope demonstration does not establish backend write support. See [authentication](./docs/README.md#企业认证) and [production integration](./docs/README.md#生产接入).

## Scene experiences

### Demo routes

| Scenario        | Route                                                          | What to inspect                                                                                                       |
| --------------- | -------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Forms / search  | `/#/demo/form-manage/form` · `/#/demo/form-manage/form-search` | Layouts, density, dynamic rules, folding, history, multiple selections and boolean values                             |
| Dates / times   | `/#/demo/date` · `/#/demo/time`                                | Single/range/formatted values, constraints and standalone/composed use                                                |
| Trees / panes   | `/#/demo/tree` · `/#/demo/split-pane`                          | Controlled selection, virtual tree, retryable local lazy loading, nested grids and independent scroll                 |
| List reordering | `/#/preview/draggable`                                         | Pointer dragging, keyboard reordering, locked rows, and model updates                                                 |
| Super Table     | `/#/demo/table-manage/table`                                   | Modal/row/cell/mixed editing, density, paging, row numbers and enum labels                                            |
| MachTable       | `/#/demo/table-manage/mach-table`                              | CRUD, cell/row editing, data workbench, tree rows, ordering, import validation and a logical ten-million-row viewport |
| MachReport      | `/#/demo/table-manage/mach-report`                             | Region filters, subtotals, grand total, selection totals, progress bars, printing and Excel or PDF export             |
| Workflow        | `/#/editor/work-flow-editor`                                   | Nodes, approval modes, conditions, read-only preview, local drafts and export                                         |

The demo directory contains **59 demo pages + 8 form layouts + 4 embedded components (71 index.vue files)**. See the [current integration guide](./docs/README.md#组件接入) (Chinese) for further entries and composition examples.

MachTable ordering supports multi-item drag, keyboard movement, undo/redo and simulated save failure/version conflicts. Import validation previews normalized values and row problems before committing. The large-data viewport generates logical data in blocks of 200 rows and caches at most 8 blocks; it does not allocate a ten-million-row array.

In the MachTable demo's default CRUD view, hover over or focus the order amount and fulfillment progress headers to see their descriptions.

In the MachReport [regional statement](./src/views/demo/59-mach-report/index.vue), filter by region and select a few order amounts to check their sum. Then print or export to Excel or PDF. Both demos start with the same [sample orders](./src/views/demo/57-mach-table/data.ts). Edits in MachTable leave the report unchanged. See the [report template](./src/views/demo/59-mach-report/data.ts) for its fields and layout.

### Page previews

|                          [MachTable · Order ledger](https://www.tzat.top/mach/table-vue)                          |                         [MachReport · Regional statement](https://www.tzat.top/mach/report-vue)                          |
| :---------------------------------------------------------------------------------------------------------------: | :----------------------------------------------------------------------------------------------------------------------: |
| [![Order editing, filtering and pagination in MachTable](docs/assets/mach-table.png)](docs/assets/mach-table.png) | [![Region groups, subtotals and order progress in MachReport](docs/assets/mach-report.png)](docs/assets/mach-report.png) |

<details>
<summary>Home and dark engineering analysis</summary>

|                                         Workspace · light                                          |                                       Engineering analysis · dark                                        |
| :------------------------------------------------------------------------------------------------: | :------------------------------------------------------------------------------------------------------: |
| [![Robot Admin light workspace](docs/assets/workspace-light.png)](docs/assets/workspace-light.png) | [![Robot Admin dark engineering analysis](docs/assets/analysis-dark.png)](docs/assets/analysis-dark.png) |

</details>

Screenshots show a local demo build. Features on the live site depend on the deployed version.

## Enterprise workflows

Sign in and open **Business workflows** to explore [six workspaces](./src/views/production-sales/) and [eight manufacturing examples](./src/views/production-sales/manufacturing/). The examples use fictional companies, plants and shipping details. Click a screenshot to try a local data preview without signing in.

- **Trace a production run.** Select a released plan, open the corresponding heat record, and check the process timeline.
- **Print the data you reviewed.** In the shipping summary, choose grouping fields, inspect the underlying tasks, and preview the report. The inspection matrix uses the same snapshot for paginated printing and Excel and CSV downloads, preserving the distinction between a zero and a missing sample.

|                                                         Production scheduling                                                          |                                                                Order management                                                                |
| :------------------------------------------------------------------------------------------------------------------------------------: | :--------------------------------------------------------------------------------------------------------------------------------------------: |
| [![Production scheduling](docs/assets/business-production-plan.png)](https://robotadmin.cn/#/preview/production-sales/production-plan) |          [![Order management](docs/assets/business-sales-orders.png)](https://robotadmin.cn/#/preview/production-sales/sales-orders)           |
|                                                        **Shipment scheduling**                                                         |                                                         **Quality inspection matrix**                                                          |
|         [![Shipment scheduling](docs/assets/business-shipping.png)](https://robotadmin.cn/#/preview/production-sales/shipping)         | [![Quality inspection matrix](docs/assets/business-production-matrix.png)](https://robotadmin.cn/#/preview/production-sales/production-matrix) |

## Choosing a grid

| Use case                                    | Entry                                    | Page-owned inputs                                                                   |
| ------------------------------------------- | ---------------------------------------- | ----------------------------------------------------------------------------------- |
| Business lists, CRUD, tree/expanded rows    | `C_Table`                                | `columns` + `data`, with optional `config` or `crud`                                |
| Large data, wide tables and dense editors   | MachTable; omitted `preset` means `list` | `column-defs` + `row-data` or a public data source                                  |
| Details and multiple small read-only tables | MachTable `preset="detail"`              | Columns and rows; plain headers and bounded auto-height without repeated tool flags |

```vue
<C_Table :columns="columns" :data="rows" />
<MachTable :column-defs="columnDefs" :row-data="rows" />
<MachTable
  preset="detail"
  :column-defs="detailColumns"
  :row-data="detailRows"
/>
```

These fragments use the project's installed auto-imports and asynchronous grid plugin. Each grid keeps its own column protocol and pager. Row numbers and centered text/numbers are defaults; `pagination` and `row-number` can be disabled explicitly. The `detail` preset already provides its own defaults.

- **Sizing:** automatic business columns measure complete headers and bounded display values, then share spare width proportionally. Utility columns stay compact. A resize changes only its target and protects header text/controls; body overflow remains independently readable. Saving a width preserves the original presentation policy.
- **Height and appearance:** full lists scroll within the workspace; short details shrink to content and larger bodies scroll within their limit. Each grid retains its own themes and empty state. Status tags, ordinary enums and important numeric values have separate configurable presentation.
- **Compact defaults:** MachTable `size: 'compact'` uses 30px body rows and a 34px header; explicit `rowHeight/headerHeight` take precedence. `C_Table` receives `density: 'compact'`, with row height expanding for buttons, editors and content; local density and control sizes remain configurable. Primary button text/icons and checked Checkbox marks default to white in light and dark themes. A nested `NConfigProvider` can override the foreground on solid fills with `createComponentTheme({ onSolid })`.
- **Dynamic data:** the API boundary maps each grid's public column definition. The remote example commits columns and rows as one result and rejects stale responses; dictionary changes refresh display without refetching business data.
- **Cross-page selection:** after selecting all matching query results, MachTable `selectedRows` contains selected row snapshots from only the last accepted page. Send the query and `selectionState` for cross-page batch actions; excluded IDs remain effective across pages.
- **Personal preferences:** grids with `persistKey/persistence` enabled are scoped by tenant, company, user and table. Incomplete identity disables storage. C_Table receives one application scope getter; MachTable captures its key during setup, with identity changes rebuilding the layout owner. B starts with defaults if it has no settings; A's queued writes and restored preferences remain A's. Try this in the MachTable demo.

Dynamic reports include a stable report/column-scheme ID in the preference key. The owner/key controls preference storage; selection belongs to the query and row identity, while dirty state belongs to the edit draft. Changing a preference key does not automatically clear selection or unsaved edits. Pages still own selection resets and draft protection at their business boundaries.

Shared appearance lives in [MachTable config](./src/config/mach-table.ts) and the [component plugin](./src/plugins/naive-ui-plugin.ts). See [composition examples](./docs/README.md#组件接入) (Chinese) for forms, search, dictionaries and tables.

## Architecture options

Choose by **collaboration model and deployment boundaries**. Each architecture lives in a separate branch with its own configuration, entry points and verification commands.

| Architecture          | Current structure                                                                              | Best suited to                                                         | Code and integration                                                                                                                                                                   |
| --------------------- | ---------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **SPA**               | Current mainline: one application, dynamic permission routes and independent npm packages      | A single admin system, a team template or an initial business delivery | [`main`](https://github.com/ChenyCHENYU/Robot_Admin/tree/main) · this document                                                                                                         |
| **Monorepo**          | Bun Workspaces, `admin-internal` / `admin-saas` applications and shared configuration packages | Multiple products maintained together and built or deployed separately | [`monorepo`](https://github.com/ChenyCHENYU/Robot_Admin/tree/monorepo) · [upgrade guide](https://github.com/ChenyCHENYU/Robot_Admin/blob/monorepo/docs/MONOREPO_UPGRADE.md)            |
| **Module Federation** | Separate `remoteEntry.js` artifact, Vue bridge, logistics consumer and integration checks      | Runtime consumption of remote modules and separate releases            | [`module-federation`](https://github.com/ChenyCHENYU/Robot_Admin/tree/module-federation) · [branch guide](https://github.com/ChenyCHENYU/Robot_Admin/blob/module-federation/README.md) |
| **MicroApp**          | Portal, independent applications, iframe sandbox, theme and context communication              | Existing systems behind a portal and independently maintained teams    | [`micro-app`](https://github.com/ChenyCHENYU/Robot_Admin/tree/micro-app) · [upgrade guide](https://github.com/ChenyCHENYU/Robot_Admin/blob/micro-app/docs/MICRO_APP_UPGRADE.md)        |

Versions and capabilities follow each branch's manifests. Switching architecture requires its integration and acceptance process. The Monorepo SaaS application is currently an architecture demonstration shell. The `systemApp / public / template` platform split is a [future plan](./docs/README.md#架构分支), distinct from the existing Module Federation branch.

## Package ecosystem

Independent packages expose public APIs; the application composes them through configuration and domain controllers. Dictionaries provide ordinary options and formatters to the application. Forms and grids do not recognize dictionary instances or business dictionary codes.

```mermaid
flowchart TB
    App[Robot Admin · Pages and domain controllers]
    App --> UI[Business UI · Forms / Search / Selection / Editors]
    App --> Grid[MachTable · Grid and Vue adapter]
    App --> Report[MachReport · Templates and paginated output]
    App --> Dictionary[Independent dictionaries · Enums / Loading / Cache / Labels]
    App --> Runtime[Requests / Layout / Theme / Directives / Files]
    UI --> Validation[Validation core and framework adapters]
```

These are **the versions pinned by this application**. Full APIs and upstream capabilities follow each package's documentation.

Pages bind public props to business data and reuse package types when extracting configuration. Search reset shares the query callback. Components handle nested table selection, list reordering, and editor lifecycle. See the [integration guide](./docs/README.md#组件接入) for examples.

| Package                                                                                              | Pinned version | Core capabilities                                                                       | Application responsibility                                        |
| ---------------------------------------------------------------------------------------------------- | -------------- | --------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| [`@robot-admin/naive-ui-components`](https://www.npmjs.com/package/@robot-admin/naive-ui-components) | `0.43.10`      | 78 business components, subpath imports, auto-import Resolver and independent styles    | Forms, tables, menus, editors and shared feedback                 |
| [`@agile-team/mach-table-vue`](https://www.npmjs.com/package/@agile-team/mach-table-vue)             | `0.42.19`      | Virtual scrolling, editing, tree data and batch validation                              | Order management and high-density data entry                      |
| [`@agile-team/mach-report`](https://www.npmjs.com/package/@agile-team/mach-report)                   | `2.30.4`       | Template layout, pagination and export                                                  | Report preview via the `/vue` entry point                         |
| [`@robot-admin/dictionary`](https://www.npmjs.com/package/@robot-admin/dictionary)                   | `0.6.1`        | Static enums, resilient remote dictionaries, scoped cache and detail field bindings     | Shared translation for forms, search, details and both grids      |
| [`@robot-admin/request-core`](https://www.npmjs.com/package/@robot-admin/request-core)               | `0.7.0`        | Instance-based request orchestration, auth recovery, cancellation and Headless CRUD     | Typed APIs, session consistency, list and editor state            |
| [`@robot-admin/form-validate`](https://www.npmjs.com/package/@robot-admin/form-validate)             | `3.5.0`        | Core rules, composition, batch validation, Naive UI / Element Plus adapters             | Integrated into `C_Form`; configure rules directly                |
| [`@robot-admin/layout`](https://www.npmjs.com/package/@robot-admin/layout)                           | `3.3.5`        | 6 layouts, framework-independent settings protocol, Vue Headless and Naive entry points | Host-owned menus, routes and slots; package-owned layout behavior |
| [`@robot-admin/theme`](https://www.npmjs.com/package/@robot-admin/theme)                             | `0.6.1`        | Theme core, Vue state, Naive UI adapter, light / dark / system                          | Shared component appearance and theme state                       |
| [`@robot-admin/directives`](https://www.npmjs.com/package/@robot-admin/directives)                   | `2.1.0`        | 11 directives for permissions, copy, drag, debounce, throttle and more                  | Declarative interactions with unmount cleanup                     |
| [`@robot-admin/file-utils`](https://www.npmjs.com/package/@robot-admin/file-utils)                   | `3.1.1`        | Isolated instances, Excel / CSV / ZIP, cancellable chunks and file processing           | Reusable file scenarios with heavy dependencies loaded on demand  |
| [`@robot-admin/git-standards`](https://www.npmjs.com/package/@robot-admin/git-standards)             | `1.0.5`        | Configuration protection and Git engineering standards                                  | Development-time commit conventions and initialization            |

See [MachTable](https://github.com/ChenyCHENYU/MachTable) and [MachReport](https://github.com/ChenyCHENYU/MachReport) for the engine sources. The business components and runtime packages live in [naive-ui-components](https://github.com/ChenyCHENYU/naive-ui-components) and [robot-admin-packages](https://github.com/ChenyCHENYU/robot-admin-packages).

## Engineering and verification

| Mechanism                         | Check and scope                                                                                                                          |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Environment/deployment validation | Validate environment, proxy and deployment purpose; application builds reject Mock and source-package aliases                            |
| Loading and caches                | Route splitting, component subpaths, network/device-aware prefetch and development restarts on dependency changes                        |
| Bundle budgets                    | Entry, preload, CSS, initial total, request count and largest async chunk; `bun run check:bundle`                                        |
| Types and behavior                | Dual lint, style boundaries, type checks, Bun logic tests and mounted Vue components                                                     |
| Browser regression                | Published-package builds, grid interaction, light/dark, narrow/short screens, tag navigation, account/company switching and actual paint |
| Build identity                    | `/build-info.json` records version, environment, deployment profile, commit and build time; [traceability](./docs/README.md#构建身份)    |

```bash
bun run verify                   # Lint, styles, types, logic/components, both build modes, budgets
bunx playwright install chromium  # First browser installation
bun run test:e2e                  # Page regression against built artifacts
```

The [CI configuration](./.github/workflows/ci.yml) includes verification, dependency audit, browser and high-DPI paint checks. Counts and measurements correspond to a specific commit and environment, rather than permanent performance promises. See [observability](./docs/README.md#工程观测).

See [AGENTS.md](./AGENTS.md) for page structure, component reuse and commit conventions. Run `bun run mcp/server.ts` to query component APIs, routes, endpoints and validation presets. [MCP setup](./mcp/use-mcp.md)

## Business integration

### 1. Select deployment and data modes

Configure the untracked `envs/.env.local` or the deployment environment:

```dotenv
VITE_DEPLOYMENT_PROFILE=application
VITE_AUTH_MODE=remote
VITE_DATA_MODE=remote
VITE_API_BASE=/api
# Local proxy only; use a same-origin /api gateway after deployment.
API_PROXY_TARGET=https://your-api.example.com
```

`bun run build` generates the public demo in `dist/`; `bun run build:application` creates application staging acceptance artifacts in `dist/application/`. Remote failures do not fall back to demo data. Configure real APIs and the gateway using the [production baseline](./docs/README.md#生产接入).

### 2. Align session, resource and write contracts

| Area                    | Current Remote contract                                                                                                                                                               |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Multi-company login     | Credentials first; single-company accounts establish a session directly, while multi-company activation uses a short-lived, one-time ticket held only in page memory                  |
| Menus and authorization | Stable `robot-menu:${menuId}` route identity; accounts without home enter their first permitted page, and empty menus show no access. The backend enforces button and data scope      |
| Concurrent writes       | Preserve read-model `revision`; submit `revision/expectedRevision` per resource. Re-read conflicts without silently replacing the expected revision                                   |
| Temporary roles         | Create/revoke by role, window and reason; UTC transport and local display, with revision-aware revocation                                                                             |
| Governance boundary     | Capability-driven writes; data-scope summaries, constraints and audit are currently read-only. Field permissions are not integrated; capability errors keep writes disabled           |
| Personal account        | Remote saves nickname/email/mobile, with explicit `null` clearing contacts. Avatar/bio and security toggles follow current read-only boundaries; password changes use a dedicated API |

See [authentication](./docs/README.md#企业认证) for membership/company activation and `src/api/*contract.ts` for resource fields. When integrating [Robot Cloud](https://github.com/ChenyCHENYU/Robot_Cloud), retain both build identities and gateway responses, and verify conflicts, revoked access, disabled membership and temporary-grant boundaries.

### 3. Add telemetry and deployment

Usage statistics default to local browser samples. Site-wide aggregation requires same-origin collection/query APIs. Vercel Analytics / Speed Insights load only in production when explicitly enabled. [vercel.json](./vercel.json) supplies route fallback and security headers; other platforms follow the [production guide](./docs/README.md#生产接入).

## Internationalization and design

CSS variables and Naive UI providers share light/dark/system state across six layouts. Languages are `zh-cn / en / ja / ko`; Chinese is the source and only the selected external dictionary loads. Ordinary development and production builds do not call translation services.

Generate new terms explicitly with `bun run i18n:generate`, review the language files and commit them. Language switching retains one refresh to synchronize static labels, menus and tabs. See [i18n maintenance](./docs/README.md#国际化维护) and the [design system](./docs/README.md#主题与设计).

## Technology and structure

Exact versions reflect the current lockfile. Declared ranges and the full dependency list remain in `package.json`.

| Layer        | Current technology                                                                      |
| ------------ | --------------------------------------------------------------------------------------- |
| Application  | **Vue 3.5.46** · **TypeScript 5.8.3** · **Pinia 4.1.0** · **Vue Router 5.6.0**          |
| UI           | **Naive UI 2.45.3** · **UnoCSS 66.9.1** · **VueUse 14.4.0**                             |
| Build        | **Vite 8.4.1** · **Bun 1.5.0** · Sass · Auto-import and component Resolver              |
| Data grid    | **MachTable 0.42.19** · Vue adapter                                                     |
| Reports      | **MachReport 2.30.4** · Vue preview component                                           |
| Verification | Oxlint / ESLint · vue-tsc · Bun Test · Vitest / Vue Test Utils / happy-dom · Playwright |

```text
Robot_Admin/
├── src/
│   ├── api/                 # Resource contracts, Mock adapters and remote APIs
│   ├── components/          # Global host components and local business components
│   ├── composables/         # Application logic for login, layouts and caching
│   ├── config/              # Vite, themes, tours and observability
│   ├── constant/            # Shared application constants
│   ├── plugins/             # Request, layout, theme and telemetry initialization
│   ├── router/              # Permission routes and standalone previews
│   ├── stores/              # User, permission, language and settings state
│   ├── styles/              # Global entry and theme variables
│   ├── types/               # Application and domain types
│   ├── utils/               # Sessions, routes, i18n and error handling
│   └── views/               # Home, analytics, system management and examples
├── envs/                    # Environment and deployment profiles
├── lang/                    # Flat per-language dictionaries
├── patches/                 # Pinned i18n plugin adapters
├── scripts/                 # Builds, styles, budgets and branch synchronization
├── tests/                   # Logic, contracts and mounted component tests
├── e2e/                     # Browser regression against production artifacts
├── mcp/                     # Project fact tools
└── docs/                    # Integration, design and maintenance
```

### Common commands

| Goal                                  | Command                                                                  |
| ------------------------------------- | ------------------------------------------------------------------------ |
| Start the dev server                  | `bun run dev`                                                            |
| Type checks                           | `bun run typecheck`                                                      |
| Lint / apply fixes                    | `bun run lint` / `bun run lint:fix`                                      |
| Unit tests / full verification        | `bun run test` / `bun run verify`                                        |
| Production demo / application staging | `bun run build` / `bun run build:application`                            |
| Preview the existing demo build       | `bun run preview`                                                        |
| Conventional commit                   | `bun run commit`                                                         |
| dev / main branch sync                | `bun run deploy` detects the current branch and syncs after confirmation |

Source-package development, isolated caches, port troubleshooting and further commands are covered in the [development guide](./docs/commands.md#联调与排查). Release Please manages application versions and formal changelogs; history lives in [CHANGELOG.md](./CHANGELOG.md).

## Robot ecosystem

One brand spans several delivery platforms, with each project retaining the components, toolchain and integration contracts appropriate to its platform.

| Project                                                           | Scope                                                                 | Relationship to Robot Admin                            |
| ----------------------------------------------------------------- | --------------------------------------------------------------------- | ------------------------------------------------------ |
| **Robot Admin**                                                   | PC enterprise admin, architecture options and package ecosystem       | Web application practice for reusable npm packages     |
| [**Robot H5**](https://github.com/ChenyCHENYU/Robot_H5)           | Vue enterprise mobile applications in browsers and App / PDA WebViews | Mobile business workflows and host device capabilities |
| [**Robot UniApp**](https://github.com/ChenyCHENYU/Robot_uniApp)   | uni-app for H5, WeChat mini programs and App                          | Cross-platform pages and native integrations           |
| [**Robot H5 Core**](https://github.com/ChenyCHENYU/Robot_H5_Core) | Mobile device capabilities and platform adapters                      | Browser and host boundaries used by Robot H5           |
| [**Robot CLI**](https://github.com/ChenyCHENYU/robot-cli)         | Project scaffolding                                                   | Template creation and initialization                   |
| [**Agile Team docs**](https://www.tzat.top)                       | Component, plugin and engineering guides                              | API references and interactive examples                |

The cover uses Robot H5's blue-violet R / robot mark, navy grid and typography. Its SVG source and high-resolution PNG are stored locally for GitHub, Gitee and offline reading.

## Documentation and contribution

| Topic                                  | Entry                                                                                                                                                                                   |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Current capabilities and composition   | [Components, search and grids](./docs/README.md#组件接入) (Chinese)                                                                                                                     |
| Dictionaries, enums and detail labels  | [Dictionary integration](./docs/README.md#字典接入)                                                                                                                                     |
| Forms, validation and async submission | [Form configuration](./docs/README.md#表单配置)                                                                                                                                         |
| Development and maintenance            | [Development](./docs/commands.md#联调与排查) · [Documentation index](./docs/README.md)                                                                                                  |
| Production integration                 | [Baseline](./docs/README.md#生产接入) · [Authentication](./docs/README.md#企业认证) · [Environment](./envs/README.md)                                                                   |
| Metrics, builds and regression         | [Observability](./docs/README.md#工程观测) · [Build identity](./docs/README.md#构建身份) · [Runtime regression](./docs/README.md#运行时回归)                                            |
| Grid business validation               | [Composite grid regression](./docs/README.md#表格业务回归) (Chinese): three browser engines, dynamic columns, resizing, modal validation, tags and account/company preference isolation |
| Design and collaboration               | [Design system](./docs/README.md#主题与设计) · [Contributing](./CONTRIBUTING.md) · [Agent guide](./AGENTS.md)                                                                           |
| History                                | [CHANGELOG](./CHANGELOG.md) · [Releases](https://github.com/ChenyCHENYU/Robot_Admin/releases)                                                                                           |

Include the route, reproduction steps, browser version and build identity when reporting [GitHub Issues](https://github.com/ChenyCHENYU/Robot_Admin/issues). Author: [CHENY](https://github.com/ChenyCHENYU) · [ycyplus@gmail.com](mailto:ycyplus@gmail.com).

Robot Admin uses the [MIT License](./LICENSE). Dependencies carry their own licenses. See the licensing terms for [MachTable](https://github.com/ChenyCHENYU/MachTable/blob/main/LICENSING.md) and [MachReport](https://github.com/ChenyCHENYU/MachReport/blob/main/LICENSING.md). Thanks to the maintainers of Vue, Vite, Naive UI, UnoCSS, Bun and the wider ecosystem.
