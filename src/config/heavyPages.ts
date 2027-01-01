/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-08-09
 * @FilePath: \Robot_Admin\src\config\heavyPages.ts
 * @Description: 重量级页面配置（开发预热 + 登录后的运行时预取）
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */

/**
 * 重量级页面路由列表（单一数据源）
 *
 * priority 决定空闲预取顺序。firstRender 仅匹配页面挂载时必需的异步模块，
 * 构建时将其加入意图预取，不预取其他图形模板、弹窗或导出工具。
 */
export const HEAVY_PAGES = [
  {
    routePath: '/editor/antv-x6-editor',
    viewPath: '/demo/29-antv-x6-editor',
    firstRender: /\/naive-ui-components\/dist\/BPMN\.js$/,
    reason: 'AntV X6（冷启动成本最高）',
    priority: 1,
  },
  {
    routePath: '/plugins/file-preview',
    viewPath: '/demo/32-file-preview',
    firstRender:
      /\/(?:mammoth\/lib\/index|naive-ui-components\/dist\/html2?)\.js$/,
    reason: '默认 Word 文档',
    priority: 2,
  },
  {
    routePath: '/plugins/calendar',
    viewPath: '/demo/13-calendar',
    reason: 'FullCalendar',
    priority: 2,
  },
  {
    routePath: '/editor/text-editor',
    viewPath: '/demo/16-text-editor',
    firstRender: /\/@wangeditor-next\/(editor|editor-for-vue)\//,
    reason: 'WangEditor',
    priority: 2,
  },
  {
    routePath: '/hooks/excel-all',
    viewPath: '/demo/30-excel-all',
    reason: 'Excel',
    priority: 3,
  },
  {
    routePath: '/plugins/v-table-gantt',
    viewPath: '/demo/33-v-table-gantt',
    firstRender: /\/@visactor\/vtable(-editors|-gantt)?\//,
    reason: 'VTable Gantt',
    priority: 3,
  },
  {
    routePath: '/editor/work-flow-editor',
    viewPath: '/demo/28-work-flow-editor',
    reason: 'Vue Flow',
    priority: 3,
  },
] as const

export interface NetworkInformationLike {
  effectiveType?: string
  saveData?: boolean
}

export const browserNavigator = globalThis.navigator as
  | (Navigator & { connection?: NetworkInformationLike; deviceMemory?: number })
  | undefined

/** 省流量、慢速网络或低内存下暂停重量级页面预取。 */
export const shouldPrefetchHeavyRoutes = (
  connection?: NetworkInformationLike,
  deviceMemory?: number
): boolean => {
  if (connection?.saveData) return false
  if (deviceMemory !== undefined && deviceMemory < 4) return false
  return !['slow-2g', '2g', '3g'].includes(connection?.effectiveType ?? '')
}

/** 优先转换应用入口和登录页。编辑器等重页面在登录后按需预热。 */
export const DEV_WARMUP_FILES = ['./src/main.ts', './src/views/login/index.vue']
