/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2025-05-11 01:02:12
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2026-03-10
 * @FilePath: \Robot_Admin\src\router\permission.ts
 * @Description: 路由权限控制 — 认证 + 动态路由 + 路由鉴权
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import { robotBrand } from '@/robot-brand'
import router from '@/router'
import {
  getAuthorizedLandingPath,
  hasRouteMatchChanged,
} from './d_routeRecords'
import { s_userStore } from '@/stores/user'
import {
  clearExistingRoutes,
  initDynamicRouter,
  isDynamicRouterReady,
} from '@/router/dynamicRouter'
import { s_permissionStore } from '@/stores/permission'
import type { AuthContext } from '@/api/auth.contract'
import { getAuthMode } from '@/api/auth'
import {
  getMockAuthContexts,
  resolveMockContextId,
} from '@/api/auth.mock-directory'
import { preloadAuthenticatedLayout } from './routePrefetch'
import { message } from '@/plugins/discrete'
import { markErrorHandled } from '@/utils/errorHandler'
import { isChunkLoadError } from './chunkRecovery'
import { finishPageLoading, startPageLoading } from './pageLoading'
import { isPreviewPath } from './previewRouter'
import {
  isNavigationFailure,
  NavigationFailureType,
  type NavigationGuardReturn,
  type RouteLocationNormalized,
  type RouteMeta,
} from 'vue-router'
const LOGIN_PATH = '/login'
const PUBLIC_ERROR_PATHS = new Set(['/401', '/404'])
const DEFAULT_TITLE = robotBrand.title

/**
 * * @description: 统一错误处理
 */
const handleRouteError = (error: unknown, customMsg?: string): string => {
  console.error('路由异常:', error)
  message.error(customMsg || '系统异常，请重新登录')
  s_userStore().clearSession()
  clearExistingRoutes()
  return LOGIN_PATH
}

/**
 * * @description: 设置页面标题
 */
const setPageTitle = ({ title }: RouteMeta): void => {
  document.title =
    typeof title === 'string' && title
      ? `${title} | ${DEFAULT_TITLE}`
      : DEFAULT_TITLE
}

/**
 * * @description: 初始化动态路由
 */
const handleDynamicRouterInit = async (
  fullPath: string
): Promise<string | false> => {
  const isCurrent = s_userStore().captureSession()
  try {
    // 本地菜单同步返回，直接由导航加载。远端等待期间只预热通用布局。
    if (getAuthMode() === 'remote') void preloadAuthenticatedLayout()
    const success = await initDynamicRouter()
    if (!isCurrent()) return false

    if (!success) {
      throw new Error('动态路由初始化失败')
    }

    if (import.meta.env.DEV) {
      console.log('✅ 动态路由初始化成功')
    }
    return fullPath
  } catch (error) {
    if (!isCurrent()) return false
    if (isChunkLoadError(error)) throw error
    return handleRouteError(error, '动态路由加载失败')
  }
}

/**
 * * @description: 处理已登录访问登录页
 */
const handleLoginPageRedirect = (): string => {
  return isDynamicRouterReady()
    ? getAuthorizedLandingPath(s_permissionStore().authMenuList)
    : '/home'
}

const syncMockContext = (
  active: AuthContext,
  authorized: AuthContext,
  contexts: AuthContext[]
) => {
  const userStore = s_userStore()
  // 演示公司更名后，用当前目录刷新旧会话的展示信息，保留已选公司。
  if (active.id !== authorized.id) {
    const previous = `.${active.id}.`
    const next = `.${authorized.id}.`
    userStore.setToken(userStore.token.replace(previous, next))
    userStore.setRefreshToken(userStore.refreshToken.replace(previous, next))
  }
  // 兼任公司也可能单独增删或换角色，不让旧清单留在切换器里。
  const stored = userStore.availableContexts
  if (
    stored.length !== contexts.length ||
    contexts.some((context, index) => !sameContext(context, stored[index]))
  )
    userStore.setAuthContexts(contexts, authorized)
}

const sameMembership = (active: AuthContext, current: AuthContext) =>
  active.isPrimary === current.isPrimary &&
  active.roles.length === current.roles.length &&
  active.roles.every((role, i) => role.id === current.roles[i].id)

