/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-02
 * @FilePath: \Robot_Admin\src\config\vite\localPackageRoots.ts
 * @Description: Vite 与 TypeScript 共用的本地联调仓库目录
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseEnv } from 'node:util'

const projectRoot = fileURLToPath(new URL('../../../', import.meta.url))
const envFile = resolve(projectRoot, '.env.local')
// Playwright 和 Node 启动 Vite 时也读取同一份本机路径配置。
const localEnv = existsSync(envFile)
  ? parseEnv(readFileSync(envFile, 'utf8'))
  : {}

export const naiveUiComponentsName = '@robot-admin/naive-ui-components'
export const installedNaiveUiComponentsRoot = resolve(
  projectRoot,
  'node_modules',
  naiveUiComponentsName
)

/** 同一工作树可切换 UI 分支，按包身份决定是否联调该目录。 */
function resolveNaiveUiComponentsSource(): string | undefined {
  if (
    process.env.USE_LOCAL_COMPONENTS !== 'true' &&
    process.env.USE_LOCAL_PACKAGES !== 'true'
  )
    return
  const root = resolve(
    projectRoot,
    process.env.NAIVE_UI_COMPONENTS_LOCAL_ROOT ||
      localEnv.NAIVE_UI_COMPONENTS_LOCAL_ROOT ||
      '../naive-ui-components'
  )
  try {
    const manifest = JSON.parse(
      readFileSync(resolve(root, 'package.json'), 'utf8')
    )
    if (
      manifest.name === naiveUiComponentsName &&
      existsSync(resolve(root, 'src/index.ts')) &&
      existsSync(resolve(root, 'src/components'))
    )
      return root
  } catch {
    /* 缺少可读的包清单时使用项目依赖。 */
  }
  console.warn(
    `本地目录 ${root} 未提供 ${naiveUiComponentsName} 源码，使用项目已安装版本。`
  )
}

export const naiveUiComponentsRoot = resolveNaiveUiComponentsSource()
export const machTableRoot = resolve(
  projectRoot,
  process.env.MACH_TABLE_LOCAL_ROOT ||
    localEnv.MACH_TABLE_LOCAL_ROOT ||
    '../MachTable'
)
