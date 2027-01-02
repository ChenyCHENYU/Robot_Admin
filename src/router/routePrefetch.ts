/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-08-09 17:52:42
 * @FilePath: \Robot_Admin\src\router\routePrefetch.ts
 * @Description: 当前会话路由的意图预取与空闲预热调度
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */

import type { Router } from 'vue-router'
import { browserNavigator, shouldPrefetchRoutes } from '@/config/prefetch'
import { s_permissionStore } from '@/stores/permission'
import type { MenuOptions } from '@/types/modules/menu'
import { getWorkspacePages } from '@/utils/d_route'
import { getRegisteredView, isDynamicRouterReady } from './dynamicRouter'
import { isPreviewPath } from './previewRouter'
import { normalizeAbsoluteRoutePath } from './d_routeRecords'

const PREFETCH_GAP = 100
const LIGHT_PAGE_BYTES = 64 * 1024
const BATCH_SIZE = 3

const canPrefetch = () =>
  shouldPrefetchRoutes(
    browserNavigator?.connection,
    browserNavigator?.deviceMemory
  )

interface RouteAssets {
  files: string[]
  sizes: number[]
  views: Record<string, number[]>
  intent?: Record<string, number[]>
}

interface PendingPage {
  path: string
  view: string
  bytes: number
}

// 预算按文档累计。切回标签页或切换公司不会重复获得配额，主动访问不受限制。
const idleBudget = {
  bytes: 2 * 1024 * 1024,
  // 开发时没有产物体积，最多预热一批入口，避免 Vite 批量编译整个菜单。
  files: import.meta.env.DEV ? BATCH_SIZE : 80,
}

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

// 导航只标记变化，等下次预取时再核对浏览器已经加载的脚本和样式。
let resourcesChanged = true
function rememberLoadedFiles() {
  if (import.meta.env.DEV || !resourcesChanged) return
  resourcesChanged = false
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
  // 预测请求不能长期占据空闲批次。正式导航由浏览器独立加载，不受此超时限制。
  const pending = fetch(import.meta.env.BASE_URL + file, {
    priority: 'low',
    signal: AbortSignal.timeout?.(8000),
  })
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

/** 主动停留才补齐首屏异步模块，空闲队列只读静态依赖。 */
function prefetchView(view: string) {
  if (document.hidden || !canPrefetch()) return
  if (import.meta.env.DEV) return download(view.slice(1))
  rememberLoadedFiles()
  const { files, intent } = manifest()
  const targets = [...remainingFiles(view), ...(intent?.[view] ?? [])]
  return Promise.all(targets.map(i => download(files[i])))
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

// 展开目录或进入子页只记录意图，排序留到下一次空闲，避免抢占菜单交互。
let preferredPrefix = ''
export function prioritizeMenu(key: unknown) {
  preferredPrefix = typeof key === 'string' && key ? key + '/' : ''
}

/** 保留菜单最前面的两个可用入口，其余按实际剩余体积从小到大排队。 */
function orderPages(menus: MenuOptions[], current: string) {
  const pages: PendingPage[] = []
  for (const { path } of getWorkspacePages(menus)) {
    if (!path || path === current) continue
    const view = getRegisteredView(path)
    if (!view) continue
    const bytes = import.meta.env.DEV ? 0 : bytesOf(remainingFiles(view))
    if (import.meta.env.DEV || bytes) pages.push({ path, view, bytes })
  }
  if (import.meta.env.DEV) return pages
  const front = pages.splice(0, 2)
  return front.concat(pages.sort((a, b) => a.bytes - b.bytes))
}

/** 大页面只取入口和样式；相邻菜单共用的资源在半数剩余额度内一起准备。 */
function idleFiles(view: string, next?: string) {
  const { files, views } = manifest()
  const targets = remainingFiles(view)
  if (bytesOf(targets) <= LIGHT_PAGE_BYTES) return targets
  const [entry] = views[view]
  const style = views[view].find(i => files[i].endsWith('.css'))
  const shared = new Set(next ? views[next] : [])
  if (bytesOf(targets.filter(i => shared.has(i))) > idleBudget.bytes / 2)
    shared.clear()
  return targets.filter(i => i === entry || i === style || shared.has(i))
}

function nextPage(queue: PendingPage[], current: string) {
  if (preferredPrefix) {
    queue.sort(
      (a, b) =>
        Number(b.path.startsWith(preferredPrefix)) -
        Number(a.path.startsWith(preferredPrefix))
    )
    preferredPrefix = ''
  }
  while (queue.length && idleBudget.files && idleBudget.bytes) {
    const { path, view } = queue.shift()!
    if (path === current) continue
    if (import.meta.env.DEV) {
      idleBudget.files--
      return [view.slice(1)]
    }
    const targets = idleFiles(view, queue[0]?.view)
    if (reserveIdleBudget(targets)) return targets.map(i => manifest().files[i])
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
  let pending: PendingPage[] | undefined
  let files: string[] = []
  let cancelTask: (() => void) | undefined
  let busy = false
  let stopped = false

  const canRun = () =>
    !stopped &&
    !navigating &&
    !document.hidden &&
    generation === permission.requestGeneration &&
    canPrefetch()

  const schedule = () => {
    if (busy || cancelTask || !canRun()) return
    if (
      files.length ||
      (idleBudget.files && idleBudget.bytes && pending?.length !== 0)
    )
      cancelTask = scheduleIdleTask(runBatch)
  }

  async function runBatch() {
    cancelTask = undefined
    if (!canRun()) return
    rememberLoadedFiles()
    const { path } = router.currentRoute.value
    pending ??= orderPages(permission.showMenuListGet, path)
    if (!files.length) files = nextPage(pending, path)
    if (!files.length) return
    busy = true
    await Promise.all(files.splice(0, BATCH_SIZE).map(download))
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
    resourcesChanged = true
    const { path } = router.currentRoute.value
    if (path === '/login' || isPreviewPath(path) || !isDynamicRouterReady()) {
      generation = undefined
      files = []
      pending = []
      return
    }
    if (generation !== permission.requestGeneration) {
      generation = permission.requestGeneration
      files = []
      pending = undefined
    }
    prioritizeMenu(path.slice(0, path.lastIndexOf('/')))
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
    preferredPrefix = ''
    document.removeEventListener('visibilitychange', schedule)
  }
}
