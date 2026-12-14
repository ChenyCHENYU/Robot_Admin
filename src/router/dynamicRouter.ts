/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-10-05
 * @FilePath: \Robot_Admin\src\router\dynamicRouter.ts
 * @Description: 会话内共享动态路由初始化，注册完成后才向导航发布就绪状态
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import router from './index'
import { loadAuthenticatedLayout, staticRoutes } from './staticRoutes'
import {
  collectStaticRouteIdentities,
  joinRoutePath,
  toRouteRecordPath,
  validateDynamicRouteIdentities,
} from './d_routeRecords'
import { createRouterMatcher, type RouteRecordRaw } from 'vue-router'
import { s_permissionStore } from '@/stores/permission'
import { s_userStore } from '@/stores/user'
import type { AuthMenuResponse } from '@/api/auth'
import { message as messageApi } from '@/plugins/discrete'
import { bindCachedRouteComponent } from '@/utils/d_routeComponent'

export interface RouteMeta extends Record<string, unknown> {
  title?: string
  icon?: string
  hidden?: boolean
  affix?: boolean
  keepAlive?: boolean
  full?: boolean
  link?: string
}

export interface DynamicRoute {
  path: string
  name?: string
  component?: string
  redirect?: string
  meta?: RouteMeta
  children?: DynamicRoute[]
}

// 预定义组件（使用对象字面量）
const COMPONENTS = {
  layout: loadAuthenticatedLayout,
  '404': () => import('@/views/error-page/404.vue'),
} as const

// 所有动态页面统一懒加载；登录页无需预取首页的 3D、图表等重依赖。
const LAZY_MODULES = import.meta.glob([
  '@/views/**/*.vue',
  '!@/views/**/components/**/*.vue',
])
let dynamicRouteRemovers: Array<() => void> = []
type RouteComponentLoader = () => Promise<unknown>
let registeredViews = new Map<string, string>()
let registeredGeneration: number | undefined
let registrationEpoch = 0
let pendingInitialization:
  { generation: number; epoch: number; promise: Promise<boolean> } | undefined

/**
 * 路径规范化处理
 */
const normalizePath = (path: string, isChild: boolean): string => {
  if (import.meta.env.DEV && isChild && path.startsWith('/')) {
    console.warn(
      `[路由警告] 子路由path "${path}" 已包含前导/，请确认数据源是否需要修改`
    )
  }
  return toRouteRecordPath(path, isChild)
}

/** 只有实际解析到的业务页允许预取。 */
const resolveComponent = (
  path: string | undefined,
  fullPath: string,
  views: Map<string, string>
): RouteComponentLoader | undefined => {
  if (!path) return
  if (path === 'layout' || path === '404') return COMPONENTS[path]
  const view = `/src/views/${path.replace(/^\//, '')}.vue`
  const load = LAZY_MODULES[view]
  if (!load) {
    console.warn(`[动态路由] 组件不存在: ${view}`)
    return COMPONENTS['404']
  }
  views.set(fullPath, view)
  return load
}

/**
 * 路由处理中间件
 */
const processRoute = (
  route: DynamicRoute,
  views: Map<string, string>,
  isChild = false,
  parentPath = ''
): RouteRecordRaw => {
  const fullPath = joinRoutePath(parentPath, route.path)
  const resolved = resolveComponent(route.component, fullPath, views)
  const component =
    resolved &&
    route.name &&
    route.meta?.keepAlive === true &&
    route.component !== 'layout'
      ? bindCachedRouteComponent(route.name, resolved)
      : resolved

  return {
    ...route,
    path: normalizePath(route.path, isChild),
    component,
    children: route.children?.map(child =>
      processRoute(child, views, true, fullPath)
    ),
    meta: {
      ...route.meta,
      isLayout: route.component === 'layout',
    },
  } as RouteRecordRaw
}

/**
 * 移除已注册路由；初始化内部替换记录时保留同一份进行中的任务。
 */
const removeRegisteredRoutes = (): void => {
  registeredGeneration = undefined
  for (const removeRoute of dynamicRouteRemovers.reverse()) removeRoute()
  dynamicRouteRemovers = []
  registeredViews.clear()
}

/** 清理旧会话路由与初始化入口，下一次登录必须重新注册。 */
export const clearExistingRoutes = (): void => {
  registrationEpoch += 1
  pendingInitialization = undefined
  removeRegisteredRoutes()
}

