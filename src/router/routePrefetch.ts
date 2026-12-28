/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-08-09 17:52:42
 * @FilePath: \Robot_Admin\src\router\routePrefetch.ts
 * @Description: 当前会话路由的意图预取与空闲预热调度
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */

import type { Router } from 'vue-router'
import {
  HEAVY_PAGES,
  shouldPrefetchHeavyRoutes,
  browserNavigator,
} from '@/config/heavyPages'
import { s_permissionStore } from '@/stores/permission'
import { getWorkspacePages } from '@/utils/d_route'
import { getRegisteredView, isDynamicRouterReady } from './dynamicRouter'
import { isPreviewPath } from './previewRouter'
import { normalizeAbsoluteRoutePath } from './d_routeRecords'

// 两个仪表盘页面共用图表和表格依赖，首次空闲合并下载，不提前挂载。
const dashboardPaths = ['/dashboard/analysis', '/dashboard/statistics']
const PREFETCH_GAP = 450

const priorityPaths = [...HEAVY_PAGES]
  .sort((left, right) => left.priority - right.priority)
  .map(page => page.routePath)

const canPrefetchHeavyRoutes = () =>
  shouldPrefetchHeavyRoutes(
    browserNavigator?.connection,
    browserNavigator?.deviceMemory
  )

interface RouteAssets {
  files: string[]
  sizes: number[]
  views: Record<string, number[]>
}

type PrefetchMode = 'entry' | 'full' | 'intent'

// 预算按文档累计。切回标签页或切换公司不会重复获得配额，主动访问不受限制。
const idleBudget = { bytes: 2 * 1024 * 1024, files: 96 }

/** 预热清单缺失或损坏时直接跳过，导航本身不依赖清单。 */
const readAssets = (): RouteAssets => {
  const empty = { files: [], sizes: [], views: {} }
  try {
    const manifest = JSON.parse(
      document.getElementById('route-assets')?.textContent || 'null'
    )
    return Array.isArray(manifest?.files) &&
      Array.isArray(manifest.sizes) &&
      manifest.views
      ? manifest
      : empty
  } catch {
    return empty
  }
}
let assets: RouteAssets | undefined
const downloads = new Map<string, Promise<void>>()

/** 只预热 HTTP 缓存。失败的 import() 会被浏览器记住，即使恢复网络也无法再次导航。 */
const download = (file: string) => {
  if (!file) return
  const cached = downloads.get(file)
  if (cached) return cached
  const pending = fetch(import.meta.env.BASE_URL + file, { priority: 'low' })
    .then(async response => {
      if (!response.ok) throw new Error(`预取失败 ${response.status}`)
      await response.blob()
    })
    .catch(() => {
      downloads.delete(file)
    })
  downloads.set(file, pending)
  return pending
}

/** 以一页为单位预留剩余资源，预算不足时不单独下载它的样式。 */
function reserveIdleBudget(targets: number[], sizes: number[]) {
  const bytes = targets.reduce((sum, index) => sum + sizes[index], 0)
  if (
    !Number.isSafeInteger(bytes) ||
    bytes <= 0 ||
    bytes > idleBudget.bytes ||
    targets.length > idleBudget.files
  )
    return false
  idleBudget.bytes -= bytes
  idleBudget.files -= targets.length
  return true
}

/** 普通空闲任务只取入口和样式，重点页面和主动访问意图补齐依赖。 */
const prefetchView = (view: string, mode: PrefetchMode = 'intent') => {
  if (!canPrefetchHeavyRoutes()) return
  if (import.meta.env.DEV) return download(view.slice(1))
  assets ??= readAssets()
  const { files, sizes, views } = assets
  const indexes = views[view]
  if (!Array.isArray(indexes)) return
  const targets = indexes.filter(
    (index, position) =>
      files[index] &&
      !downloads.has(files[index]) &&
      (mode !== 'entry' || !position || files[index].endsWith('.css'))
  )
  if (mode !== 'intent' && !reserveIdleBudget(targets, sizes)) return
  return Promise.all(targets.map(index => download(files[index])))
}

/** 远端会话恢复时，实际访问的页面尚未确定，只预热通用布局。 */
export const preloadAuthenticatedLayout = () =>
  prefetchView('/src/components/global/C_Layout/index.vue')

/** 登录页停留期间提前下载布局与首页，共享依赖只取一次。 */
export const preloadAuthenticatedShell = () =>
  Promise.all([
    preloadAuthenticatedLayout(),
    prefetchView('/src/views/home/index.vue'),
  ])

