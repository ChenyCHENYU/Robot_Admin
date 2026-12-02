/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-10-12
 * @FilePath: \Robot_Admin\e2e\mach-table-widths.pw.ts
 * @Description: MachTable 容器宽度、内容自适应与列偏好回归
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import { expect, test, type Page } from '@playwright/test'
import { installMockAdminSession } from './auth-fixture'
import { buildTablePreferenceScope } from '../src/utils/d_tablePreferences'

const route = '/#/demo/table-manage/mach-table'
const preferenceScope = buildTablePreferenceScope({
  userId: 'mock-user:cheny',
  tenantId: 'jiangsu-jinheng',
  companyId: 'nanjing',
})!
const preferenceKey = `mach-table:grid-state:${JSON.stringify([
  preferenceScope,
  'robot-admin:demo:mach-table:orders:v3',
])}`
const header = (page: Page, id: string) =>
  page.locator(`.mach-header-cell[data-col-id="${id}"]`)

const layout = (page: Page) =>
  page.locator('.mach-root').evaluate(root => {
    const viewport = root.querySelector<HTMLElement>(
      '.mach-body-viewport--scroll'
    )!
    const headers = Array.from(
      root.querySelectorAll<HTMLElement>('.mach-header-cell[data-col-id]')
    )
    const widths = Object.fromEntries(
      headers.map(cell => [
        cell.dataset.colId!,
        cell.getBoundingClientRect().width,
      ])
    )
    const centerHeaders = headers.filter(cell =>
      cell.closest('.mach-pane--center')
    )
    return {
      available: viewport.clientWidth,
      filled: centerHeaders.reduce(
        (sum, cell) => sum + cell.getBoundingClientRect().width,
        0
      ),
      scrollWidth: viewport.scrollWidth,
      widths,
    }
  })

const expectFilled = async (page: Page) => {
  await expect
    .poll(async () => {
      const state = await layout(page)
      return Math.abs(state.available - state.filled)
    })
    .toBeLessThan(2)
}

test.beforeEach(async ({ page }) => {
  await installMockAdminSession(page)
  await page.setViewportSize({ width: 1920, height: 1080 })
  await page.goto(route)
  await expect(header(page, 'customer')).toBeVisible()
})

test('固定列只扣一次，宽屏填满、短内容列受限，窄屏保留最小宽度', async ({
  page,
}) => {
  await expect(header(page, 'idx')).toHaveCount(1)
  await expect(header(page, 'idx')).toContainText('序号')
  await expect(
    page.locator('.mach-header-cell').filter({ hasText: /^序号$/ })
  ).toHaveCount(1)
  await expect(
    page.locator('.mach-cell[data-col-id="quantity"]').first()
  ).toHaveCSS('justify-content', 'center')
  await expect(
    page.locator('.mach-cell[data-col-id="amount"]').first()
  ).toHaveCSS('justify-content', 'center')
  await expectFilled(page)
  const initial = (await layout(page)).widths
  const indexWidth = initial.idx!
  expect(indexWidth).toBeGreaterThanOrEqual(52)
  expect(indexWidth).toBeLessThanOrEqual(60)
  // 连续缩放验证同一表格实例，等待前一次布局完成。
  await [1920, 2560, 3440, 1920].reduce(async (previous, width) => {
    await previous
    await page.setViewportSize({ width, height: 1080 })
    await expectFilled(page)
    const state = await layout(page)
    expect(state.widths.sel).toBe(40)
    expect(state.widths.idx).toBe(indexWidth)
    expect(state.widths.op).toBe(126)
    expect(state.widths.quantity).toBeLessThanOrEqual(128.1)
    expect(state.widths.status).toBeLessThanOrEqual(160.1)
    if (width === 3440) {
      // 可伸展的业务列按内容基准分余量，金额和日期也能增长。
      for (const id of [
        'customer',
        'product',
        'amount',
        'progress',
        'updatedAt',
      ]) {
        expect(state.widths[id]).toBeGreaterThan(initial[id]! + 50)
      }
      const amountScale = state.widths.amount! / initial.amount!
      expect(state.widths.product! / initial.product!).toBeCloseTo(
        amountScale,
        1
      )
    }
  }, Promise.resolve())
  await page.setViewportSize({ width: 1200, height: 900 })
  await expect
    .poll(async () => (await layout(page)).scrollWidth)
    .toBeGreaterThan((await layout(page)).available)
  const narrow = await layout(page)
  expect(narrow.widths.customer).toBeGreaterThanOrEqual(140)
  expect(narrow.widths.product).toBeGreaterThanOrEqual(165)
  expect(narrow.widths.amount).toBeGreaterThanOrEqual(138)

  const viewport = page.locator('.mach-body-viewport--scroll')
  await viewport.hover()
  await page.mouse.wheel(narrow.scrollWidth, 0)
  await expect
    .poll(() => viewport.evaluate(el => el.scrollLeft))
    .toBeGreaterThan(0)
  await page.mouse.wheel(narrow.scrollWidth, 0)
  await expect
    .poll(() =>
      viewport.evaluate(el => el.scrollWidth - el.clientWidth - el.scrollLeft)
    )
    .toBeLessThan(2)
  await expect(header(page, 'updatedAt')).toBeInViewport({ ratio: 0.95 })
  await expect(header(page, 'op')).toBeInViewport({ ratio: 0.95 })
})

