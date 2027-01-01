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
const PREFETCH_GAP = 100
const LIGHT_PAGE_BYTES = 64 * 1024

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

type PrefetchMode = 'idle' | 'full' | 'intent'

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
const manifest = () => (assets ??= readAssets())
const downloads = new Map<string, Promise<void>>()
const loaded = Promise.resolve()

// 已经由浏览器加载的布局、当前页面和共享依赖无需重复请求或占用空闲预算。
function rememberLoadedFiles() {
  if (import.meta.env.DEV) return
  const base = new URL(import.meta.env.BASE_URL, location.href).href
  const resources = performance.getEntriesByType(
    'resource'
  ) as PerformanceResourceTiming[]
  for (const item of resources) {
    if (
      !item.decodedBodySize ||
      item.responseStatus >= 400 ||
      !item.name.startsWith(base)
    )
      continue
    const file = item.name.slice(base.length)
    if (/\.(js|css)$/.test(file)) downloads.set(file, loaded)
  }
}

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

function bytesOf(files: number[]) {
  const { sizes } = manifest()
  return files.reduce((sum, i) => sum + sizes[i], 0)
}

/** 以一页为单位预留剩余资源，预算不足时不单独下载它的样式。 */
function reserveIdleBudget(targets: number[]) {
  const bytes = bytesOf(targets)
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

function remainingFiles(view: string) {
  const { views, files } = manifest()
  const indexes = views[view]
  if (!Array.isArray(indexes)) return []
  return indexes.filter(i => files[i] && !downloads.has(files[i]))
}

/** 小页面一次取齐，大页面只取入口和自身样式，停留或聚焦再补齐依赖。 */
function viewFiles(view: string, mode: PrefetchMode) {
  if (import.meta.env.DEV) return [view.slice(1)]
  const { files, views } = manifest()
  let targets = remainingFiles(view)
  if (mode === 'idle' && bytesOf(targets) > LIGHT_PAGE_BYTES) {
    const entry = views[view][0]
    const style = views[view].find(i => files[i]?.endsWith('.css'))
    targets = targets.filter(i => i === entry || i === style)
  }
  if (mode !== 'intent' && !reserveIdleBudget(targets)) return []
  return targets.map(index => files[index])
}

function prefetchView(view: string) {
  if (document.hidden || !canPrefetchHeavyRoutes()) return
  return Promise.all(viewFiles(view, 'intent').map(download))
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

// 展开、滚动菜单时多项会从指针下滑过，只预热最终停留的目标。
export const prefetchRoute = useDebounceFn((path: string) => {
  const view = getRegisteredView(
    normalizeAbsoluteRoutePath(path.split(/[?#]/, 1)[0])
  )
  if (view) return prefetchView(view)
}, 75)

const scheduleIdleTask = (callback: () => void): (() => void) => {
  if (typeof window.requestIdleCallback === 'function') {
    const handle = window.requestIdleCallback(callback, { timeout: 2500 })
    return () => window.cancelIdleCallback(handle)
  }

  const handle = window.setTimeout(callback, 0)
  return () => window.clearTimeout(handle)
}

// 展开目录只改变当前队列的顺序，不启动第二条下载队列。
let pending: string[] = []
export function prioritizeMenu(key: unknown) {
  if (typeof key !== 'string' || !key) return
  const prefix = key + '/'
  pending.sort(
    (a, b) => Number(b.startsWith(prefix)) - Number(a.startsWith(prefix))
  )
}

/** 重点入口之后，优先用剩余额度准备能完整加载的小页面。 */
function orderPages(visible: Set<string>) {
  const priority = [...dashboardPaths, ...priorityPaths].filter(path =>
    visible.delete(path)
  )
  if (import.meta.env.DEV) return priority
  const rest = [...visible].map(path => {
    const view = getRegisteredView(path)
    const bytes = view ? bytesOf(remainingFiles(view)) : 0
    return { path, bytes }
  })
  return priority.concat(
    rest
      .filter(item => item.bytes > 0)
      .sort((a, b) => a.bytes - b.bytes)
      .map(item => item.path)
  )
}

// 一次只准备一页。跳过已就绪或预算不足的页面，不产生空闲定时器。
function nextPage(current: string) {
  while (pending.length) {
    const path = pending.shift()!
    if (path === current) continue
    const view = getRegisteredView(path)
    if (!view) continue
    const files = viewFiles(
      view,
      dashboardPaths.includes(path) ? 'full' : 'idle'
    )
    if (files.length) return files
  }
  return []
}

/** 每个工作区共用一条队列，每轮最多三个低优先级请求，导航时让出网络。 */
export const setupRoutePrefetch = (router: Router): (() => void) => {
  let navigating = false
  const removeBeforeEach = router.beforeEach(() => {
    navigating = true
    prefetchRoute.cancel()
  })
  if (import.meta.env.VITE_ROUTE_IDLE_PREFETCH !== 'true')
    return removeBeforeEach

  const permission = s_permissionStore()
  let generation: number | undefined
  let files: string[] = []
  let cancelTask: (() => void) | undefined
  let busy = false
  let stopped = false

  const canRun = () =>
    !stopped &&
    !navigating &&
    !document.hidden &&
    generation === permission.requestGeneration &&
    canPrefetchHeavyRoutes()

  const schedule = () => {
    if (busy || cancelTask || !canRun()) return
    if (files.length || pending.length) cancelTask = scheduleIdleTask(runBatch)
  }

  async function runBatch() {
    cancelTask = undefined
    if (!canRun()) return
    if (!files.length) files = nextPage(router.currentRoute.value.path)
    if (!files.length) return
    busy = true
    await Promise.all(files.splice(0, 3).map(download))
    busy = false
    if (stopped) return
    const timer = window.setTimeout(
      () => {
        cancelTask = undefined
        schedule()
      },
      files.length ? 0 : PREFETCH_GAP
    )
    cancelTask = () => window.clearTimeout(timer)
  }

  const resume = () => {
    navigating = false
    const { path } = router.currentRoute.value
    if (path === '/login' || isPreviewPath(path) || !isDynamicRouterReady()) {
      generation = undefined
      files = []
      pending = []
      return
    }
    rememberLoadedFiles()
    if (generation !== permission.requestGeneration) {
      generation = permission.requestGeneration
      files = []
      const visible = getWorkspacePages(permission.showMenuListGet)
        .map(menu => menu.path)
        .filter((item): item is string => !!item && item !== path)
      pending = orderPages(new Set(visible))
    }
    schedule()
  }
  const removeAfterEach = router.afterEach(resume)
  const removeError = router.onError(resume)
  document.addEventListener('visibilitychange', schedule)
  resume()

  return () => {
    stopped = true
    cancelTask?.()
    prefetchRoute.cancel()
    removeBeforeEach()
    removeAfterEach()
    removeError()
    pending = []
    document.removeEventListener('visibilitychange', schedule)
  }
}
