/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-02
 * @FilePath: \Robot_Admin\src\config\vite\viteSplineRuntimePlugin.ts
 * @Description: 保留 Spline 原生模块及其同源相对导入，随正式构建发布
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import type { Plugin } from 'vite'

/** 浏览器会缓存失败的子模块。仅给建模入口传递重试参数，避免复用失败记录。 */
function prepareRuntime(source: string) {
  const output = source.replace(
    /import\((['"]\.\/process\.js['"])\)/,
    'import($1 + new URL(import.meta.url).search)'
  )
  if (output === source)
    throw new Error('Spline 建模入口已变更，请检查登录场景的重试策略')
  return output
}

/** Spline 的 runtime/physics 是独立预构建模块，保持登录时按需加载及供应商定义的相对路径。 */
export function createSplineRuntimePlugin(): Plugin {
  const runtime = '@splinetool/runtime'
  const runtimeRoot = dirname(createRequire(import.meta.url).resolve(runtime))
  const { version } = JSON.parse(
    readFileSync(join(runtimeRoot, '../package.json'), 'utf8')
  ) as { version: string }
  const runtimeUrlId = '\0robot-spline-runtime-url'
  let runtimeSource: string
  let assetDir: string
  let base = '/'

  return {
    name: 'robot-spline-runtime',
    apply: 'build',
    enforce: 'pre',
    /** 继承生产构建的部署前缀。 */
    configResolved({ base: resolvedBase }) {
      base = resolvedBase
      runtimeSource = prepareRuntime(
        readFileSync(join(runtimeRoot, 'runtime.js'), 'utf8')
      )
      const hash = createHash('sha256')
        .update(runtimeSource)
        .digest('hex')
        .slice(0, 8)
      assetDir = `js/spline/${version}-${hash}`
    },
    /** 在登录组件首次请求运行时时，加载原生 ESM 而非重复打包。 */
    resolveId(source) {
      if (source === `${runtime}?url`) return runtimeUrlId
      if (source !== runtime) return
      // 业务动态块都位于 js/，因此相对 base 下由该目录直接进入 spline/。
      const url =
        base === './' ? assetDir.replace(/^js\//, './') : `${base}${assetDir}`
      return { id: `${url}/runtime.js`, external: true }
    },
    /** 失败重试与首载使用同一份版本化文件，避免 ?url 额外打包一份运行时。 */
    load(id) {
      if (id === runtimeUrlId)
        return `export default ${JSON.stringify(base + assetDir + '/runtime.js')}`
    },
    /** 同目录输出运行时及按需模块，浏览器可继续使用原有相对导入。 */
    generateBundle() {
      for (const entry of readdirSync(runtimeRoot)) {
        if (!entry.endsWith('.js')) continue
        this.emitFile({
          type: 'asset',
          fileName: `${assetDir}/${entry}`,
          source:
            entry === 'runtime.js'
              ? runtimeSource
              : readFileSync(join(runtimeRoot, entry)),
        })
      }
    },
  }
}
