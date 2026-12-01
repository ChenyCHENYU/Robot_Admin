<!--
  @Author: ChenYu ycyplus@gmail.com
  @Date: 2026-08-09
  @FilePath: \Robot_Admin\docs\production-readiness.md
  @Description: Robot Admin 生产化优化记录与演进路线
  Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
-->

# Robot Admin 生产化优化与演进路线

> 当前接入基线为 `v2.7.0`。下文带日期的对比数据是历史快照；最新门禁结果以本地命令或 CI 输出为准。

## 当前生产基线

- 架构保持单体 SPA 和既有路由、状态管理边界不变，业务组件通过 npm 正式发布的 `@robot-admin/naive-ui-components` 按需消费，当前版本以 [package.json](../package.json) 和锁文件为准；每个组件样式入口均包含自身组合组件所需样式，不再依赖全量 CSS 兜底。发布构建同时隔离组件工具类、图标和第三方 CSS，详见 [样式隔离与页面体验审查](./style-isolation-audit.md)。
- 核心运行栈采用 `Vue 3.5.42 + Vite 8.2.2 + Pinia 4.0.3 + Vue Router 5.3.1 + VueUse 14.4.0`；Pinia 4 所需的 `@vue/devtools-api` 作为直接依赖锁定，避免依赖传递关系碰巧满足 peer requirement。
- 登录页在空闲阶段预热认证后的布局与首页，提交期间暂停 Spline 渲染但保留当前画面；动态菜单在鼠标进入或键盘聚焦时只预取目标页面，不改变点击行为和路由权限边界。
- 组件运行时统一走 `/C_*` 深层入口，根入口仅允许 `import type`；源码门禁阻止单个页面重新拉入整套组件库依赖图。
- Markdown、Office、Spline、图表和演示页面保持路由级异步加载；代码高亮只注册项目实际使用的语言，不加载完整语言包。
- 本地组件源码模式对 Vue、Naive UI 和 VisActor 等有状态或重量级依赖进行单例解析；正式包构建模块数由 11,222 降至 8,608，最大 VisActor chunk 由 4.16 MiB 降至 2.13 MiB。
- 用户、角色列表采用“仅最新请求生效”的可取消请求控制，组件卸载、快速搜索、筛选和翻页不会被旧响应反向覆盖。
- `useAppTableCrud` 已用于标准订单演示；用户/角色页还包含树筛选、批量操作和独立详情流程，本轮不强行改写为通用 CRUD，以免改变既有交互。后续迁移应先为具体页面补齐契约与浏览器回归，再逐页替换。
- 登录/退出时会同步失效旧账号的菜单、按钮及数据权限请求；迟到的响应不能回写权限快照或注册旧账号路由。旧会话的刷新响应也不能覆盖新会话，旧请求收到的 401 不再用新账号凭据重试。
- 动态菜单外链仅接受 HTTPS 地址或同源路径，弹窗禁用 opener；内嵌页固定使用受限 sandbox，动态路由模块失效只会在一分钟内自动刷新一次。
- 账号、用户、角色、菜单、字典及权限治理页面统一支持 Remote/Mock 数据边界；真实业务的 `application` 生产和预发不允许回退到演示数据，公开站点以显式 `demo` 配置闭环运行。
- 全局 Vue、Promise、资源和脚本错误可上报到同源端点；上报前会去除凭据、个人信息、附加业务数据及 URL 查询参数。
- 导航、门户、About 卡片和页面内标签/折叠交互补齐原生语义、键盘焦点和 ARIA 状态。
- 非演示代码不保留显式 `any` 或通配 `declare module`，跨包布局类型直接消费正式导出。
- 表单验证适配、默认操作按钮和异步提交生命周期由组件库承担，项目直接配置 `options + config`；用法与自定义边界见 [表单配置](./form-configuration.md)。

## 2026-10-14 Robot Cloud 合同配对

本次配对保留原有用户/角色版本变更，并补齐菜单、按钮、字典的编辑、删除、移动与字典启停版本。删除使用查询参数 `expectedRevision`，移动使用请求体 `revision`；缺失/非法版本在客户端即拒绝，旧版本由服务端 CAS 判定，禁止自动读取最新版重试。

