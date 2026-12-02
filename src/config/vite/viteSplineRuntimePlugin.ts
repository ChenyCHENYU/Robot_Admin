/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-02
 * @FilePath: \Robot_Admin\src\config\vite\viteSplineRuntimePlugin.ts
 * @Description: 保留 Spline 原生模块及其同源相对导入，随正式构建发布
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import { readFileSync, readdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import type { Plugin } from 'vite'

/** Spline 的 runtime/physics 是独立预构建模块，保持登录时按需加载及供应商定义的相对路径。 */
export function createSplineRuntimePlugin(): Plugin {
  const runtime = '@splinetool/runtime'
  const runtimeRoot = dirname(createRequire(import.meta.url).resolve(runtime))
  const { version } = JSON.parse(
    readFileSync(join(runtimeRoot, '../package.json'), 'utf8')
  ) as { version: string }
  const assetDir = `js/spline/${version}`
  let base = '/'

  return {
    name: 'robot-spline-runtime',
    apply: 'build',
    enforce: 'pre',
    /** 继承生产构建的部署前缀。 */
    configResolved({ base: resolvedBase }) {
      base = resolvedBase
    },
    /** 在登录组件首次请求运行时时，加载原生 ESM 而非重复打包。 */
    resolveId(source) {
      if (source !== runtime) return
      // 业务动态块都位于 js/，因此相对 base 下由该目录直接进入 spline/。
      const url = base === './' ? `./spline/${version}` : `${base}${assetDir}`
      return { id: `${url}/runtime.js`, external: true }
    },
    /** 同目录输出运行时及按需模块，浏览器可继续使用原有相对导入。 */
    generateBundle() {
      for (const entry of readdirSync(runtimeRoot)) {
        if (!entry.endsWith('.js')) continue
        this.emitFile({
          type: 'asset',
          fileName: `${assetDir}/${entry}`,
          source: readFileSync(join(runtimeRoot, entry)),
        })
      }
    },
  }
}
