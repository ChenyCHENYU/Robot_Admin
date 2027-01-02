/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-08-09 17:52:42
 * @FilePath: \Robot_Admin\src\config\prefetch.ts
 * @Description: 页面预热的网络条件和开发入口
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */

export interface NetworkInformationLike {
  effectiveType?: string
  saveData?: boolean
}

export const browserNavigator = globalThis.navigator as
  | (Navigator & { connection?: NetworkInformationLike; deviceMemory?: number })
  | undefined

/** 省流量、慢速网络或低内存下暂停页面预取。 */
export const shouldPrefetchRoutes = (
  connection?: NetworkInformationLike,
  deviceMemory?: number
): boolean => {
  if (connection?.saveData) return false
  if (deviceMemory !== undefined && deviceMemory < 4) return false
  return !['slow-2g', '2g', '3g'].includes(connection?.effectiveType ?? '')
}

/** 优先转换应用入口和登录页。编辑器等重页面在登录后按需预热。 */
export const DEV_WARMUP_FILES = ['./src/main.ts', './src/views/login/index.vue']
