/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-09-08
 * @FilePath: \Robot_Admin\src\utils\unocss\icon-safelist.ts
 * @Description: 外部组件库中无法由 UnoCSS 扫描到的图标类契约
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */

/**
 * 组件库产物中的 UnoCSS 图标类。回归测试对照已安装版本，开发启动时无需扫描依赖。
 * 删除项前必须先确认组件库产物已不再引用，避免按需入口出现无图标回归。
 */
export const iconSafelist = [
  'i-mdi:align-horizontal-left',
  'i-mdi:align-horizontal-right',
  'i-mdi:arrow-left-right-bold',
  'i-mdi:check',
  'i-mdi:chevron-down',
  'i-mdi:chevron-up',
  'i-mdi:clock-time-four-outline',
  'i-mdi:close',
  'i-mdi:content-copy',
  'i-mdi:delete-outline',
  'i-mdi:drag-vertical',
  'i-mdi:file-document-outline',
  'i-mdi:filter-variant',
  'i-mdi:flash-outline',
  'i-mdi:inbox-outline',
  'i-mdi:magnify',
  'i-mdi:menu',
  'i-mdi:refresh',
  'i-mdi:search',
  'i-mdi:tally-mark-5',
  'i-mdi:tune-variant',
] as const
