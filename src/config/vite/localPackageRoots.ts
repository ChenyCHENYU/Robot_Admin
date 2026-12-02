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

export const naiveUiComponentsRoot = resolve(
  projectRoot,
  process.env.NAIVE_UI_COMPONENTS_LOCAL_ROOT ||
    localEnv.NAIVE_UI_COMPONENTS_LOCAL_ROOT ||
    '../naive-ui-components'
)
export const machTableRoot = resolve(
  projectRoot,
  process.env.MACH_TABLE_LOCAL_ROOT ||
    localEnv.MACH_TABLE_LOCAL_ROOT ||
    '../MachTable'
)
