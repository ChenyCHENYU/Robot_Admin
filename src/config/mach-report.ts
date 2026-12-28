/**
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-28 09:00:00
 * @FilePath: \Robot_Admin\src\config\mach-report.ts
 * @Description: 报表工具栏跟随应用主题，打印纸张沿用模板配色
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import type { Component } from 'vue'
import {
  defineMachReportConfig,
  preloadMachReport,
} from '@agile-team/mach-report/vue/async'

/** 首次打开报表时并行加载预览和样式，二者就绪后再渲染。 */
export const MachReportPreview = defineAsyncComponent(async () => {
  const [preview] = await Promise.all([
    preloadMachReport(),
    import('@agile-team/mach-report/vue/style.css'),
  ])
  return preview as Component
})

export default defineMachReportConfig({
  defaults: {
    xlsx: { valueMode: 'raw' },
    theme: {
      shellBg: 'var(--app-bg-layout)',
      shellFg: 'var(--app-text-primary)',
      toolbarBg: 'var(--app-bg-content)',
      toolbarFg: 'var(--app-text-primary)',
      toolbarBorder: 'var(--app-border-default)',
      btnBorder: 'var(--app-border-default)',
      btnFg: 'var(--app-text-secondary)',
      btnHoverBg: 'var(--app-hover-bg)',
      btnHoverFg: 'var(--app-primary)',
      btnActiveBg: 'var(--app-primary)',
    },
  },
  presets: {
    // 子集字体只覆盖固定订单样本，自由录入的数据使用浏览器打印。
    orders: {
      pdfFontUrl: `${import.meta.env.BASE_URL}fonts/order-statement.otf`,
    },
    business: { showExport: false, showPdfWindow: false },
  },
})
