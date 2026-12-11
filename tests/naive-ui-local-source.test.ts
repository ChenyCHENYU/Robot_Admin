/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-11 13:35:00
 * @FilePath: \Robot_Admin\tests\naive-ui-local-source.test.ts
 * @Description: 核对本地组件包身份、源码别名、扫描和公开样式回退
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import { expect, test } from 'bun:test'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const expectedPackage = '@robot-admin/naive-ui-components'

/** 用相同源码结构区分两个包，独立进程保证每种运行模式重新读取配置。 */
function probe(root: string, local: boolean) {
  const result = Bun.spawnSync(
    [
      process.execPath,
      '-e',
      `
    import { getLocalPackagesAlias } from './src/config/vite/localPackagesAlias'
    import createServerConfig from './src/config/vite/viteServerConfig'
    import { prepareTypes } from './scripts/prepare-types'
    import { join } from 'node:path'
    const root = process.env.NAIVE_UI_COMPONENTS_LOCAL_ROOT
    const output = join(root, 'declarations')
    await prepareTypes(output)
    const text = await Bun.file(join(output, 'components.d.ts')).text()
    const aliases = getLocalPackagesAlias()
    const alias = id => aliases.some(entry => entry.find.test(id))
    const modules = ['data', 'workflows', 'config'].map(name =>
      aliases.find(entry => entry.find.test('@robot-admin/naive-ui-components/' + name))?.replacement ?? null)
    console.log(JSON.stringify({
      alias: alias('@robot-admin/naive-ui-components'),
      style: alias('@robot-admin/naive-ui-components/C_Table/style.css'),
      allowed: createServerConfig().fs.allow.includes(root),
      modules,
      fixture: text.includes('C_LocalProbe'),
      installed: text.includes('C_FormModal')
    }))
  `,
    ],
    {
      env: {
        ...process.env,
        NAIVE_UI_COMPONENTS_LOCAL_ROOT: root,
        USE_LOCAL_COMPONENTS: String(local),
        USE_LOCAL_PACKAGES: 'false',
        USE_LOCAL_PACKAGE_NAMES: '',
        USE_LOCAL_MACH_TABLE: 'false',
      },
    }
  )
  if (result.exitCode) throw new Error(result.stderr.toString())
  return JSON.parse(result.stdout.toString().trim().split('\n').at(-1)!)
}

test('组件联调仅扫描同名源码，异名包和常规模式使用安装包与正式样式', () => {
  const root = mkdtempSync(join(tmpdir(), 'robot-ui-source-'))
  const manifest = join(root, 'package.json')
  try {
    mkdirSync(join(root, 'src/components/C_LocalProbe'), { recursive: true })
    writeFileSync(join(root, 'src/index.ts'), 'export {}')
    const moduleSources = ['data.ts', 'workflows.ts', 'public-config.ts'].map(
      file => join(root, 'src', file)
    )
    for (const path of moduleSources) writeFileSync(path, 'export {}')
    const exports = Object.fromEntries(
      ['data', 'workflows', 'config'].map(name => [
        `./${name}`,
        `./dist/${name}.js`,
      ])
    )
    const installed = {
      alias: false,
      style: false,
      allowed: false,
      modules: [null, null, null],
      fixture: false,
      installed: true,
    }
    writeFileSync(
      manifest,
      JSON.stringify({ name: '@robot-admin/element-plus-components', exports })
    )
    expect(probe(root, true)).toEqual(installed)
    writeFileSync(manifest, JSON.stringify({ name: expectedPackage, exports }))
    expect(probe(root, true)).toEqual({
      alias: true,
      style: true,
      allowed: true,
      modules: moduleSources,
      fixture: true,
      installed: false,
    })
    expect(probe(root, false)).toEqual(installed)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}, 15_000)
