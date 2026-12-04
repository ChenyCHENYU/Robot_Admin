<!--
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-10-08
 * @FilePath: \Robot_Admin\docs\README.md
 * @Description: Robot Admin 接入、维护与设计文档索引
 * Copyright (c) 2026 by CHENY, All Rights Reserved.
-->

# Robot Admin 文档

版本、命令与直接依赖以根目录 package.json 和 bun.lock 为准。带日期的审查和性能对比是当时的快照；计划文档不代表能力已经上线。

| 需要了解什么                   | 文档                                              |
| ------------------------------ | ------------------------------------------------- |
| 当前组件、搜索、表格与产销组合 | [组件与业务工作区](./core-components.md)          |
| 独立字典、枚举与字段翻译       | [字典接入](./dictionaries.md)                     |
| 运行时浏览器回归与边界         | [运行时回归](./runtime-regression.md)             |
| 表格复合操作与账号/公司隔离    | [三浏览器表格回归](./table-regression.md)         |
| 开发命令、源码联调与排查       | [开发环境](./development.md)                      |
| 语言词典、离线编译与生成       | [国际化维护](./internationalization.md)           |
| 生产配置、接口与未闭环风险     | [生产接入基线](./production-readiness.md)         |
| 登录、公司归属与租户上下文     | [企业认证契约](./enterprise-auth.md)              |
| 消息、待办、模拟投递与远端协议 | [企业消息中心](./enterprise-notifications.md)     |
| 表单精简配置与验证职责         | [表单配置](./form-configuration.md)               |
| 样式隔离与全页面验收           | [样式隔离审查](./style-isolation-audit.md)        |
| 页面场景和体验设计             | [演示页审查](./demo-page-review.md)               |
| 真实访问与性能数据的范围       | [观测说明](./observability.md)                    |
| 线上产物的版本和构建身份       | [构建身份](./build-identity.md)                   |
| 分析报告核对及整改证据         | [2026-10-08 项目审查](./audit-2026-10-08.md)      |
| 关于页及复扫报告逐项核对       | [2026-10-08 复核](./audit-followup-2026-10-08.md) |
| 主题、颜色、动画与设计风格     | [设计系统](./design-system/README.md)             |
| 模块联邦的平台演进方向         | [平台计划](./module-federation-platform-plan.md)  |

## 组件接入

模板中的 `C_*` 由 Resolver 按需加载。页面可从 `@robot-admin/naive-ui-components/workflows` 一次导入操作组、表单配置、本地选择器数据源、查询序列化和弹窗编辑器。需要多个组件的纯类型时，从包根用一条 `import type` 引入。

让已有模型或保存回调提供类型上下文。独立声明的配置可以用 `satisfies` 保留字段检查。示例见 [表单配置](./form-configuration.md)、[操作组](../src/views/demo/40-action-bar/useActionBarDemos.ts)与[多列表格选择](../src/views/demo/09-form-search/tabbedQuery.ts)。
