/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-02
 * @FilePath: \\Robot_Admin\\tests\\mach-table-local-alias.test.ts
 * @Description: 验证 MachTable 联调时主入口、可选功能和样式来自同一源码仓库
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import { expect, test } from 'bun:test'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

const core = '@agile-team/mach-table'
const vue = '@agile-team/mach-table-vue'
const source = new URL(
  '../src/config/vite/localPackagesAlias.ts',
  import.meta.url
)
const sourcePaths = {
  [core]: 'packages/core/src/index.ts',
  [`${core}/adapter`]: 'packages/core/src/adapter.ts',
  [`${core}/ordering`]: 'packages/core/src/ordering.ts',
  [`${core}/multi-range`]: 'packages/core/src/multiRange.ts',
  [vue]: 'packages/vue/src/index.ts',
  [`${vue}/ordering`]: 'packages/vue/src/ordering.ts',
  [`${vue}/business`]: 'packages/vue/src/business.ts',
  [`${vue}/import`]: 'packages/vue/src/import.ts',
  [`${vue}/styles.css`]: 'packages/core/styles/mach-table.css',
  [`${vue}/styles/workbench.css`]: 'packages/core/styles/workbench.css',
} as const

/** 在独立进程读取环境，避免受测试文件导入顺序和本机仓库路径影响。 */
function resolveLocalEntries(root: string, enabled: boolean) {
  const specifiers = Object.keys(sourcePaths)
  const result = Bun.spawnSync(
    [
      process.execPath,
      '-e',
      `import { getLocalPackagesAlias } from ${JSON.stringify(source.href)}
    const aliases = getLocalPackagesAlias()
    const paths = ${JSON.stringify(specifiers)}.map(id => [id,
      aliases.find(alias => alias.find.test(id))?.replacement ?? null])
    console.log(JSON.stringify(Object.fromEntries(paths)))`,
    ],
    {
      env: {
        ...process.env,
        USE_LOCAL_PACKAGES: 'false',
        USE_LOCAL_COMPONENTS: 'false',
        USE_LOCAL_PACKAGE_NAMES: '',
        USE_LOCAL_MACH_TABLE: String(enabled),
        MACH_TABLE_LOCAL_ROOT: root,
      },
    }
  )
  expect(result.exitCode).toBe(0)
  return JSON.parse(result.stdout.toString().trim().split('\n').at(-1)!)
}

test('联调沿用包公开入口，常规 npm 模式和源码缺失时保留默认解析', () => {
  const root = mkdtempSync(join(tmpdir(), 'robot-mach-table-alias-'))
  try {
    const empty = Object.fromEntries(
      Object.keys(sourcePaths).map(id => [id, null])
    )
    expect(resolveLocalEntries(root, true)).toEqual(empty)

    for (const file of Object.values(sourcePaths)) {
      const path = join(root, file)
      mkdirSync(dirname(path), { recursive: true })
      writeFileSync(path, '')
    }
    for (const [name, pkg] of [
      [core, 'core'],
      [vue, 'vue'],
    ] as const) {
      const entries = Object.keys(sourcePaths)
        .filter(id => id.startsWith(`${name}/`))
        .map(id => [`./${id.slice(name.length + 1)}`, './dist/entry.js'])
      writeFileSync(
        join(root, 'packages', pkg, 'package.json'),
        JSON.stringify({
          name,
          exports: Object.fromEntries(entries),
        })
      )
    }
    expect(resolveLocalEntries(root, false)).toEqual(empty)
    expect(resolveLocalEntries(root, true)).toEqual(
      Object.fromEntries(
        Object.entries(sourcePaths).map(([name, path]) => [
          name,
          join(root, path),
        ])
      )
    )
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
