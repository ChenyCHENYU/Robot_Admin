/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2025-04-29 11:13:19
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2026-03-10
 * @FilePath: \Robot_Admin\src\stores\permission\index.ts
 * @Description: 权限 Store — RBAC 路由权限 + 按钮权限 + 数据权限
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */

import {
  getAuthMenuListApi,
  getAuthMode,
  type AuthMenuResponse,
} from '@/api/auth'
import {
  getAuthButtonListApi,
  getDataPermissionApi,
} from '@/api/permission-manage'
import { getKeepAliveRouterName, getShowMenuList } from '@/utils/d_route'
import { collectRoutePaths } from '@/router/d_routeRecords'
import { isAuthenticatedAccountPath } from '@/router/staticRoutes'
import type { DynamicRoute } from '@/router/dynamicRouter'
import type { AuthContext } from '@/api/auth.contract'
import type {
  ButtonPermissionMap,
  DataPermission,
} from '@/types/modules/permission'

export const s_permissionStore = defineStore('permission', {
  state: () => {
    return {
      /** 按钮权限映射表（key=路由path，value=权限编码数组） */
      authButtonList: {} as ButtonPermissionMap,
      /** 动态菜单路由列表（不持久化） */
      authMenuList: [] as DynamicRoute[],
      /** 数据权限规则列表 */
      dataPermissions: [] as DataPermission[],
      /** 已展平的全部合法路由 path 列表（用于路由鉴权） */
      flatRoutePaths: [] as string[],
      /** 退出或切换账号时使仍在途的权限响应失效 */
      requestGeneration: 0,
    }
  },
  getters: {
    /** 按钮权限映射 */
    authButtonListGet: state => state.authButtonList,
    /** 原始菜单列表 */
    authMenuListGet: state => state.authMenuList,
    /** 过滤后的显示菜单（hidden !== true） */
    showMenuListGet: state => getShowMenuList(state.authMenuList),
    /** 需缓存的路由 name 列表 */
    keepAliveRouterGet: state => getKeepAliveRouterName(state.authMenuList),
    /** 数据权限规则 */
    dataPermissionsGet: state => state.dataPermissions,
  },

  actions: {
    /**
     * * @description: 获取按钮权限列表
     * ! @return {Promise<void>}
     */
    async getAuthButtonList() {
      const generation = this.requestGeneration
      if (getAuthMode() === 'mock') {
        this.authButtonList = {}
        return
      }
      try {
        const { data } = await getAuthButtonListApi()
        if (generation === this.requestGeneration) {
          this.authButtonList = data ?? {}
        }
      } catch (error) {
        console.error('获取按钮权限失败:', error)
        if (generation === this.requestGeneration) this.authButtonList = {}
      }
    },

    /**
     * * @description: 获取菜单列表并构建路由 path 集合
     * ! @return {Promise<AuthMenuResponse>} 菜单列表响应
     */
    async getAuthMenuList(
      context?: AuthContext | null
    ): Promise<AuthMenuResponse> {
      const generation = this.requestGeneration
      try {
        const res = await getAuthMenuListApi(context)
        if (generation === this.requestGeneration) {
          this.authMenuList = res.data
          // 构建合法路由路径列表
          this.flatRoutePaths = collectRoutePaths(res.data)
        }
        return res
      } catch (error) {
        console.error('获取菜单失败:', error)
        throw error
      }
    },

    /** 获取当前用户的数据权限 */
    async getDataPermissions(): Promise<void> {
      const generation = this.requestGeneration
      if (getAuthMode() === 'mock') {
        this.dataPermissions = []
        return
      }
      try {
        const { data } = await getDataPermissionApi()
        if (generation === this.requestGeneration) {
          this.dataPermissions = data ?? []
        }
      } catch (error) {
        console.error('获取数据权限失败:', error)
        if (generation === this.requestGeneration) this.dataPermissions = []
      }
    },

    /** 菜单建立后并行初始化按钮和数据权限；辅助权限失败不破坏主导航 */
    async initializeAuxiliaryPermissions(): Promise<void> {
      await Promise.all([this.getAuthButtonList(), this.getDataPermissions()])
    },

    /** 使旧请求失效；同步导航时一并发布已校验的菜单，登出时清空。 */
    resetPermissions(routes: DynamicRoute[] = []): void {
      this.requestGeneration += 1
      this.authButtonList = {}
      this.authMenuList = routes
      this.dataPermissions = []
      this.flatRoutePaths = collectRoutePaths(routes)
    },

    /**
     * * @description: 校验当前路由是否在权限范围内
     * ? @param {string} path 目标路由路径
     * ! @return {boolean} 是否有访问权限
     */
    hasRoutePermission(path: string): boolean {
      // 个人资料/安全/本人日志无需业务角色；导航守卫仍先验证token。
      if (isAuthenticatedAccountPath(path)) return true
      // 初始化由独立 generation 管理；已加载的空授权清单必须拒绝业务路由。
      if (this.flatRoutePaths.length === 0) return false
      return this.flatRoutePaths.includes(path)
    },

    /**
     * * @description: 校验按钮权限
     * ? @param {string} routePath 当前路由路径
     * ? @param {string} code 权限编码（如 user:manage:delete）
     * ! @return {boolean} 是否有该按钮权限
     */
    hasButtonPermission(routePath: string, code: string): boolean {
      const buttons = this.authButtonList[routePath]
      if (!buttons) return false
      return buttons.includes(code)
    },

    /**
     * * @description: 获取指定模块的数据权限
     * ? @param {string} module 模块标识
     * ! @return {DataPermission | undefined}
     */
    getDataPermission(module: string): DataPermission | undefined {
      return this.dataPermissions.find(dp => dp.module === module)
    },
  },
})
