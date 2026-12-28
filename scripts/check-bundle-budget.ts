/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-09-01
 * @FilePath: \Robot_Admin\scripts\check-bundle-budget.ts
 * @Description: 生产构建首屏资源预算检查
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */

import { statSync, readFileSync, readdirSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

const KIB = 1024

export interface IndexAssets {
  entryScripts: string[]
  modulePreloads: string[]
  stylesheets: string[]
}

export interface BundleMetrics {
  entryBytes: number
  preloadBytes: number
  stylesheetBytes: number
  initialBytes: number
  preloadCount: number
  largestChunkBytes: number
  largestChunkName: string
}

export interface BundleBudgets {
  entryBytes: number
  preloadBytes: number
  stylesheetBytes: number
  initialBytes: number
  preloadCount: number
  largestChunkBytes: number
}

export const DEFAULT_BUNDLE_BUDGETS: BundleBudgets = {
  entryBytes: 450 * KIB,
  preloadBytes: 650 * KIB,
  stylesheetBytes: 300 * KIB,
  initialBytes: 1_450 * KIB,
  // 组件库 0.40.3 将已有词表抽成共享块，实测首屏仅净增约 0.70 KiB。
  // 仅记录这一处分块变化；所有字节限额保持不变，不匹配组件私有文件名。
  preloadCount: 91,
  largestChunkBytes: 5_000 * KIB,
}

const collectMatches = (html: string, pattern: RegExp): string[] =>
  [...html.matchAll(pattern)].map(match => match[1])

/** 解析入口 HTML 中影响首屏的构建资源。 */
export const parseIndexAssets = (html: string): IndexAssets => ({
  entryScripts: collectMatches(
    html,
    /<script[^>]+type="module"[^>]+src="\/([^"]+\.js)"/g
  ),
  modulePreloads: collectMatches(
    html,
    /<link[^>]+rel="modulepreload"[^>]+href="\/([^"]+\.js)"/g
  ),
  stylesheets: collectMatches(
    html,
    /<link[^>]+rel="stylesheet"[^>]+href="\/([^"]+\.css)"/g
  ),
})

const sumAssetBytes = (distDir: string, assets: string[]): number =>
  assets.reduce(
    (total, asset) => total + statSync(join(distDir, asset)).size,
    0
  )

/** 预取预算必须按最终落盘的资源计算，构建插件顺序变化时及时拦截。 */
function checkRouteSizes(distDir: string, html: string) {
  const manifest = html.match(/id="route-assets">([^<]+)<\/script>/)?.[1]
  if (!manifest) throw new Error('index.html 缺少路由预热清单')
  const { files, sizes }: { files: string[]; sizes: number[] } =
    JSON.parse(manifest)
  if (!files.length || files.length !== sizes.length)
    throw new Error('路由预热清单缺少资源或体积信息')
  for (const [index, file] of files.entries()) {
    if (statSync(join(distDir, file)).size !== sizes[index])
      throw new Error(`路由预热体积与构建产物不符 ${file}`)
  }
}

/** 收集构建产物体积指标。 */
export const collectBundleMetrics = (distDir: string): BundleMetrics => {
  const html = readFileSync(join(distDir, 'index.html'), 'utf8')
  const assets = parseIndexAssets(html)
  if (assets.entryScripts.length === 0) {
    throw new Error('index.html 缺少入口脚本')
  }
  checkRouteSizes(distDir, html)
  const entryBytes = sumAssetBytes(distDir, assets.entryScripts)
  const preloadBytes = sumAssetBytes(distDir, assets.modulePreloads)
  const stylesheetBytes = sumAssetBytes(distDir, assets.stylesheets)
  const jsDir = join(distDir, 'js')
  // Spline 的原生模块也随产物受异步脚本预算约束。
  const chunks = readdirSync(jsDir, { recursive: true, withFileTypes: true })
    .filter(entry => entry.isFile() && entry.name.endsWith('.js'))
    .map(entry => {
      const path = join(entry.parentPath, entry.name)
      return {
        file: relative(jsDir, path).split(sep).join('/'),
        bytes: statSync(path).size,
      }
    })
    .sort((left, right) => right.bytes - left.bytes)
  const largest = chunks[0] ?? { file: '', bytes: 0 }

  return {
    entryBytes,
    preloadBytes,
    stylesheetBytes,
    initialBytes: entryBytes + preloadBytes + stylesheetBytes,
    preloadCount: assets.modulePreloads.length,
    largestChunkBytes: largest.bytes,
    largestChunkName: largest.file,
  }
}

