/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2025-11-06
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2025-11-06
 * @FilePath: \Robot_Admin\src\config\theme\tokens.ts
 * @Description: 主题设计 Token 系统 - 统一颜色和样式常量管理
 * Copyright (c) 2025 by CHENY, All Rights Reserved 😎.
 */

import { rgba, rgb2hsl } from 'seemly'

/** 设置中保留用户选中的色值，暗色仅调整内置品牌的显示色。 */
export const BRAND_BLUE = '#305ae8'
export const PINE_GREEN = '#087667'
export const SIDEBAR_BACKGROUND = { light: '#111b30', dark: '#0f1829' }
export const EMPTY_STATE_COLORS = { light: '#a6c5eb', dark: '#6889b2' }

const NIGHT_BLUE = '#91aeff'
const NIGHT_GREEN = '#51d7bf'

const pineLight = {
  bgBody: '#f3f6f4',
  bgMuted: '#f6f9f7',
  bgHover: '#edf5f1',
  bgActive: '#dcf2ea',
  border: '#d4dfda',
  text1: '#142d29',
  text2: '#324f49',
  text3: '#586f69',
}

/** 内置色按明暗搭配前景色，其他自选色交给组件库。 */
export function resolveBrandColors(primary: string, dark: boolean) {
  const selected = primary.toLowerCase()
  if (selected !== BRAND_BLUE && selected !== PINE_GREEN) return { primary }
  const pine = selected === PINE_GREEN
  if (dark)
    return { primary: pine ? NIGHT_GREEN : NIGHT_BLUE, onSolid: '#0d1830' }
  return { ...(pine && pineLight), primary, onSolid: '#ffffff' }
}

/** 绿色、青色主系列改配蓝色，避免折线和图例在深浅模式中撞色。 */
export function chartSecondary(primary: string, dark: boolean) {
  const [r, g, b] = rgba(primary)
  const [hue] = rgb2hsl(r, g, b)
  if (hue >= 110 && hue <= 195) return dark ? NIGHT_BLUE : BRAND_BLUE
  return dark ? NIGHT_GREEN : '#07967f'
}
