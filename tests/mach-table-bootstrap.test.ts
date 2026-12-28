/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-11-12
 * @FilePath: \Robot_Admin\tests\mach-table-bootstrap.test.ts
 * @Description: 网格外观集中配置与异步插件启动边界回归
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import { expect, test } from 'bun:test'
import { createApp } from 'vue'
import {
  normalizeMachTableConfig,
  resolveMachTableGridOptions,
} from '@agile-team/mach-table/adapter'
import { setupMachTable } from '../src/plugins/mach-table'
import machTableConfig from '../src/config/mach-table'

test('全局统一密度、条纹、边框和数字分页，保留按内容测宽及内置场景行为', () => {
  expect(machTableConfig.defaults).toEqual({
    size: 'compact',
    stripedRows: true,
    showCellBorders: true,
    pagination: { variant: 'numbered' },
  })
  expect('defaultPreset' in machTableConfig).toBe(false)
})

test('产销预设继承数字分页和表头能力，并保留明细与主列表的布局差异', () => {
  const config = normalizeMachTableConfig(machTableConfig)
  const plan = resolveMachTableGridOptions(
    config,
    ['list', 'production', 'production-paged'],
    { columnLayout: 'normal' }
  ).options
  expect(plan).toMatchObject({
    rowKey: 'id',
    rowHeight: 30,
    headerHeight: 36,
    defaultColDef: { minWidth: 88, filter: true },
    columnLayout: 'normal',
    pagination: {
      variant: 'numbered',
      pageSize: 10,
      pageSizeOptions: [10, 20, 50],
    },
  })
  const manufacturing = resolveMachTableGridOptions(
    config,
    ['list', 'manufacturing-paged'],
    {}
  ).options
  expect(manufacturing).toMatchObject({
    headerHeight: 32,
    defaultColDef: { minWidth: 72, filter: false, sortable: false },
    pagination: { variant: 'numbered', showTotal: true, showPageJump: true },
  })
  const detail = resolveMachTableGridOptions(
    config,
    ['list', 'production-content'],
    {}
  ).options
  expect(detail).toMatchObject({
    domLayout: 'autoHeight',
    pagination: false,
    maxBodyHeight: 330,
  })

  const remotePager = { mode: 'server', pageSize: 4, total: 9 } as const
  const remoteDetail = resolveMachTableGridOptions(
    config,
    ['list', 'production-remote', 'compact-pagination'],
    { pagination: remotePager }
  ).options
  expect(remoteDetail).toMatchObject({
    multiSort: true,
    defaultColDef: { minWidth: 88, sortable: true, filter: false },
    pagination: { ...remotePager, variant: 'classic' },
  })
})

test('一次安装官方异步插件，启动入口不直接引入同步网格或 Core', async () => {
  const app = createApp({ render: () => null })
  setupMachTable(app)
  const component = app.component('MachTable') as
    { __asyncLoader?: () => Promise<unknown> } | undefined
  expect(typeof component?.__asyncLoader).toBe('function')
  const plugin = await Bun.file(
    new URL('../src/plugins/mach-table.ts', import.meta.url)
  ).text()
  expect(plugin).toContain("from '@agile-team/mach-table-vue/async'")
  expect(plugin).not.toMatch(/from ['"]@agile-team\/mach-table(?:-vue)?['"]/)
  const config = await Bun.file(
    new URL('../src/config/mach-table.ts', import.meta.url)
  ).text()
  expect(config).toMatch(/^import type .*MachTableRuntimeConfig/m)
  expect(config).not.toMatch(/^import(?!\s+type\b).*@agile-team\/mach-table/m)
  const main = await Bun.file(new URL('../src/main.ts', import.meta.url)).text()
  expect(main.match(/setupMachTable\(app\)/g)).toHaveLength(1)
  expect(main.indexOf('setupMachTable(app)')).toBeLessThan(
    main.indexOf("app.mount('#app')")
  )
})
