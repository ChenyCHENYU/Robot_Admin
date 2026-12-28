/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-03 10:18:24
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2026-12-03 10:18:24
 * @FilePath: \\Robot_Admin\\e2e\\production-manufacturing-tracking.pw.ts
 * @Description: 制造执行生产跟踪的时间轴定位、工序选中与异常查看回归
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import { expect, test } from '@playwright/test'
import { installMockAdminSession } from './auth-fixture'

test('制造执行生产跟踪按时刻定位，单击选中并由键盘或双击打开异常', async ({
  page,
}) => {
  await installMockAdminSession(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/#/production-sales/manufacturing/tracking')

  const axis = page.getByRole('region', { name: '工序时间轴', exact: true })
  await expect(axis.getByText('00:00', { exact: true })).toBeVisible()
  await expect(axis.getByText('23:00', { exact: true })).toBeVisible()
  const waiting = axis.getByRole('button', { name: /L261202-43 · 电炉/ })
  const summary = page.getByRole('region', { name: '炉次摘要' })
  const details = page.getByText('工序异常明细（L261202-43 / 电炉）', {
    exact: true,
  })

  await waiting.click()
  await expect(waiting).toHaveAttribute('aria-pressed', 'true')
  await expect(summary).toContainText('L261202-43')
  await expect(details).toBeHidden()

  await waiting.press('Enter')
  await expect(details).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(details).toBeHidden()
  await waiting.dblclick()
  await expect(details).toBeVisible()
})
