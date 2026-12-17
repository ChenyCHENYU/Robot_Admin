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
  type NetworkInformationLike,
} from '@/config/heavyPages'
import { s_permissionStore } from '@/stores/permission'
import { getWorkspacePages } from '@/utils/d_route'
import { getRegisteredView, isDynamicRouterReady } from './dynamicRouter'
import { isPreviewPath } from './previewRouter'
import { normalizeAbsoluteRoutePath } from './d_routeRecords'

interface NavigatorWithConnection extends Navigator {
  connection?: NetworkInformationLike
  deviceMemory?: number
}

const PREFETCH_START_DELAY = 900
const PREFETCH_GAP = 450

const priorityPaths = [...HEAVY_PAGES]
  .sort((left, right) => left.priority - right.priority)
  .map(page => page.routePath)

const client = globalThis.navigator as NavigatorWithConnection | undefined
const canPrefetchHeavyRoutes = () =>
  shouldPrefetchHeavyRoutes(client?.connection, client?.deviceMemory)

interface RouteAssets {
  files: string[]
  views: Record<string, number[]>
}

type PrefetchSource = 'idle' | 'intent'

/** 预热清单缺失或损坏时直接跳过，导航本身不依赖清单。 */
const readAssets = (): RouteAssets => {
  const empty = { files: [], views: {} }
  try {
    const manifest = JSON.parse(
      document.getElementById('route-assets')?.textContent || 'null'
    )
    return Array.isArray(manifest?.files) && manifest.views ? manifest : empty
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

/** 空闲时只取入口和样式。登录和主动指向菜单时再补齐依赖。 */
const prefetchView = (view: string, source: PrefetchSource = 'intent') => {
  if (!canPrefetchHeavyRoutes()) return
  if (import.meta.env.DEV) return download(view.slice(1))
  assets ??= readAssets()
  const { files, views } = assets
  const indexes = views[view]
  if (!Array.isArray(indexes)) return
  const targets =
    source === 'idle'
      ? indexes.filter(
          (index, position) => !position || files[index]?.endsWith('.css')
        )
      : indexes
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
const warmRoute = (path: string, source: PrefetchSource) => {
  if (document.hidden) return
  const normalizedPath = normalizeAbsoluteRoutePath(path.split(/[?#]/, 1)[0])
  const view = getRegisteredView(normalizedPath)
  if (view) return prefetchView(view, source)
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

  const handle = window.setTimeout(callback, PREFETCH_GAP)
  return () => window.clearTimeout(handle)
}

/**
 * 登录后按可见菜单逐项预热，重页面优先。开发时只预热重点页面，避免后台编译整个项目。
 */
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
    const priority = priorityPaths.filter(item => visible.includes(item))
    const idlePaths = import.meta.env.DEV
      ? priority
      : [...new Set([...priority, ...visible])]

    let stopped = false
    let cancelTask: (() => void) | undefined
    let next = 0
    const isCurrent = () =>
      !stopped && generation === permission.requestGeneration

    const scheduleNext = (delay: number) => {
      if (!isCurrent() || next >= idlePaths.length) return
      const timer = window.setTimeout(() => {
        cancelTask = scheduleIdleTask(async () => {
          if (!isCurrent()) return
          // 不在后台或弱网中轮询。重新可见或下次导航时再检查。
          if (document.hidden || !canPrefetchHeavyRoutes()) {
            queuedGeneration = undefined
            return
          }
          const target = idlePaths[next++]
          if (target && target !== router.currentRoute.value.path)
            await warmRoute(target, 'idle')
          scheduleNext(PREFETCH_GAP)
        })
      }, delay)
      cancelTask = () => window.clearTimeout(timer)
    }

    stopQueue = () => {
      stopped = true
      cancelTask?.()
    }
    scheduleNext(PREFETCH_START_DELAY)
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
