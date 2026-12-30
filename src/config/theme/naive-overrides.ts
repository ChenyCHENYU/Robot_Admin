/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2025-11-06
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2025-11-10 09:30:28
 * @FilePath: \Robot_Admin\src\config\theme\naive-overrides.ts
 * @Description: Naive UI 主题覆盖配置 - 基于 Token 系统
 * Copyright (c) 2025 by CHENY, All Rights Reserved 😎.
 */

import type { GlobalThemeOverrides } from '@robot-admin/theme/naive'
import { SIDEBAR_BACKGROUND, EMPTY_STATE_COLORS } from './tokens'

export type { GlobalThemeOverrides } from '@robot-admin/theme/naive'

/** 仅统一 Dialog 原生 small 操作按钮；普通按钮及显式 medium/large 不受影响。 */
const dialogConfig: GlobalThemeOverrides['Dialog'] = {
  iconSize: '22px',
  peers: {
    Button: {
      heightSmall: '22px',
      fontSizeSmall: '12px',
      paddingSmall: '0 8px',
      borderRadiusSmall: '6px',
    },
  },
}

/** 全局共用密度与弹窗设置，菜单选中态交给侧栏实例。 */
function overrides(mode: 'light' | 'dark'): GlobalThemeOverrides {
  return {
    Menu: { color: SIDEBAR_BACKGROUND[mode], itemHeight: '44px' },
    Dialog: dialogConfig,
    Empty: { iconColor: EMPTY_STATE_COLORS[mode] },
    Card: { borderRadius: '8px', paddingMedium: '16px' },
  }
}

export const lightThemeOverrides = overrides('light')
export const darkThemeOverrides = overrides('dark')
