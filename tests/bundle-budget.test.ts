/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-09-01
 * @FilePath: \Robot_Admin\tests\bundle-budget.test.ts
 * @Description: 构建体积预算解析与判定测试
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */

import { describe, expect, test } from 'bun:test'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  evaluateBundleMetrics,
  parseIndexAssets,
  type BundleMetrics,
} from '../scripts/check-bundle-budget'

describe('bundle budget', () => {
  test('共享代码移到 preload 不增加总 JS 预算，也不放宽请求数量', () => {
    const budgets = {
      entryBytes: 100,
      preloadBytes: 100,
      stylesheetBytes: 100,
      initialBytes: 300,
      preloadCount: 5,
      largestChunkBytes: 100,
    }
    const metrics: BundleMetrics = {
      entryBytes: 20,
      preloadBytes: 180,
      stylesheetBytes: 80,
      initialBytes: 280,
      preloadCount: 3,
      largestChunkBytes: 70,
      largestChunkName: 'feature.js',
    }
    expect(evaluateBundleMetrics(metrics, budgets)).toEqual([])
    expect(
      evaluateBundleMetrics({ ...metrics, preloadBytes: 181 }, budgets)[0]
    ).toContain('modulepreload JS')
    expect(
      evaluateBundleMetrics({ ...metrics, preloadCount: 6 }, budgets)[0]
    ).toContain('modulepreload 数量')
  })
  test('解析入口、预加载和样式资源', () => {
    const assets = parseIndexAssets(`
      <script type="module" crossorigin src="/js/index-a.js"></script>
      <link rel="modulepreload" crossorigin href="/js/vendor-b.js">
      <link rel="stylesheet" crossorigin href="/assets/index-c.css">
    `)

    expect(assets.entryScripts).toEqual(['js/index-a.js'])
    expect(assets.modulePreloads).toEqual(['js/vendor-b.js'])
    expect(assets.stylesheets).toEqual(['assets/index-c.css'])
  })

  test('只报告超过预算的指标', () => {
    const metrics: BundleMetrics = {
      entryBytes: 101,
      preloadBytes: 90,
      stylesheetBytes: 80,
      initialBytes: 271,
      preloadCount: 3,
      largestChunkBytes: 70,
      largestChunkName: 'feature.js',
    }
    const failures = evaluateBundleMetrics(metrics, {
      entryBytes: 100,
      preloadBytes: 100,
      stylesheetBytes: 100,
      initialBytes: 300,
      preloadCount: 5,
      largestChunkBytes: 100,
    })

    expect(failures).toHaveLength(1)
    expect(failures[0]).toContain('入口 JS')
  })

  test('分别检查两套产物，业务构建缺失或超限都会失败', () => {
    const root = mkdtempSync(join(tmpdir(), 'robot-bundle-budget-'))
    const script = fileURLToPath(
      new URL('../scripts/check-bundle-budget.ts', import.meta.url)
    )
    const check = (...targets: string[]) =>
      Bun.spawnSync([process.execPath, script, ...targets], { cwd: root })
    const writeEntry = (target: string, bytes: number) => {
      mkdirSync(join(root, target, 'js'), { recursive: true })
      writeFileSync(
        join(root, target, 'index.html'),
        `<script type="module" src="/js/index.js"></script>
        <script type="application/json" id="route-assets">{"files":["js/page.js"],"sizes":[6]}</script>`
      )
      writeFileSync(join(root, target, 'js/index.js'), Buffer.alloc(bytes))
      writeFileSync(join(root, target, 'js/page.js'), '测试')
    }

    try {
      writeEntry('dist', 100)
      expect(check().exitCode).toBe(0)

      const missing = check('demo', 'application')
      expect(missing.exitCode).toBe(1)
      expect(missing.stdout.toString()).toContain('[demo] 构建体积预算检查通过')
      expect(missing.stderr.toString()).toContain('[application] 无法检查')

      writeEntry('dist/application', 451 * 1024)
      const oversized = check('demo', 'application')
      expect(oversized.exitCode).toBe(1)
      expect(oversized.stdout.toString()).toContain(
        '[demo] 构建体积预算检查通过'
      )
      expect(oversized.stderr.toString()).toContain(
        '[application] 入口 JS 超出预算'
      )

      writeEntry('dist/application', 200)
      const vendorDir = join(root, 'dist/application/js/spline/test')
      mkdirSync(vendorDir, { recursive: true })
      writeFileSync(join(vendorDir, 'runtime.js'), Buffer.alloc(5_001 * 1024))
      const oversizedRuntime = check('application')
      expect(oversizedRuntime.exitCode).toBe(1)
      expect(oversizedRuntime.stdout.toString()).toContain(
        'spline/test/runtime.js'
      )
      expect(oversizedRuntime.stderr.toString()).toContain(
        '最大异步块 超出预算'
      )
      writeFileSync(join(vendorDir, 'runtime.js'), Buffer.alloc(300))
      const passing = check('demo', 'application')
      expect(passing.exitCode).toBe(0)
      expect(passing.stdout.toString()).toContain(
        '[application] 构建体积预算检查通过'
      )

      writeFileSync(join(root, 'dist/application/js/page.js'), '体积已变化')
      const stale = check('application')
      expect(stale.exitCode).toBe(1)
      expect(stale.stderr.toString()).toContain(
        '路由预热体积与构建产物不符 js/page.js'
      )
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })
})
