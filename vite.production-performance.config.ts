/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-11-30
 * @FilePath: \Robot_Admin\vite.production-performance.config.ts
 * @Description: 独立生产预览构建，仅替换两个路由的演示数据规模
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import { fileURLToPath } from 'node:url'
import { defineConfig, mergeConfig, normalizePath, type Plugin } from 'vite'
import appConfig from './vite.config.ts'

const fixture = normalizePath(
  fileURLToPath(
    new URL('./e2e/fixtures/production-performance/seed.ts', import.meta.url)
  )
)
const generators = [
  {
    id: '\0benchmark:production-plans',
    caller: '/production-plan/index.vue',
    request: './data',
    module: 'production-plan/data.ts',
    original: 'createProductionPlans',
    scale: 'scaleProductionPlans',
  },
  {
    id: '\0benchmark:matrix-rows',
    caller: '/production-matrix/data.ts',
    request: './model',
    module: 'production-matrix/model.ts',
    original: 'createMatrixRows',
    scale: 'scaleMatrixRows',
  },
]

/** 只包裹本地种子函数，真实预览路由和组件仍走应用的生产构建。 */
function scaleBenchmarkFixtures(): Plugin {
  return {
    name: 'robot-production-performance-fixtures',
    apply: 'build',
    enforce: 'pre',
    /** Vue 的脚本子模块带有查询串，只按源文件路径匹配。 */
    resolveId(source, importer) {
      if (!importer) return
      return generators.find(
        ({ caller, request }) =>
          source === request &&
          normalizePath(importer).split('?')[0].endsWith(caller)
      )?.id
    },
    /** 数据入口漂移时中断性能构建，避免使用小样本测量。 */
    buildEnd(error) {
      if (error) return
      for (const { id, original, caller } of generators) {
        if (!this.getModuleInfo(id))
          this.error(`性能样本未注入 ${original}，请检查 ${caller} 的导入`)
      }
    },
    /** 保留原模块导出，并用合成种子包装对应的数据工厂。 */
    load(id) {
      const generator = generators.find(item => item.id === id)
      if (!generator) return
      const { original, scale } = generator
      const module = JSON.stringify(
        normalizePath(
          fileURLToPath(
            new URL(
              `./src/views/production-sales/${generator.module}`,
              import.meta.url
            )
          )
        )
      )
      return [
        `import { ${scale} } from ${JSON.stringify(fixture)}`,
        `import { ${original} as seed } from ${module}`,
        `export * from ${module}`,
        `export const ${original} = (...args) => ${scale}(seed(...args))`,
      ].join('\n')
    },
  }
}

export default defineConfig(async env =>
  mergeConfig(await appConfig(env), {
    plugins: [scaleBenchmarkFixtures()],
    build: {
      outDir: 'node_modules/.cache/production-performance-build',
      emptyOutDir: true,
    },
  })
)
