/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2025-03-30 17:45:29
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2026-09-02
 * @FilePath: \Robot_Admin\src\main.ts
 * @Description: 根入口文件
 * Copyright (c) 2025 by CHENY, All Rights Reserved 😎.
 */

import '../lang/index.js'
import './utils/plugins/i18n-route.ts' // 🌐 扩展路由翻译

import './assets/css/main.css'
import '@/styles/index.scss'
import '@robot-admin/theme/naive/styles' // 三套设计风格，按 data-design-style 自动隔离
import 'virtual:uno.css'
// vue-flow 样式已移至使用页面按需加载（28-work-flow-editor）
import '@/router/permission'
import App from './App.vue'
import router from './router'
import { createDirectives } from '@robot-admin/directives'
import { setupStore } from '@/plugins/store'
import { setupNaiveUI } from '@/plugins/naive-ui-plugin'
import { message } from '@/plugins/discrete'
import { setupAnalytics } from '@/plugins/analytics'
import { setupObservability } from '@/plugins/observability'
import { setupRequestCore } from '@/plugins/request-core'
import { setupDictionaries } from '@/plugins/dictionary'
import AsyncMachReportPlugin from '@agile-team/mach-report/vue/async'
import machReportConfig, { MachReportPreview } from '@/config/mach-report'
import { setupMachTable } from '@/plugins/mach-table'
import { setupLayoutSystem } from '@/plugins/layout'
import { setupThemeSystem } from '@/plugins/theme'
import { removeLoading, showStartupError } from '@/plugins/loading'
import { claimChunkRecovery, isChunkLoadError } from '@/router/chunkRecovery'
import { isDynamicRouterReady } from '@/router/dynamicRouter'
import { setupRoutePrefetch } from '@/router/routePrefetch'
import { setupHighlight } from '@/plugins/highlight'
// ✅ 移除 app.use(NaiveUIComponents)，由 RobotNaiveUiResolver 按需解析
import { setupGlobalErrorHandler } from '@/utils/errorHandler'

/**
 * @description: 应用启动入口
 * @return {*}
 */
async function bootstrap() {
  performance.mark('robot:bootstrap-start')

  // 第一阶段：创建Vue实例
  const app = createApp(App)

  // 关键：全局错误处理必须最先设置，确保捕获所有错误
  setupGlobalErrorHandler(app)

  // ✅ C_ 组件由 RobotNaiveUiResolver 按需自动解析，无需全局注册

  // 第二阶段：Vue相关插件（使用统一的插件化配置）
  setupStore(app) // 配置 Pinia（包含持久化插件）
  // Pinia 与请求核心必须先于 Router，避免初始导航守卫访问未初始化依赖
  setupRequestCore(app) // 配置 Request Core（axios + 拦截器）
  setupDictionaries(app) // 字典只读消费按需加载，与身份和公司隔离
  // 先创建带应用默认值的设置实例，避免观测插件提前初始化同名 Pinia Store。
  setupLayoutSystem(app)
  setupThemeSystem(app) // 初始化主题 Store、DOM 属性和生命周期
  setupObservability(router)
  app.use(router)
  setupNaiveUI(app)
  setupMachTable(app)
  app.use(AsyncMachReportPlugin, {
    config: machReportConfig,
    globalComponent: false,
  })
  app.component('MachReportPreview', MachReportPreview)
  setupHighlight(app)
  app.use(
    createDirectives({
      notify: (type, text) => message[type](text),
    })
  )
  setupAnalytics(router)

  // 第三阶段：等待路由就绪
  await router.isReady()

  // 第四阶段：挂载应用
  app.mount('#app')
  performance.mark('robot:mounted')
  removeLoading(isDynamicRouterReady())

  // 登录后利用浏览器空闲时间渐进预热大页面，不占用登录页和首屏关键链路
  setupRoutePrefetch(router)
}

// 启动应用
bootstrap().catch(error => {
  console.error('应用启动失败', error)
  // 只有尚未挂载的首屏允许自动恢复，后续导航和空闲预取均不能刷新工作区。
  if (import.meta.env.PROD && navigator.onLine && isChunkLoadError(error)) {
    try {
      const path = location.pathname + location.hash.split('?')[0]
      if (claimChunkRecovery(window.sessionStorage, path)) {
        location.reload()
        return
      }
    } catch {
      // 浏览器禁用存储时只能手动重试。
    }
  }
  showStartupError()
})
