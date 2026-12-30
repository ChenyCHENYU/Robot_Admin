/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-11-14
 * @FilePath: \Robot_Admin\src\config\theme\component-colors.ts
 * @Description: 项目级组件配色；缺省角色沿用正式组件库标准
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */

import type {
  ComponentColorMode,
  ComponentThemeColors,
} from '@robot-admin/naive-ui-components/config'

/**
 * 项目只在这里覆盖需要改变的角色，支持 #RGB / #RRGGBB。
 * 主色和圆角仍由设置 Store 管理；此处不保存第二份用户偏好。
 */
export const PROJECT_COMPONENT_COLORS: Record<
  ComponentColorMode,
  Partial<ComponentThemeColors>
> = {
  light: {
    bgBody: '#f4f6fb',
    bgCard: '#ffffff',
    bgSurface: '#ffffff',
    bgMuted: '#f6f8fc',
    bgHover: '#eef2fa',
    bgActive: '#e3ebfc',
    text1: '#111c31',
    text2: '#394762',
    text3: '#62718a',
    text4: '#909db4',
    border: '#d7deeb',
    skeletonBg: '#e5eaf3',
  },
  dark: {
    bgBody: '#0d1421',
    bgCard: '#161f30',
    bgSurface: '#1c273a',
    bgMuted: '#1c273a',
    bgHover: '#23324a',
    bgActive: '#293e5f',
    text1: '#f0f5ff',
    text2: '#c8d4e9',
    text3: '#9caec9',
    text4: '#7586a4',
    border: '#34435c',
    skeletonBg: '#253147',
  },
}
