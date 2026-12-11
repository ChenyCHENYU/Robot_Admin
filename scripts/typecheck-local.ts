/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-02
 * @FilePath: \Robot_Admin\scripts\typecheck-local.ts
 * @Description: 以实际联调目录生成临时类型配置，并执行应用与 Node 类型检查
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  installedNaiveUiComponentsRoot,
  machTableRoot,
  naiveUiComponentsRoot,
} from '../src/config/vite/localPackageRoots.ts'
import localConfig from '../tsconfig/tsconfig.local.json' with { type: 'json' }
import { prepareTypes } from './prepare-types.ts'

const projectRoot = fileURLToPath(new URL('../', import.meta.url))
const configRoot = resolve(projectRoot, 'tsconfig')
const localProject = resolve(configRoot, 'tsconfig.local.json')
const checkoutRoots = [
  [
    '../../naive-ui-components/',
    naiveUiComponentsRoot ?? installedNaiveUiComponentsRoot,
  ],
  ['../../MachTable/', machTableRoot],
] as const

/** 只替换联调声明的位置，保留应用自己的别名和已安装包的解析顺序。 */
function resolveDeclaration(candidate: string): string {
  for (const [prefix, root] of checkoutRoots) {
    if (candidate.startsWith(prefix))
      return resolve(root, candidate.slice(prefix.length))
  }
  return resolve(configRoot, candidate)
}

/** 透传诊断与退出状态，确保调用方能准确判断类型检查结果。 */
function check(executable: 'vue-tsc' | 'tsc', project: string): number {
  const result = spawnSync(
    process.execPath,
    ['run', executable, '--noEmit', '-p', project],
    { cwd: projectRoot, stdio: 'inherit' }
  )
  if (result.error) throw result.error
  return result.status ?? 1
}

await prepareTypes(resolve(projectRoot, 'src/types'))

// paths 已转换为绝对路径；临时配置继续继承 include，并独立写入增量缓存。
const directory = mkdtempSync(join(tmpdir(), 'robot-admin-typecheck-'))
try {
  const project = join(directory, 'tsconfig.json')
  const paths = Object.fromEntries(
    Object.entries(localConfig.compilerOptions.paths).map(([alias, paths]) => [
      alias,
      paths.map(resolveDeclaration),
    ])
  )
  writeFileSync(
    project,
    JSON.stringify({
      extends: localProject,
      compilerOptions: {
        paths,
        tsBuildInfoFile: join(directory, 'local.tsbuildinfo'),
      },
    })
  )
  process.exitCode =
    check('vue-tsc', project) ||
    check('tsc', resolve(projectRoot, 'tsconfig/tsconfig.node.json'))
} finally {
  rmSync(directory, { recursive: true, force: true })
}
