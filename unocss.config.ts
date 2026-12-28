/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2025-04-18 10:03:23
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2025-06-03 17:45:03
 * @FilePath: \Robot_Admin\unocss.config.ts
 * @Description: unocss 主配置文件
 * Copyright (c) 2025 by CHENY, All Rights Reserved 😎.
 */

import {
  defineConfig,
  presetAttributify,
  presetIcons,
  presetWind3,
  transformerDirectives,
} from 'unocss'
import { iconSafelist } from './src/utils/unocss/icon-safelist'
import { shortcutsArr } from './src/utils/unocss/shortcuts-arr'

export default defineConfig({
  presets: [
    presetWind3(),
    // SVG 展示属性必须由图形引擎控制，避免 font-size="12" 被当成 3rem 工具类。
    presetAttributify({
      ignoreAttributes: [
        'placeholder',
        'fill',
        'stroke',
        'opacity',
        'stroke-opacity',
        'font-size',
        'font-family',
        'font-weight',
        'stroke-width',
        'stroke-dasharray',
        'stroke-linecap',
        'stroke-linejoin',
        'text-anchor',
        'letter-spacing',
        'width',
        'height',
      ],
    }),
    presetIcons({
      scale: 1.2,
      warn: true,
      collections: {
        // 图标集按首次使用加载，避免 Vite 启动阶段同步解析五份大型 JSON。
        carbon: () =>
          import('@iconify-json/carbon').then(module => module.icons),
        ic: () => import('@iconify-json/ic').then(module => module.icons),
        la: () => import('@iconify-json/la').then(module => module.icons),
        mdi: () => import('@iconify-json/mdi').then(module => module.icons),
        ri: () => import('@iconify-json/ri').then(module => module.icons),
      },
      extraProperties: {
        display: 'inline-block',
        'vertical-align': 'middle',
      },
    }),
  ],
  transformers: [transformerDirectives()],
  shortcuts: shortcutsArr,
  safelist: iconSafelist,
  content: {
    // 扫描 Vite 管道内的模块（项目自身源码自动覆盖）
    pipeline: {
      include: [/\.(vue|ts|tsx|html)($|\?)/],
    },
    // 首帧生成项目工具类，并兼容布局包的本地源码开发。
    filesystem: [
      // 开发首帧就具备全部项目静态工具类与图标，不等懒路由触发 CSS HMR。
      'src/**/*.{vue,ts,tsx}',
      // @robot-admin/layout（本地 link 开发 + node_modules）
      '../robot-admin-packages/packages/layout/src/**/*.{vue,ts}',
      'node_modules/@robot-admin/layout/src/**/*.{vue,ts}',
    ],
  },
})