/** 请求发出前重新检查权限、网络状态和页面可见性。 */
const warmRoute = (path: string, mode: PrefetchMode) => {
  if (document.hidden) return
  const normalizedPath = normalizeAbsoluteRoutePath(path.split(/[?#]/, 1)[0])
  const view = getRegisteredView(normalizedPath)
  if (view) return prefetchView(view, mode)
}

// 展开、滚动菜单时多项会从指针下滑过，只预热最终停留的目标。
export const prefetchRoute = useDebounceFn(
  (path: string) => warmRoute(path, 'intent'),
  75
)

const scheduleIdleTask = (callback: () => void): (() => void) => {
  if (typeof window.requestIdleCallback === 'function') {
    const handle = window.requestIdleCallback(callback, { timeout: 2500 })
    return () => window.cancelIdleCallback(handle)
  }

  const handle = window.setTimeout(callback, 0)
  return () => window.clearTimeout(handle)
}

/** 仪表盘共享首批依赖，重页面逐个预热，普通入口每批最多三个。 */
function routeBatches(visible: string[]) {
  const pending = new Set(visible)
  const batches: { paths: string[]; mode: PrefetchMode }[] = []
  const dashboard = dashboardPaths.filter(path => pending.delete(path))
  if (dashboard.length) batches.push({ paths: dashboard, mode: 'full' })
  for (const path of priorityPaths) {
    if (pending.delete(path)) batches.push({ paths: [path], mode: 'entry' })
  }
  // 开发时避免后台编译整个项目。
  if (import.meta.env.PROD) {
    const rest = [...pending]
    for (let i = 0; i < rest.length; i += 3) {
      batches.push({ paths: rest.slice(i, i + 3), mode: 'entry' })
    }
  }
  return batches
}

/** 当前授权会话只启动一条低优先级队列。 */
export const setupRoutePrefetch = (router: Router): (() => void) => {
  // 直接点击交给导航加载，不再并发发起相同资源的低优先级请求。
  const removeBeforeEach = router.beforeEach(() => {
    prefetchRoute.cancel()
  })
  if (import.meta.env.VITE_ROUTE_IDLE_PREFETCH !== 'true') {
    return removeBeforeEach
  }
  const permission = s_permissionStore()
  let queuedGeneration: number | undefined
  let stopQueue: (() => void) | undefined

  const startWhenAuthenticated = () => {
    const { path } = router.currentRoute.value
    if (path === '/login' || isPreviewPath(path) || !isDynamicRouterReady()) {
      stopQueue?.()
      queuedGeneration = undefined
      return
    }
    const generation = permission.requestGeneration
    if (
      queuedGeneration === generation ||
      document.hidden ||
      !canPrefetchHeavyRoutes()
    )
      return
    stopQueue?.()
    queuedGeneration = generation

    const visible = getWorkspacePages(permission.showMenuListGet)
      .map(menu => menu.path)
      .filter((item): item is string => !!item && item !== path)
    const batches = routeBatches(visible)

    let stopped = false
    let cancelTask: (() => void) | undefined
    const isCurrent = () =>
      !stopped && generation === permission.requestGeneration

    const runBatch = async () => {
      if (!isCurrent()) return
      if (document.hidden || !canPrefetchHeavyRoutes()) {
        queuedGeneration = undefined
        return
      }
      const batch = batches.shift()
      if (!batch) return
      await Promise.all(
        batch.paths
          .filter(target => target !== router.currentRoute.value.path)
          .map(target => warmRoute(target, batch.mode))
      )
      if (
        !isCurrent() ||
        !batches.length ||
        !idleBudget.files ||
        !idleBudget.bytes
      )
        return
      const timer = window.setTimeout(() => {
        cancelTask = scheduleIdleTask(runBatch)
      }, PREFETCH_GAP)
      cancelTask = () => window.clearTimeout(timer)
    }

    stopQueue = () => {
      stopped = true
      cancelTask?.()
    }
    cancelTask = scheduleIdleTask(runBatch)
  }

  const removeAfterEach = router.afterEach(startWhenAuthenticated)
  document.addEventListener('visibilitychange', startWhenAuthenticated)
  startWhenAuthenticated()

  return () => {
    prefetchRoute.cancel()
    removeBeforeEach()
    removeAfterEach()
    document.removeEventListener('visibilitychange', startWhenAuthenticated)
    stopQueue?.()
  }
}