/** 菜单响应写入 Store 早于 addRoute，不能用菜单非空作为导航就绪条件。 */
export const isDynamicRouterReady = (): boolean =>
  registeredGeneration === s_permissionStore().requestGeneration

/** 只向预取调度器提供当前授权菜单的视图路径。 */
export const getRegisteredView = (path: string) =>
  isDynamicRouterReady() ? registeredViews.get(path) : undefined

/**
 * 统一错误处理
 */
const handleRouteError = (error: unknown): string => {
  const message = error instanceof Error ? error.message : '路由初始化失败'
  console.error('[动态路由] 初始化失败:', error)
  messageApi.error(message)
  return message
}

/** 成功的空菜单代表当前会话没有业务授权。 */
const readDynamicRoutes = (response: AuthMenuResponse): DynamicRoute[] => {
  const { code, data, msg, message } = response
  if (![0, 200, '0', '200'].includes(code))
    throw new Error(msg || message || '菜单请求失败')
  if (!Array.isArray(data)) throw new Error('菜单数据格式无效，请联系管理员')
  return data
}

/** 使用同一份菜单生成路由与预取入口。同步前先验证全部路径，失败保留原导航。 */
export function applyDynamicRoutes(
  response: AuthMenuResponse,
  mode: 'init' | 'sync'
): void {
  const routes = readDynamicRoutes(response)
  const reserved = collectStaticRouteIdentities(staticRoutes)
  reserved.paths.add('/404')
  validateDynamicRouteIdentities(routes, reserved.names, reserved.paths)
  const views = new Map<string, string>()
  const records = routes.map(route => processRoute(route, views))
  const permissions = s_permissionStore()
  if (mode === 'sync') {
    // Vue Router 会在解析非法参数或正则时抛错，先在独立匹配器中试编译。
    createRouterMatcher(records, {})
    permissions.resetPermissions(routes)
  }
  removeRegisteredRoutes()
  for (const record of records) {
    dynamicRouteRemovers.push(router.addRoute(record))
  }
  registeredViews = views
  registeredGeneration = permissions.requestGeneration

  // 按钮与数据权限默认拒绝，后台并行补齐，不阻塞导航。
  void permissions.initializeAuxiliaryPermissions().catch(error => {
    console.error('[动态路由] 辅助权限初始化失败:', error)
  })
}

/**
 * 获取并注册当前会话的路由，旧会话响应不能发布就绪状态。
 */
const registerDynamicRoutes = async (
  generation: number,
  epoch: number
): Promise<boolean> => {
  const permissionStore = s_permissionStore()
  /** 会话清除或路由主动失效后，旧任务不得重新注册页面或清除新路由。 */
  const isCurrent = (): boolean =>
    generation === permissionStore.requestGeneration &&
    epoch === registrationEpoch
  try {
    const response = await permissionStore.getAuthMenuList(
      s_userStore().activeContext
    )

    if (!isCurrent()) return false
    applyDynamicRoutes(response, 'init')

    if (import.meta.env.DEV) {
      console.debug('[动态路由] 初始化完成:', router.getRoutes())
    }

    return true
  } catch (error) {
    if (!isCurrent()) return false
    clearExistingRoutes()
    permissionStore.resetPermissions()
    handleRouteError(error)
    return false
  }
}

/** 登录提交与路由守卫共享当前会话的唯一初始化任务，避免重复清除和注册。 */
export const initDynamicRouter = (): Promise<boolean> => {
  const generation = s_permissionStore().requestGeneration
  const epoch = registrationEpoch
  if (isDynamicRouterReady()) return Promise.resolve(true)
  if (
    pendingInitialization?.generation === generation &&
    pendingInitialization.epoch === epoch
  )
    return pendingInitialization.promise

  const promise = registerDynamicRoutes(generation, epoch)
  pendingInitialization = { generation, epoch, promise }
  /** 旧会话任务完成时，不清除新会话正在进行的初始化。 */
  const release = (): void => {
    if (pendingInitialization?.promise === promise)
      pendingInitialization = undefined
  }
  void promise.then(release, release)
  return promise
}

// 开发环境调试工具
if (import.meta.env.DEV)
  router.afterEach(to => console.debug('[动态路由] 导航至:', to.path))
