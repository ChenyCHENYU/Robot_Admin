/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2025-06-17 15:23:35
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2025-06-17 16:48:21
 * @FilePath: \Robot_Admin\src\config\vite\viteComponentsConfig.ts
 * @Description: Vite 组件自动导入配置
 * Copyright (c) 2025 by CHENY, All Rights Reserved 😎.
 */

import { resolve } from 'node:path'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import Components from 'unplugin-vue-components/vite'
import { NaiveUiResolver } from 'unplugin-vue-components/resolvers'
import { naiveUiComponentsRoot } from './localPackageRoots.ts'
const PKG = '@robot-admin/naive-ui-components'

// native 配置重载不会清理 Node 的 ESM 缓存；按真实安装版本加载 resolver。
// 继续使用包提供的解析规则，避免项目复制一份组件清单或样式规则。
const installedPackageRoot = resolve(process.cwd(), 'node_modules', PKG)
const installedVersion = JSON.parse(
  readFileSync(resolve(installedPackageRoot, 'package.json'), 'utf8')
).version as string
const resolverUrl = pathToFileURL(
  resolve(installedPackageRoot, 'dist/resolver.js')
)
resolverUrl.searchParams.set('version', installedVersion)
const { componentNames, RobotNaiveUiResolver } = (await import(
  resolverUrl.href
)) as typeof import('@robot-admin/naive-ui-components/resolver')

const isLocalMode =
  process.env.USE_LOCAL_COMPONENTS === 'true' ||
  process.env.USE_LOCAL_PACKAGES === 'true'

/**
 * 优先扫描本地组件目录（源码最新，npm 版本可能滞后于本地构建）。
 * 本地目录不存在时（CI/纯 npm 环境）回退到已安装包的 componentNames。
 * 无论哪种模式均保持 libraryComponents 与实际组件集同步。
 */
const libraryComponentNames: readonly string[] = (() => {
  const dir = resolve(naiveUiComponentsRoot, 'src/components')
  if (isLocalMode && existsSync(dir)) {
    return readdirSync(dir).filter(
      n => n.startsWith('C_') && !n.startsWith('_')
    )
  }
  return componentNames
})()

/** 已迁移到组件库的组件集合 — fallback resolver 必须跳过 */
const libraryComponents = new Set<string>(libraryComponentNames)

export const projectComponentGlobs = [
  'src/components/global/C_*/index.vue',
  'src/components/local/c_*/index.vue',
]

/** 类型不依赖某次构建实际加载了哪些路由，测试也可输出到独立临时目录。 */
export const createComponentsConfig = (
  dts: string | false = 'src/types/components.d.ts'
) =>
  Components({
    dts,
    // overwrite 是构建默认行为；固定已安装库的公开类型，窄入口也不会裁掉业务组件。
    types: libraryComponentNames.map(name => ({
      from: `${PKG}/${name}`,
      names: [name],
    })),
    // 项目级组件按目录名导入，views 私有组件由所属模块显式引用。
    globs: projectComponentGlobs,
    resolvers: [
      NaiveUiResolver(),
      // 源码联调使用本地目录扫描的组件名，支持尚未发布的组件。
      // 正式模式: 使用已发布的 RobotNaiveUiResolver
      isLocalMode
        ? (name: string) =>
            libraryComponents.has(name)
              ? {
                  name,
                  from: `${PKG}/${name}`,
                  // 源码 SFC 已包含组件自身样式；C_Map 还依赖发布包聚合的
                  // Leaflet CSS 与图片资源，本地模式也必须显式加载该入口。
                  sideEffects:
                    name === 'C_Map' ? `${PKG}/C_Map/style.css` : undefined,
                }
              : undefined
        : RobotNaiveUiResolver({ importStyle: 'base' }),
      // 项目历史模板仍使用 <Icon icon="..." />；直接解析到已安装的
      // @iconify/vue，不恢复 unplugin-icons，也不增加新的转换或依赖成本。
      componentName =>
        componentName === 'Icon'
          ? {
              name: 'Icon',
              from: '@iconify/vue',
            }
          : undefined,
    ],
    directives: true, // 自动导入指令，默认目录为 src/directives
  })

export default createComponentsConfig()
