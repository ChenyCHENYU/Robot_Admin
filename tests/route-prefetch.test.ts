/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-08-09 17:52:42
 * @FilePath: \Robot_Admin\tests\route-prefetch.test.ts
 * @Description: 路由预取清单与网络策略测试
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */

import { describe, expect, test } from 'bun:test'
import type { Rolldown } from 'vite'
import { shouldPrefetchHeavyRoutes } from '../src/config/heavyPages'
import { routeAssetsPlugin } from '../src/config/vite/viteBuildConfig'

test('路由预热覆盖完整静态脚本和样式，排除首屏、外部文件及嵌套懒加载', () => {
  const view = '/src/views/home/index.vue'
  const layout = '/src/components/global/C_Layout/index.vue'
  const preview = '/src/views/demo/32-file-preview/index.vue'
  const graph = '/src/views/demo/29-antv-x6-editor/index.vue'
  const chunk = (
    fileName: string,
    imports: string[],
    css: string[],
    facadeModuleId?: string
  ) =>
    ({
      type: 'chunk',
      fileName,
      code: '测试',
      imports,
      dynamicImports: ['editor.js'],
      isDynamicEntry: Boolean(facadeModuleId),
      facadeModuleId,
      viteMetadata: { importedCss: new Set(css) },
    }) as Rolldown.OutputChunk

  const entry = chunk('app.js', ['base.js'], [])
  entry.isEntry = true
  entry.facadeModuleId = '/project/index.html'
  const chunks = [
    entry,
    chunk('base.js', [], ['base.css']),
    chunk(
      'home.js',
      ['widget.js', 'base.js', 'external.js'],
      ['home.css'],
      view
    ),
    chunk('layout.js', ['widget.js'], [], layout),
    chunk('login.js', ['base.js'], ['login.css'], '/src/views/login/index.vue'),
    chunk('widget.js', ['shared.js'], ['widget.css']),
    chunk('shared.js', ['widget.js'], ['shared.css', 'widget.css']),
    chunk('editor.js', [], ['editor.css']),
    chunk('graph.js', [], [], graph),
    chunk('diagram.js', ['canvas.js'], [], '/naive-ui-components/dist/BPMN.js'),
    chunk('canvas.js', [], ['canvas.css']),
    chunk('preview.js', [], [], preview),
    chunk('word.js', ['zip.js'], [], '/node_modules/mammoth/lib/index.js'),
    chunk('zip.js', [], []),
    chunk('excel.js', [], [], '/node_modules/exceljs/index.js'),
    chunk('other.js', [], [], '/naive-ui-components/dist/ER.js'),
  ]
  const page = {
    type: 'asset',
    source: '<script src="/admin/startup.js"></script><body></body>',
  } as Rolldown.OutputAsset
  const bundle = Object.fromEntries(chunks.map(file => [file.fileName, file]))
  routeAssetsPlugin.generateBundle.handler(
    {} as Rolldown.NormalizedOutputOptions,
    {
      ...bundle,
      'index.html': page,
    }
  )
  const html = String(page.source)
  expect(html).toContain('data-login="/admin/login.js /admin/login.css"')
  const { files, sizes, views } = JSON.parse(
    html.match(/id="route-assets">(.+?)<\/script>/)?.[1] ?? ''
  )
  expect(sizes).toHaveLength(files.length)
  expect(sizes[files.indexOf('home.js')]).toBe(6)
  const resolve = (path: string) => views[path].map((id: number) => files[id])
  const shared = ['widget.js', 'widget.css', 'shared.js', 'shared.css']
  expect(resolve(view)[0]).toBe('home.js')
  expect(resolve(view).sort()).toEqual(
    ['home.js', 'home.css', ...shared].sort()
  )
  expect(resolve(layout).sort()).toEqual(['layout.js', ...shared].sort())
  expect(resolve(graph)).toEqual([
    'graph.js',
    'diagram.js',
    'canvas.js',
    'canvas.css',
  ])
  expect(resolve(preview)).toEqual(['preview.js', 'word.js', 'zip.js'])
  expect(files).not.toContain('excel.js')
  expect(files).not.toContain('other.js')
  expect(files).not.toContain('editor.js')
})

describe('route prefetch network policy', () => {
  test('allows fast and unknown network conditions', () => {
    expect(shouldPrefetchHeavyRoutes()).toBe(true)
    expect(shouldPrefetchHeavyRoutes({ effectiveType: '4g' })).toBe(true)
  })

  test('respects data saver, constrained devices and slow networks', () => {
    expect(
      shouldPrefetchHeavyRoutes({ saveData: true, effectiveType: '4g' })
    ).toBe(false)
    expect(shouldPrefetchHeavyRoutes({ effectiveType: '2g' })).toBe(false)
    expect(shouldPrefetchHeavyRoutes({ effectiveType: 'slow-2g' })).toBe(false)
    expect(shouldPrefetchHeavyRoutes({ effectiveType: '3g' })).toBe(false)
    expect(shouldPrefetchHeavyRoutes(undefined, 2)).toBe(false)
  })
})
