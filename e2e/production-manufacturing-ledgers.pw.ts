/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-03 10:18:24
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2026-12-03 10:18:24
 * @FilePath: \\Robot_Admin\\e2e\\production-manufacturing-ledgers.pw.ts
 * @Description: 制造执行账册编辑器、页签和钢水转移上下文回归
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import { expect, test } from '@playwright/test'
import { installMockAdminSession } from './auth-fixture'

const ledgers = [
  { route: 'ladle', title: '新增钢包' },
  { route: 'base-data/base-master', title: '新增原物料主档' },
  { route: 'base-data/material-source', title: '新增物料来源' },
  { route: 'base-data/smelting-time', title: '新增机台工艺时间查询' },
]

for (const { route, title } of ledgers) {
  test(`${title}使用本地编辑器并可正常关闭`, async ({ page }) => {
    await installMockAdminSession(page)
    await page.goto(`/#/production-sales/manufacturing/${route}`)
    await page.getByRole('button', { name: '新增', exact: true }).click()
    const editor = page.locator('.c-form-modal')
    await expect(editor.getByText(title, { exact: true })).toBeVisible()
    await editor.getByRole('button', { name: '取消', exact: true }).click()
    await expect(editor).toBeHidden()
  })
}

test('钢水转移的源炉次需主动选中，关闭编辑仍保留来源', async ({ page }) => {
  await installMockAdminSession(page)
  await page.goto('/#/production-sales/manufacturing/transfer')

  const revise = page.getByRole('button', { name: '调整原实绩' })
  await expect(revise).toBeDisabled()
  await page
    .locator('.transfer-source-grid')
    .getByText('L261202-41', { exact: true })
    .click()
  await expect(revise).toBeEnabled()
  await revise.click()
  const editor = page.locator('.c-form-modal')
  await expect(editor.getByText('调整原实绩', { exact: true })).toBeVisible()
  await editor.getByRole('button', { name: '取消', exact: true }).click()
  await expect(editor).toBeHidden()
  await expect(page.locator('.transfer-current')).toContainText('L261202-41')
})

const wideLedgers = [
  {
    route: 'production-plan',
    columns: [
      ['line', 'weight', 'customer'],
      ['heatNo', 'furnace', 'target', 'process', 'status'],
    ],
  },
  {
    route: 'manufacturing/ladle',
    columns: [['ladleNo', 'onlineDate', 'vendor', 'closed']],
  },
  {
    route: 'manufacturing/tracking',
    columns: [
      ['C', 'Si', 'O'],
      ['C', 'Si', 'O'],
    ],
  },
  {
    route: 'manufacturing/base-data/base-master',
    columns: [['code', 'name', 'short']],
  },
]

for (const { route, columns } of wideLedgers) {
  test(`宽屏等比分配 · ${route}`, async ({ page }) => {
    await installMockAdminSession(page)
    await page.setViewportSize({ width: 3215, height: 1300 })
    await page.goto('/#/production-sales/' + route)
    const grids = page.locator('.mach-root:visible')
    await expect(grids).toHaveCount(columns.length)

    // 仅统计中心区，左右固定列已从可用宽度扣除。
    const measure = () =>
      grids.evaluateAll(roots =>
        roots.map(root => {
          const viewport = root.querySelector('.mach-body-viewport--scroll')!
          const cells = root.querySelectorAll<HTMLElement>(
            '.mach-pane--center .mach-header-cell--leaf[data-col-id]'
          )
          const widths = Object.fromEntries(
            Array.from(cells, cell => [
              cell.dataset.colId!,
              cell.getBoundingClientRect().width,
            ])
          )
          const filled = Object.values(widths).reduce((sum, w) => sum + w, 0)
          return { widths, gap: Math.abs(viewport.clientWidth - filled) }
        })
      )
    await expect
      .poll(async () => (await measure()).every(row => row.gap < 2))
      .toBe(true)
    const wide = await measure()
    await page.setViewportSize({ width: 2700, height: 1300 })
    await expect
      .poll(async () =>
        (await measure()).every(({ widths, gap }, index) => {
          const scales = columns[index]!.map(
            key => wide[index]!.widths[key]! / widths[key]!
          )
          return (
            gap < 2 &&
            Math.min(...scales) > 1.1 &&
            Math.max(...scales) - Math.min(...scales) < 0.03
          )
        })
      )
      .toBe(true)
  })
}