动态菜单消费 Cloud 的 `robot-menu:<稳定ID>`，注册前核对名称与页面路径；可保留无名称的布局容器。KeepAlive 包装组件使用对应路由身份，两条相同组件路径的资源不会共享缓存身份。授权变更后重新读取当前会话菜单；没有 `/home` 的合法角色进入首个授权页，空菜单进入 `/401`，不会附送首页或清除合法会话。

临时授权统一为当前公司成员的 `userId + roleId + effectFrom + effectTo + reason`；创建响应为授权 ID，提交后重读分页清单。提前撤回使用该授权的 `expectedRevision`，包括尚未开始的时间窗口。角色成员、临时授权和权限审计清单使用数据库分页；审计可按动作编码/目标对象精确检索，成员搜索按账号/昵称有界查询。全局账号状态 `accountStatus` 只读展示，成员启停只操作当前公司 `status`。用户编辑的部门表示当前公司成员的一个主部门，空选择显式发送 `departmentId: null`，邮箱/手机号清空发送 null；这些字段省略时由后端保留。

`GET /sys/governance-capabilities` 声明真实能力。数据范围为有效角色只读摘要，字段规则和通用约束不提供保存/执行引擎；界面禁用这些保存操作，权限资源目录的写入转到菜单/按钮管理。约束配置与审计只读展示实际字段，不补造操作人昵称、IP 或不存在的关系模型。Mock 同样呈现该能力边界，不能用演示保存推断 Remote 可用。

本人资料Remote仅提交昵称/邮箱/手机号白名单，联系方式显式清空保留null，保存后重读；头像/简介不提供编辑，未知字段在API适配器明确拒绝。认证安全开关Remote只读，保留Mock演示能力与单独的可用改密入口。

验证入口仍为 `bun run verify`。新增真实 Vue Router 与 KeepAlive 身份回归、跨公司成员部门/启停/移出隔离、版本请求和拒绝负例；`e2e/cloud-contract.pw.ts` 使用 application 业务构建与受控 HTTP 响应验证浏览器消费合同。该 HTTP fixture 与演示页面回归均不能替代当前 Cloud 制品的三服务、MySQL 升级、真实权限和并发联调；相应运行证据由 Cloud 发布验收单独记录。

## 2026-10-06 发布安全审核

发布前完整 `verify` 与 Chrome 普通屏/高分屏绘制回归通过，组件库固定消费 npm 正式版本 `0.13.5`。额外执行与 CI 一致的 `bun run security:audit` 时发现 5 项传递依赖告警；已将 `proxy-addr` 更新到 `2.0.8`、`source-map-js` 更新到 `1.2.2`、`postcss-selector-parser` 更新到 `7.1.6`，未改变直接依赖范围，也未引入本地包或源码 alias。

当前仍有两项上游尚未发布修复版本的告警：

