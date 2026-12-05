/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-03 10:18:24
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2026-12-03 10:18:24
 * @FilePath: \\Robot_Admin\\e2e\\production-replica-ledgers.pw.ts
 * @Description: 复刻账册编辑器、页签和钢水转移上下文回归
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import { expect, test } from '@playwright/test'
import { installMockAdminSession } from './auth-fixture'

const ledgers = [
  { route: 'ladle', title: '新增钢包' },
  { route: 'base-data/base-master', title: '新增原物料主档' },
  { route: 'base-data/material-source', title: '新增ID料源定义' },
  { route: 'base-data/smelting-time', title: '新增机台工艺时间查询' },
]

for (const { route, title } of ledgers) {
  test(`${title}使用本地编辑器并可正常关闭`, async ({ page }) => {
    await installMockAdminSession(page)
    await page.goto(`/#/production-sales/replica-demo/${route}`)
    await page.getByRole('button', { name: '新增', exact: true }).click()
    const editor = page.locator('.c-form-modal')
    await expect(editor.getByText(title, { exact: true })).toBeVisible()
    await editor.getByRole('button', { name: '取消', exact: true }).click()
    await expect(editor).toBeHidden()
  })
}

test('钢水转移的源炉次需主动选中，关闭编辑仍保留来源', async ({ page }) => {
  await installMockAdminSession(page)
  await page.goto('/#/production-sales/replica-demo/transfer')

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