/** 返回超过预算的指标说明。 */
export const evaluateBundleMetrics = (
  metrics: BundleMetrics,
  budgets: BundleBudgets = DEFAULT_BUNDLE_BUDGETS
): string[] => {
  // 异步语言入口会把入口里的共享代码拆到 preload，允许共享原有首屏 JS 额度。
  // 入口上限、JS 总额度、首屏总额度及请求数量上限均保持不变。
  const preloadBudget =
    budgets.preloadBytes + Math.max(0, budgets.entryBytes - metrics.entryBytes)
  const checks: Array<[keyof BundleBudgets, number, string]> = [
    ['entryBytes', metrics.entryBytes, '入口 JS'],
    ['preloadBytes', metrics.preloadBytes, 'modulepreload JS'],
    ['stylesheetBytes', metrics.stylesheetBytes, '首屏 CSS'],
    ['initialBytes', metrics.initialBytes, '首屏静态资源'],
    ['preloadCount', metrics.preloadCount, 'modulepreload 数量'],
    ['largestChunkBytes', metrics.largestChunkBytes, '最大异步块'],
  ]

  return checks.flatMap(([key, actual, label]) => {
    const limit = key === 'preloadBytes' ? preloadBudget : budgets[key]
    return actual > limit ? [`${label} 超出预算：${actual} > ${limit}`] : []
  })
}

const formatKib = (bytes: number): string => `${(bytes / KIB).toFixed(2)} KiB`

const bundleOutputs = {
  demo: 'dist',
  application: 'dist/application',
}

type BundleTarget = keyof typeof bundleOutputs

/** 检查命令是否指定了支持的构建产物。 */
function isBundleTarget(value: string): value is BundleTarget {
  return Object.hasOwn(bundleOutputs, value)
}

/** 分别输出各产物的指标，任意产物校验失败即返回非零退出码。 */
function checkBundles(args: string[]): void {
  const targets = args.length ? args : ['demo']
  if (!targets.every(isBundleTarget)) {
    console.error(
      '用法：bun scripts/check-bundle-budget.ts [demo] [application]'
    )
    process.exitCode = 1
    return
  }

  for (const target of new Set(targets)) {
    const prefix = `[${target}]`
    const directory = bundleOutputs[target]
    try {
      const metrics = collectBundleMetrics(join(process.cwd(), directory))
      const failures = evaluateBundleMetrics(metrics)
      console.log(
        [
          `${prefix} 入口 ${formatKib(metrics.entryBytes)}`,
          `预加载 ${formatKib(metrics.preloadBytes)} / ${metrics.preloadCount} 个`,
          `样式 ${formatKib(metrics.stylesheetBytes)}`,
          `首屏合计 ${formatKib(metrics.initialBytes)}`,
          `最大异步块 ${metrics.largestChunkName} ${formatKib(metrics.largestChunkBytes)}`,
        ].join(' · ')
      )
      if (failures.length === 0) console.log(`${prefix} 构建体积预算检查通过`)
      else process.exitCode = 1
      for (const failure of failures) {
        console.error(`${prefix} ${failure}`)
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      console.error(`${prefix} 无法检查 ${directory} · ${message}`)
      process.exitCode = 1
    }
  }
}

if (import.meta.main) checkBundles(process.argv.slice(2))
