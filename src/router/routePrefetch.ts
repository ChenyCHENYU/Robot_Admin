/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-08-09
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
import { getRegisteredView, isDynamicRouterReady } from './dynamicRouter'
import { isPreviewPath } from './previewRouter'
import { normalizeAbsoluteRoutePath } from './d_routeRecords'

interface NavigatorWithConnection extends Navigator {
  connection?: NetworkInformationLike
  deviceMemory?: number
}

const PREFETCH_START_DELAY = 900
const PREFETCH_GAP = 450

const idlePaths = [...HEAVY_PAGES]
  .sort((left, right) => left.priority - right.priority)
  .map(page => page.routePath)
const heavyRoutePaths = new Set<string>(idlePaths)

const canPrefetchHeavyRoutes = (): boolean => {
  if (typeof navigator === 'undefined') return true
  const { connection, deviceMemory } = navigator as NavigatorWithConnection
  return shouldPrefetchHeavyRoutes(connection, deviceMemory)
}

/** 预热清单缺失或损坏时直接跳过，导航本身不依赖清单。 */
const readAssets = (): Record<string, string[]> => {
  try {
    return JSON.parse(
      document.getElementById('route-assets')?.textContent || '{}'
    )
  } catch {
    return {}
  }
}
let assets: Record<string, string[]> | undefined
const downloads = new Map<string, Promise<void>>()

/** 只预热 HTTP 缓存。失败的 import() 会被浏览器记住，即使恢复网络也无法再次导航。 */
const download = (file: string) => {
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

const prefetchView = (view: string) => {
  if (import.meta.env.DEV) return download(view.slice(1))
  assets ??= readAssets()
  const files = assets?.[view]
  if (Array.isArray(files)) return Promise.all(files.map(download))
}

/** 登录期间与菜单预取共用同一份静态资源缓存。 */
export const preloadAuthenticatedShell = () =>
  Promise.all([
    prefetchView('/src/components/global/C_Layout/index.vue'),
    prefetchView('/src/views/home/index.vue'),
  ])

/** 授权与网络策略在请求发出前检查，正常导航仍由 Vue Router 加载组件。 */
export const prefetchRoute = (path: string) => {
  const normalizedPath = normalizeAbsoluteRoutePath(path.split(/[?#]/, 1)[0])
  if (heavyRoutePaths.has(normalizedPath) && !canPrefetchHeavyRoutes()) return
  const view = getRegisteredView(normalizedPath)
  if (view) return prefetchView(view)
}

const scheduleIdleTask = (callback: () => void): (() => void) => {
  if (typeof window.requestIdleCallback === 'function') {
    const handle = window.requestIdleCallback(callback, { timeout: 2500 })
    return () => window.cancelIdleCallback(handle)
  }

  const handle = window.setTimeout(callback, PREFETCH_GAP)
  return () => window.clearTimeout(handle)
}

/**
 * 登录后逐个预热高频大页面；预览页和登录页不启动，避免与首屏资源竞争。
 */
export const setupRoutePrefetch = (router: Router): (() => void) => {
  if (import.meta.env.VITE_ROUTE_IDLE_PREFETCH !== 'true') {
    return () => undefined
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
    if (queuedGeneration === generation || !canPrefetchHeavyRoutes()) return
    stopQueue?.()
    queuedGeneration = generation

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
          if (document.visibilityState !== 'hidden') {
            await prefetchRoute(idlePaths[next++])
          }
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
  startWhenAuthenticated()

  return () => {
    removeAfterEach()
    stopQueue?.()
  }
}
