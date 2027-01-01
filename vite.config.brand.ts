/**
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-30 10:21:00
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2026-12-30 10:21:00
 * @FilePath: \Robot_Admin\vite.config.brand.ts
 * @Description: 首屏标题与动画图案使用项目品牌配置
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import { readFileSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import type { Plugin } from 'vite'

const escapeText = (text: string) =>
  text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/%/g, '&#37;')

/** 首屏和登录组件共用本地配置，保留默认加载动画。 */
export function robotBrandPlugin(): Plugin {
  let root = ''
  let base = ''
  return {
    name: 'robot-project-brand',
    /** 读取当前项目路径和部署前缀。 */
    configResolved({ root: projectRoot, base: publicBase }) {
      root = projectRoot
      base = publicBase
    },
    transformIndexHtml: {
      order: 'post',
      /** 在应用挂载前完成品牌渲染。 */
      handler(html) {
        if (!html.includes('__ROBOT_BRAND_TITLE__')) return html
        const settings = JSON.parse(
          readFileSync(resolve(root, 'src/brand.config.json'), 'utf8')
        )
        if (
          !['title', 'subtitle', 'logo', 'copyright'].every(
            key => typeof settings[key] === 'string'
          ) ||
          !settings.title.trim()
        )
          throw new Error(
            '请检查 src/brand.config.json 的四个文字字段，title 不能为空。'
          )
        if (settings.logo) {
          const file = settings.logo
          if (
            !/^(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-][a-zA-Z0-9_.-]*\.(?:svg|png|webp|jpe?g)$/i.test(
              file
            ) ||
            !statSync(resolve(root, 'public', file), {
              throwIfNoEntry: false,
            })?.isFile()
          )
            throw new Error(
              '请在 public 中放入 Logo，配置相对文件名，例如 brand/logo.svg。'
            )
          const url = escapeText(base + file)
          // 自定义品牌沿用光环和脉冲，移除默认机甲和视频。
          const mascot =
            /<div\s+class=["']?app-loading__mascot["']?[^>]*>[\s\S]*?<\/div>/
          if (!mascot.test(html)) throw new Error('加载页缺少品牌图案入口')
          html = html.replace(
            mascot,
            () => `<img class="app-loading__mascot" src="${url}" alt="">`
          )
        }
        return html.replace(/__ROBOT_BRAND_(TITLE|SUBTITLE)__/g, (_, key) =>
          escapeText(
            key === 'TITLE'
              ? settings.title
              : settings.subtitle || '机器人管理系统'
          )
        )
      },
    },
  }
}