- `braces@3.0.3`：[GHSA-vfj7-8cjw-p6xm](https://github.com/advisories/GHSA-vfj7-8cjw-p6xm)，来自 lint-staged、ESLint 配置和 Commitizen 的开发工具链。
- `sprintf-js@1.0.3`：[GHSA-hp3w-g68c-fv3c](https://github.com/advisories/GHSA-hp3w-g68c-fv3c)，来自 Mammoth/argparse 和提交工具链，需要调用方控制格式字符串才能触发公告所述问题。

官方公告和 npm 可用版本均已核对；没有用空版本号、私有补丁包或忽略列表冒充修复。`bun run security:audit` 仍会返回非零，现有 CI 会在此步骤失败；本地功能、类型、构建验证通过与安全审计通过是不同结论。上游发布修复后需要更新锁文件并重新验证。

同步后还核对了 [GitHub 工作流记录](https://github.com/ChenyCHENYU/Robot_Admin/actions/runs/37464002903)：CI 与 Release Please 的 job 未启动，annotation 明确为账号因 billing issue 被锁定，不能将该结果写成远端构建或测试已通过。代码分支推送和 npm 发布不受此次工作流启动限制；账号恢复后仍需重新运行 CI，并处理上述安全审计结果。

## 环境与数据模式

| 环境变量                       | 开发/测试默认    | 业务生产/预发要求 | 公开演示         | 作用                                    |
| ------------------------------ | ---------------- | ----------------- | ---------------- | --------------------------------------- |
| `VITE_DEPLOYMENT_PROFILE`      | `application`    | `application`     | `demo`           | 区分真实业务部署与公开演示              |
| `VITE_AUTH_MODE`               | `mock`           | `remote`          | `mock`           | 登录、刷新令牌和当前用户                |
| `VITE_DATA_MODE`               | `mock`           | `remote`          | `mock`           | 账号与系统管理业务数据                  |
| `VITE_API_BASE`                | `/api`           | `/api` 或网关     | `/api`           | Axios 请求基地址，推荐由部署层同源代理  |
| `VITE_ERROR_REPORT_ENDPOINT`   | 留空             | 按需配置          | 留空             | 同源客户端错误接收地址                  |
| `VITE_CAPTCHA_PROVIDER`        | `puzzle-captcha` | 推荐 `altcha`     | `puzzle-captcha` | 人机验证提供方                          |
| `VITE_CAPTCHA_CHALLENGE_URL`   | 留空             | 同源接口          | 留空             | 签发一次性 ALTCHA 挑战                  |
| `VITE_CAPTCHA_VERIFY_ENDPOINT` | 留空             | 同源接口          | 留空             | 服务端验证 payload 并返回一次性登录令牌 |
| `VITE_MAP_KEY`                 | 留空             | 按需配置          | 留空             | 高德 Web 端 JS API Key                  |
| `VITE_AMAP_SERVICE_HOST`       | 留空             | 同源代理          | 留空             | 高德安全代理，须以 `/_AMapService` 结尾 |
| `VITE_ROUTE_IDLE_PREFETCH`     | `true`           | `true`            | `true`           | 登录后网络感知的空闲路由预热            |
| `VITE_ANALYTICS_ENABLED`       | `false`          | 按需开启          | 按需开启         | Vercel Analytics 与 Speed Insights      |

Vite 启动阶段会校验枚举、布尔值、端口、部署用途、远端 API 和错误上报地址。`application` 的生产或预发若配置 Mock、示例 API 或跨域错误上报端点会直接终止构建；`demo` 仅显式允许闭环 Mock，不会改变真实业务部署的规则。本机密钥只放在 Git 已忽略的 `envs/.env.local` 或 CI Secret。

验证码默认继续使用本地拼图演示，不影响现有登录。真实国内部署可选择 MIT 开源、无调用额度的自托管 ALTCHA：组件仅在启用后懒加载；挑战和验签端点必须同源，后端必须签发短时一次性挑战、验证 PoW payload、防重放并限流，再返回绑定当前会话/登录请求的一次性 token。当前仓库不包含后端，未配置两个端点时不会开启 ALTCHA，也不会把客户端结果标记为安全验证。

## 后端接口契约

页面只依赖 `src/api/` 的契约，不直接判断运行模式。远端模式当前需要实现以下业务端点；通用响应兼容 `code: 0 | 200 | '0' | '200'`、`message` 和 `msg`。

| 业务域    | 方法与路径                                                                                                                                                                     |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 认证      | 以 `src/api/auth.contract.ts` 为准；ALTCHA 另需 `GET /api/auth/captcha/challenge` 与 `POST /api/auth/captcha/verify`（请求 `{ payload }`，响应 `{ valid, token?, message? }`） |
| 当前账号  | `GET/PUT /account/profile`、`PUT /account/password`、`GET /account/login-records`、`GET /account/activity-logs`                                                                |
| 安全设置  | `GET /account/security-settings`；Cloud 只读展示认证能力，Remote开关已禁用且不会发送不存在的PUT；Mock开关仅作演示                                                              |
| 用户/角色 | `GET/POST/PUT/DELETE /sys/users`、`GET/POST/PUT/DELETE /sys/roles`                                                                                                             |
| 菜单/字典 | `GET/POST/PUT/DELETE /sys/menus`、`PUT /sys/menus/:id/move`、`GET/POST/PUT/DELETE /sys/menu-buttons`、`GET /sys/menus/:id/buttons`、`GET/POST/PUT/DELETE /sys/dictionaries`    |
| 权限      | `GET /sys/permissions`、`GET /sys/data-permissions`（只读摘要，目录写入经菜单/按钮；数据范围和字段规则不提供保存）                                                             |
| 权限治理  | `GET/POST /sys/temp-authorizations`、`PUT /sys/temp-authorizations/:id/revoke`、`GET /sys/permission-constraints`                                                              |
| 权限审计  | `GET /sys/permission-audit-logs/page`（动作、目标与时间筛选，稳定分页）                                                                                                        |

刷新令牌的长期生产方案仍应由后端放入 `HttpOnly`、`Secure`、`SameSite` Cookie；前端只持有短时 access token。
当前远端接口仍要求返回 `refreshToken`，并由浏览器存储以兼容现有后端契约。只改前端存储会使刷新和重新登录失效，因此这项风险**尚未闭环**：后端提供 Cookie 刷新接口后，应同步调整 `src/api/auth.contract.ts`、`src/plugins/request-core.ts` 与会话持久化逻辑，再做跨站请求、续期、退出和多标签回归。

### 订单工作台只读接入

业务部署授权 `/production-sales/remote-workbench` 菜单后，页面通过现有同源 API 网关查询订单。公开预览继续提供独立演示。服务需实现下面两条 GET 接口，并在服务端从当前会话校验公司和订单权限。

| 接口（网关路径）                              | 查询参数                                                  | `data` 内容                                                                                      |
| --------------------------------------------- | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `/api/production-sales/orders`                | `page`, `pageSize`, `keyword`, `status`, `urgent`, `sort` | `{ records, total }`，订单字段见 `RemoteOrder`                                                   |
| `/api/production-sales/orders/:orderId/lines` | `page`, `pageSize`, `variant`, `sort`                     | `{ records, total, variant, fields }`，明细行带 `orderId`，`fields` 为 `{ key, title, kind? }[]` |

响应沿用 `{ code: 0, data }`。分页从 1 开始，`total` 为筛选后总数，`id` 为跨页稳定的字符串。`sort` 是 JSON 数组，例如 `[{"colId":"delivery","direction":"asc"}]`，服务端按允许的列处理并用业务键稳定排序。状态使用 `0` 待下达、`1` 执行中、`2` 已完成，`urgent` 为布尔值。`variant` 为 `delivery` 或 `quality`，同一次响应返回对应列和明细，即使该页为空。字段定义见 [订单 API 类型](../src/views/production-sales/remote-workbench/api.ts)。

订单合同浏览器用例覆盖网关路径、分页、切换订单及过时响应。部署后用有权限的预发账号复验该场景，再验证换公司后的权限隔离。仓库内 Robot Cloud 暂未提供这两条订单接口。

## 安全策略

Vercel 配置启用 CSP、HSTS、`nosniff`、严格来源策略、权限策略和静态资源缓存。首页主题及加载动画逻辑已经迁移到同源外部脚本，`script-src` 不再允许 `unsafe-inline` 或 `unsafe-eval`，仅为可选高德地图放行 `https://webapi.amap.com`；定位权限只授予同源页面。`style-src 'unsafe-inline'` 暂时保留，因为 Naive UI 会在运行时注入组件样式。

高德 2021-12-02 后签发的 Key 必须使用安全配置。生产环境通过 `VITE_AMAP_SERVICE_HOST=/_AMapService` 接入后端/Nginx 同源代理，安全密钥只保留在服务端；页面中的明文 `securityJsCode` 输入仅用于本地调试，不持久化。

Spline 的传递依赖 Lottie 源码包含 `eval` 警告，但生产压缩产物中未包含直接 `eval`/`new Function`，因此 `script-src` 仍不开放普通 JavaScript 的 `unsafe-eval`。Spline 运行时会编译 WebAssembly，需精确允许 `wasm-unsafe-eval`；它不放开 JavaScript 的 `eval`。场景内嵌视频使用 `data:` URL，因此仅在 `media-src` 中允许 `data:`，不会放开脚本来源。外部 iframe 已按内置菜单限定来源，新增内嵌站点需要同步调整 `vercel.json` 的 `frame-src`。图片和音视频组件支持用户输入 HTTPS 资源地址，因此演示站的 `img-src`/`media-src` 保留 HTTPS；这属于内容来源的产品边界，不授予脚本执行权限。纯内网部署应接入自己的文件服务并将这两项改为实际域名。

## 构建验收与预算

2026-09-10 同一生产构建口径的历史对比：

| 指标                | 优化前     | 优化后     | 变化     | 当前预算               |
| ------------------- | ---------- | ---------- | -------- | ---------------------- |
| 入口 JS             | 423.76 KiB | 297.21 KiB | -29.9%   | ≤ 450 KiB              |
| module preload      | 582.06 KiB | 484.38 KiB | -16.8%   | 650 KiB + 入口剩余额度 |
| 首屏 CSS            | 276.17 KiB | 285.40 KiB | +3.3%    | ≤ 300 KiB              |
| 首屏资源合计        | 1.25 MiB   | 1.04 MiB   | -16.8%   | ≤ 1.42 MiB             |
| module preload 数量 | 83         | 64         | -19      | ≤ 91                   |
| 最大异步 chunk      | —          | 2.13 MiB   | 路由隔离 | ≤ 4.88 MiB             |

2026-10-01 演示生产构建实测：入口 306.60 KiB、预加载 488.85 KiB / 64 个、首屏 CSS 290.60 KiB、首屏合计 1086.04 KiB、最大异步块 2122.31 KiB；均在上述预算内。数值会随锁文件和构建器变化，以 `bun run check:bundle` 的最新输出为准。

`bun run verify` 执行 Oxlint、ESLint、样式边界、TypeScript、单元与组件测试，随后构建演示和业务预发产物并运行 `bun run check:bundle demo application`。预算分别解析 `dist/index.html` 和 `dist/application/index.html` 引用的资源，任一产物超限即失败。单独运行 `bun run check:bundle` 检查演示产物。CI 另外执行 `bun run security:audit` 与 `bun run test:e2e`，Playwright 使用两套产物验证演示登录、真实业务无预填凭据、认证壳层、地图和退出登录。首次本地运行浏览器回归时执行 `bunx playwright install chromium`。`dist/application` 和测试产物均不入库。Spline、Office 和 VTable 等大模块由对应路由加载。

本轮锁文件依赖审计报告 0 个漏洞（检查 1182 个包）；对 `@xmldom/xmldom`、`fast-uri`、`ip-address` 和 `brace-expansion` 的补丁升级只改变依赖解析，不修改插件架构。若本机审计进程偶发未退出，应以实际退出码为准，不要只看已打印的结果。

`v2.6.0` 发布前全量 65 项单元测试与 27 项浏览器测试通过。历史依赖缓存稳定后的 `dev:components` 热启动实测为 2.669 秒。锁文件变化后的首次启动会执行一次 Vite 依赖预构建，历史实测为 6.596 秒，不作为持续启动基线。

本轮事故的影响范围、根因、修复清单和验证证据见 [2026-09-09 生产就绪优化回归事故报告](./incident-reports/2026-09-09-production-readiness-regression.md)。

## 尚需后端或基础设施配合

1. 在接入真实后端的部署环境扩展 Playwright 回归，覆盖远端登录、动态菜单与权限按钮、主题、错误页和多账号切换；本轮本地 Mock/无后端浏览器冒烟不能替代该集成验收。
2. 用 OpenAPI 生成请求类型并在 CI 检查契约漂移，替代目前的手写远端接口类型。
3. 将错误端点接入正式可观测平台，配置采样、聚合、告警、Source Map 私有上传和版本关联。
4. 建立 Web Vitals 真实用户基线，再按设备、网络和路由设定性能 SLO；当前体积预算只解决静态回归。
5. 若不需要 3D、Office、甘特图等演示能力，可在业务发行版删除对应路由和依赖，进一步缩小完整产物与供应链面。

## 2026-10-15 当前制品本地验收

完整 `bun run verify`、175项单测、31项Vue测试及23项浏览器HTTP fixture通过。当前 application 构建与Cloud四个不可变JAR绑定的真实浏览器114项检查通过：公司2票据激活、账号资料null清空/服务端重读/恢复、安全只读、活动记录、治理能力以及随机自有成员/角色的临授UI创建与版本撤回。finally资料恢复、授权撤回、成员/角色精确清理与登出均成功。Cloud另完成用户/角色命令19项、旧权限缓存回填18项、MySQL20项和双实例故障15项。

详细规模、制品SHA和生产边界见[Cloud验收记录](https://github.com/ChenyCHENYU/Robot_Cloud/blob/main/docs/verification-2026-10-15.md)。本地拼图仅作演示，ALTCHA、生产HA、部署容量、Nacos及恢复目标按目标环境验收；本轮没有部署生产。
