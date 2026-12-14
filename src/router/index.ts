/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2025-03-30 17:45:29
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2025-05-06 16:19:04
 * @FilePath: \Robot_Admin\src\router\index.ts
 * @Description: 路由入口文件
 * Copyright (c) 2025 by CHENY, All Rights Reserved 😎.
 */

import {
  createRouter,
  createWebHistory,
  createWebHashHistory,
} from 'vue-router'
import { staticRoutes } from './staticRoutes'

const router = createRouter({
  routes: staticRoutes,
  history:
    import.meta.env.VITE_ROUTER_MODE === 'history'
      ? createWebHistory()
      : createWebHashHistory(),
  strict: false,
  scrollBehavior: () => ({ left: 0, top: 0 }),
})
export default router