test('功能配置可切换自然列宽与比例铺满，再恢复默认内容自适应', async ({
  page,
}) => {
  await page.setViewportSize({ width: 2560, height: 1080 })
  await expectFilled(page)
  await page.getByRole('button', { name: '功能配置', exact: true }).click()
  const drawer = page.locator('.mach-feature-drawer')
  const picker = drawer
    .locator('.n-form-item')
    .filter({ hasText: '列宽布局' })
    .locator('.n-select')
  await expect(picker).toContainText('按内容自适应（默认）')

  await picker.click()
  await page.getByText('保留自然宽度', { exact: true }).click()
  await expect
    .poll(async () => {
      const state = await layout(page)
      return state.available - state.filled
    })
    .toBeGreaterThan(100)

  await picker.click()
  await page.getByText('按比例铺满', { exact: true }).click()
  await expectFilled(page)
  await drawer
    .getByRole('button', { name: '恢复推荐配置', exact: true })
    .click()
  await expect(picker).toContainText('按内容自适应（默认）')
  await expectFilled(page)
})

test('自适应和容器缩放填满，手动拖拽只改变当前列并保留偏好', async ({
  page,
}) => {
  await header(page, 'customer').locator('.mach-menu-btn').click()
  await page.getByRole('button', { name: '全部自适应', exact: true }).click()
  await expectFilled(page)
  const measured = await layout(page)
  await page.setViewportSize({ width: 2560, height: 1080 })
  await expectFilled(page)
  const wide = await layout(page)
  expect(wide.widths.customer).toBeGreaterThan(measured.widths.customer!)
  expect(wide.widths.op).toBe(126)
  await expect
    .poll(() =>
      page.evaluate(key => {
        const value = localStorage.getItem(key)
        const state = value ? JSON.parse(value).state : null
        return state?.columns.find(
          (column: { colId: string }) => column.colId === 'customer'
        )?.contentWidth
      }, preferenceKey)
    )
    .toBeGreaterThan(0)
  await page.reload()
  await expectFilled(page)
  await expect
    .poll(async () => (await layout(page)).widths.customer)
    .toBeCloseTo(wide.widths.customer!, 0)
  const customer = header(page, 'customer')
  const resize = customer.locator('.mach-header-resize')
  // 等待启动遮罩退场及手柄可交互，避免原始鼠标事件点中遮罩。
  await resize.hover()
  const before = (await customer.boundingBox())!
  const beforeDrag = await layout(page)
  const handle = (await resize.boundingBox())!
  await page.mouse.move(
    handle.x + handle.width / 2,
    handle.y + handle.height / 2
  )
  await page.mouse.down()
  await expect(page.locator('.mach-root')).toHaveClass(/mach-root--resizing/)
  await page.mouse.move(
    handle.x + handle.width / 2 + 50,
    handle.y + handle.height / 2,
    { steps: 4 }
  )
  await page.mouse.up()
  await expect(page.locator('.mach-root')).not.toHaveClass(
    /mach-root--resizing/
  )
  await expect
    .poll(async () => (await customer.boundingBox())?.width)
    .toBeCloseTo(before.width + 50, 0)
  const afterDrag = await layout(page)
  for (const [id, width] of Object.entries(beforeDrag.widths)) {
    if (id !== 'customer') expect(afterDrag.widths[id]).toBeCloseTo(width, 1)
  }
  // 单列手动加宽保留其他列的当前宽度；真实容器变宽后再按自动模式重新分配。
  expect(afterDrag.filled).toBeCloseTo(beforeDrag.filled + 50, 0)
  expect(afterDrag.scrollWidth).toBeGreaterThan(afterDrag.available)
  await page.setViewportSize({ width: 3440, height: 1080 })
  await expectFilled(page)
  await expect
    .poll(async () => (await customer.boundingBox())?.width)
    .toBeCloseTo(before.width + 50, 0)
})
