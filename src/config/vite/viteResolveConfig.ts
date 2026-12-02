/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-02-15 00:17:15
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2026-03-04
 * @FilePath: \Robot_Admin\src\config\vite\viteResolveConfig.ts
 * @Description: Vite 路径解析配置
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import { fileURLToPath, URL } from 'node:url'
import { getLocalPackagesAlias } from './localPackagesAlias.ts'

/**
 * Vite resolve 配置
 *
 * @description
 * 配置路径别名和模块解析规则
 *
 * **别名优先级：**
 * 1. 本地包别名（按联调脚本选择的仓库范围启用）
 * 2. 项目路径别名（@ 和 _views）
 */
export default {
  alias: [
    // 本地包调试别名（源码、子入口与样式入口保持同一仓库来源）
    ...getLocalPackagesAlias(),
    // VisActor 只使用 Canvas。官方 light 构建可在项目的 CSP 下播放其动画。
    {
      find: /^lottie-web$/,
      replacement: 'lottie-web/build/player/lottie_light_canvas.js',
    },
    // 项目路径别名
    {
      find: '@',
      replacement: fileURLToPath(new URL('../../../src', import.meta.url)),
    },
    {
      find: '_views',
      replacement: fileURLToPath(
        new URL('../../../src/views', import.meta.url)
      ),
    },
  ],

  // 本地源码包从仓库外部加载时，强制复用应用侧的单例运行时与 UI 上下文。
  // 既避免 Vue/Naive UI 双实例，也减少各源码联调模式的重复模块。
  dedupe: [
    'vue',
    'vue-router',
    'pinia',
    'naive-ui',
    '@iconify/vue',
    // 组件源码模式与应用的甘特图演示都会引用 VisActor；统一解析到应用侧，
    // 避免两个仓库的 node_modules 各打入一份约 2 MiB 的渲染运行时。
    '@visactor/vtable',
    '@visactor/vtable-gantt',
  ],

  // ⚡ 扩展名解析优化
  // .ts 在 .vue 之前：确保目录导入时 index.ts（barrel 文件）优先于 index.vue（SFC）
  // Vue SFC 应始终使用显式 .vue 扩展名导入（Vue 3 最佳实践）
  extensions: ['.ts', '.tsx', '.vue', '.js', '.mjs', '.json'],
}