const sameContext = (a: AuthContext, b: AuthContext) =>
  a.id === b.id &&
  a.companyId === b.companyId &&
  a.companyName === b.companyName &&
  a.tenantId === b.tenantId &&
  a.tenantName === b.tenantName &&
  sameMembership(a, b) &&
  a.roles.every((role, i) => role.name === b.roles[i].name)

/** 旧公司 ID、撤销的成员关系或过期的角色不得继承上一公司权限。 */
const handleMissingMockContext = (
  to: RouteLocationNormalized
): NavigationGuardReturn | undefined => {
  const userStore = s_userStore()
  if (getAuthMode() !== 'mock') return undefined
  const active = userStore.activeContext
  const contexts = getMockAuthContexts(userStore.userInfo.username || '')
  const contextId = active && resolveMockContextId(active.id)
  const authorized = contexts.find(context => context.id === contextId)
  if (active && authorized && sameMembership(active, authorized)) {
    syncMockContext(active, authorized, contexts)
    return undefined
  }
  userStore.clearSession()
  clearExistingRoutes()
  return to.path === LOGIN_PATH ? true : LOGIN_PATH
}

/** 路由就绪后校验权限；匹配记录被替换时保留地址参数并重新解析一次。 */
const handleAuthorizedRoute = (
  to: RouteLocationNormalized
): NavigationGuardReturn => {
  const permissions = s_permissionStore()
  if (
    !PUBLIC_ERROR_PATHS.has(to.path) &&
    !permissions.hasRoutePermission(to.path)
  ) {
    if (to.path === '/home')
      return getAuthorizedLandingPath(permissions.authMenuList)
    message.error('您无权访问该页面')
    return '/401'
  }
  // beforeEach 前已解析 matched，注册完成前发起的导航可能仍携带 NotFound。
  if (hasRouteMatchChanged(to, router.resolve(to.fullPath))) {
    return { path: to.path, query: to.query, hash: to.hash, replace: true }
  }
  return true
}

// 核心路由守卫
router.beforeEach(async (to, from): Promise<NavigationGuardReturn> => {
  startPageLoading(to, from)
  try {
    const userStore = s_userStore()
    const { token } = userStore
    if (isPreviewPath(to.path)) return true

    if (!token) {
      if (to.path !== LOGIN_PATH && !PUBLIC_ERROR_PATHS.has(to.path))
        return LOGIN_PATH
      return true
    }

    // 演示多租户必须先激活公司；历史无上下文会话不可继承管理员菜单。
    const missingMockContext = handleMissingMockContext(to)
    if (missingMockContext !== undefined) return missingMockContext

    if (to.path === LOGIN_PATH) {
      return handleLoginPageRedirect()
    }

    if (!isDynamicRouterReady()) {
      return handleDynamicRouterInit(to.fullPath)
    }

    return handleAuthorizedRoute(to)
  } catch (error) {
    if (isChunkLoadError(error)) throw error
    return handleRouteError(error)
  }
})

// 首次导航失败由启动页处理。页面已经挂载时保留当前输入，后台预取失败由预取方处理。
router.onError((error, to, from) => {
  const chunkFailed = isChunkLoadError(error)
  if (chunkFailed && error instanceof Error) markErrorHandled(error)
  if (!from.matched.length) return
  if (!finishPageLoading(to) && chunkFailed) return
  if (import.meta.env.DEV) console.error('路由加载失败', error)
  message.error(
    chunkFailed
      ? '页面资源加载失败，请保存当前内容后刷新重试'
      : '页面加载失败，请重试'
  )
})

router.afterEach((to, _from, failure) => {
  // 重复点击当前页会跳过 beforeEach，但同样取消在途导航。
  const duplicate = isNavigationFailure(
    failure,
    NavigationFailureType.duplicated
  )
  finishPageLoading(duplicate ? undefined : to)
  if (!failure) return setPageTitle(to.meta)
  if (
    import.meta.env.DEV &&
    isNavigationFailure(failure, NavigationFailureType.aborted)
  ) {
    console.error('❌ 路由跳转失败:', failure.message)
  }
})
