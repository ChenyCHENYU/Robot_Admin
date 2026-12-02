/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-02
 * @FilePath: \Robot_Admin\src\config\vite\viteVideoStylesPlugin.ts
 * @Description: 规范化组件库发布产物中的播放器样式编码声明
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import type { Plugin } from 'vite'

const publishedStyle =
  /\/node_modules\/@robot-admin\/naive-ui-components\/dist\/(?:C_VideoPlayer|style)\.css(?:\?|$)/

/** xgplayer 的 CSS 拼接在组件库共享样式之后。Vite 已按 UTF-8 读取，保留所有样式规则及顺序。 */
export const videoStylesPlugin: Plugin = {
  name: 'robot-video-styles',
  enforce: 'pre',
  transform: {
    filter: { id: publishedStyle },
    /** 在 PostCSS 解析 @import 之前移除重复的 UTF-8 声明。 */
    handler(css) {
      const code = css.replace(/^@charset "UTF-8";/m, '')
      if (code !== css) return { code, map: null }
    },
  },
}
