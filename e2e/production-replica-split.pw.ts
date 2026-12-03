/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-02 18:49:06
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2026-12-03 10:18:24
 * @FilePath: \Robot_Admin\e2e\production-replica-split.pw.ts
 * @Description: 炼钢复刻页矮窗口拖动、可见行与明细滚动回归
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import { expect, test, type Locator } from '@playwright/test'
import { installMockAdminSession } from './auth-fixture'
import { expectFirstPagerUsable } from './d_paginationGeometry'

const scenarios = [
  {
    route: 'dispatch',
    separator: '计划信息与计划明细分栏',
    master: '计划信息',
    detail: '计划明细',
    record: 'JH261202-102',
    detailRecord: '261202-102-01',
    lastMasterRecord: 'JH261202-111',
    lastDetailRecord: '261202-102-13',
  },
  {
    route: 'heat-confirm',
    separator: '炉次确认与物件明细分栏',
    master: '炉次确认列表',
    detail: '炉次明细列表',
    record: 'L261202-42',
    detailRecord: 'L261202-42-01',
    lastMasterRecord: 'L261202-50',
    lastDetailRecord: 'L261202-42-12',
  },
] as const

const footerDragHeights = [820, 740] as const

const searchField = (form: Locator, label: string) =>
  form
    .locator('.form-item-input')
    .filter({ has: form.page().getByText(label, { exact: true }) })
    .locator('input')

/** 虚拟列表会渲染视口外的行，按实际高度判断完整可见的记录。 */
const countVisibleRows = (table: Locator) =>
  table.evaluate(element => {
    const viewport = element.querySelector('.mach-body-viewport--scroll')!
    const { top } = viewport.getBoundingClientRect()
    const bottom = top + viewport.clientHeight
    return [
      ...element.querySelectorAll('.mach-pane--center .mach-row[data-id]'),
    ].filter(row => {
      const bounds = row.getBoundingClientRect()
      return bounds.top >= top - 0.5 && bounds.bottom <= bottom + 0.5
    }).length
  })

/** 直接读取真实命中点，避免定位器交互自动滚动而掩盖裁切。 */
const hitPoint = (target: Locator) =>
  target.evaluate(element => {
    const { x, y, width, height } = element.getBoundingClientRect()
    const point = { x: x + width / 2, y: y + height / 2 }
    return element.contains(document.elementFromPoint(point.x, point.y))
      ? point
      : null
  })

/** 验证整个箭头可见，且中心可直接点击。 */
async function expectArrowReachable(button: Locator) {
  await expect(button).toBeInViewport({ ratio: 1 })
  await expect.poll(() => hitPoint(button)).not.toBeNull()
}

/** 使用滚轮到达表格自己的滚动边界，兼容需要分多次滚轮输入的浏览器。 */
async function scrollTable(table: Locator, delta: number) {
  const viewport = table.locator('.mach-body-viewport--scroll')
  await viewport.hover()
  await expect
    .poll(async () => {
      const remaining = await viewport.evaluate(
        (el, movement) =>
          movement > 0
            ? el.scrollHeight - el.clientHeight - el.scrollTop
            : el.scrollTop,
        delta
      )
      if (remaining > 1) await table.page().mouse.wheel(0, delta)
      return remaining
    })
    .toBeLessThanOrEqual(1)
}

for (const scenario of scenarios) {
  test(`${scenario.separator}连续点击上下箭头后仍可操作首表并直接回拖`, async ({
    page,
    browserName,
  }) => {
    await installMockAdminSession(page)
    await page.setViewportSize({ width: 1712, height: 740 })
    await page.goto(`/#/production-sales/replica-demo/${scenario.route}`)
    const master = page.getByRole('region', { name: scenario.master })
    const detail = page.getByRole('region', { name: scenario.detail })
    await master.getByText(scenario.record, { exact: true }).click()
    const selected = detail.getByText(scenario.detailRecord, { exact: true })
    await expect(selected).toBeVisible()

    const separator = page.getByRole('separator', { name: scenario.separator })
    const grip = separator.locator('.split-gutter__visual')
    const waitForPanes = () =>
      expect
        .poll(() =>
          separator.evaluate(
            element =>
              element.previousElementSibling?.getAnimations().length ?? 0
          )
        )
        .toBe(0)
    const clickArrow = async (name: string) => {
      await waitForPanes()
      const arrow = separator.getByRole('button', { name, exact: true })
      await expectArrowReachable(arrow)
      const { x, y } = (await hitPoint(arrow))!
      await page.mouse.click(x, y)
    }

    await expect.poll(() => hitPoint(grip)).not.toBeNull()
    const first = (await hitPoint(grip))!
    await page.mouse.move(first.x, first.y)
    await clickArrow('折叠首面板')
    await expect(separator).toHaveAttribute('aria-valuenow', '0')
    await expect(master).toBeHidden()
    await clickArrow('折叠第二面板')
    await expect(separator).toHaveAttribute('aria-valuenow', '100')
    await waitForPanes()
    await expect(detail).toBeHidden()

    const toolbar = master.locator('.replica-toolbar')
    await expect(toolbar).toBeInViewport({ ratio: 1 })
    await expect
      .poll(() => hitPoint(toolbar.getByRole('button').first()))
      .not.toBeNull()
    await expectArrowReachable(
      separator.getByRole('button', { name: '折叠首面板' })
    )
    const restoreSecond = separator.getByRole('button', {
      name: '展开第二面板',
    })
    await expectArrowReachable(restoreSecond)
    if (browserName !== 'webkit') await expect(restoreSecond).toBeFocused()

    await expect(grip).toBeInViewport({ ratio: 1 })
    await expect.poll(() => hitPoint(grip)).not.toBeNull()
    const second = (await hitPoint(grip))!
    await page.mouse.move(second.x, second.y)
    await page.mouse.down()
    await page.mouse.move(second.x, first.y - 35, { steps: 8 })
    await page.mouse.up()

    await expect
      .poll(async () => Number(await separator.getAttribute('aria-valuenow')))
      .toBeLessThan(100)
    await expect(selected).toBeInViewport({ ratio: 1 })
  })

  for (const height of footerDragHeights) {
    test(`${scenario.separator}拖到页脚后仍能直接回拖（${height}px）`, async ({
      page,
    }) => {
      await installMockAdminSession(page)
      await page.setViewportSize({ width: 1712, height })
      await page.goto(`/#/production-sales/replica-demo/${scenario.route}`)
      const master = page.getByRole('region', { name: scenario.master })
      const detail = page.getByRole('region', { name: scenario.detail })
      await master.getByText(scenario.record, { exact: true }).click()
      const selected = detail.getByText(scenario.detailRecord, { exact: true })
      const separator = page.getByRole('separator', {
        name: scenario.separator,
      })
      const grip = separator.locator('.split-gutter__visual')
      const readSize = async () =>
        Number(await separator.getAttribute('aria-valuenow'))
      const workspace = page.locator('.replica-split-scroll')
      const endY = height - 5
      expect(endY).toBeGreaterThan(
        await workspace.evaluate(
          element => element.getBoundingClientRect().bottom
        )
      )

      await expect.poll(() => hitPoint(grip)).not.toBeNull()
      const first = (await hitPoint(grip))!
      await page.mouse.move(first.x, first.y)
      await page.mouse.down()
      await page.mouse.move(first.x, endY, { steps: 12 })
      await page.mouse.up()

      await expect.poll(readSize).toBe(100)
      await expectArrowReachable(
        separator.getByRole('button', { name: '展开第二面板' })
      )

      await expect(grip).toBeInViewport({ ratio: 1 })
      await expect.poll(() => hitPoint(grip)).not.toBeNull()
      const second = (await hitPoint(grip))!
      await page.mouse.move(second.x, second.y)
      await page.mouse.down()
      await page.mouse.move(second.x, first.y - 40, { steps: 8 })
      await page.mouse.up()

      await expect.poll(readSize).toBeLessThan(100)
      await expect(selected).toBeInViewport({ ratio: 1 })
    })
  }

  test(`${scenario.separator}在截图尺寸下可直接恢复收起的面板`, async ({
    page,
  }) => {
    await installMockAdminSession(page)
    await page.setViewportSize({ width: 1690, height: 798 })
    await page.goto(`/#/production-sales/replica-demo/${scenario.route}`)
    const master = page.getByRole('region', { name: scenario.master })
    const detail = page.getByRole('region', { name: scenario.detail })
    await master.getByText(scenario.record, { exact: true }).click()
    const selected = detail.getByText(scenario.detailRecord, { exact: true })
    await expect(selected).toBeVisible()

    const search = page.locator('.replica-search')
    const searchTop = (await search.boundingBox())!.y
    const separator = page.getByRole('separator', { name: scenario.separator })
    const grip = separator.locator('.split-gutter__visual')
    const start = (await separator.getAttribute('aria-valuenow'))!
    await grip.hover()
    await separator.getByRole('button', { name: '折叠第二面板' }).click()
    await expect(separator).toHaveAttribute('aria-valuenow', '100')
    await expect(detail).toBeHidden()

    const restoreSecond = separator.getByRole('button', {
      name: '展开第二面板',
    })
    await expectArrowReachable(restoreSecond)
    await restoreSecond.click()
    await expect(separator).toHaveAttribute('aria-valuenow', start)
    await expect(selected).toBeInViewport({ ratio: 1 })

    await grip.hover()
    const collapseFirst = separator.getByRole('button', { name: '折叠首面板' })
    await collapseFirst.focus()
    await collapseFirst.press('Space')
    await expect(separator).toHaveAttribute('aria-valuenow', '0')
    const restoreFirst = separator.getByRole('button', { name: '展开首面板' })
    await expectArrowReachable(restoreFirst)
    await expect(restoreFirst).toBeFocused()
    await restoreFirst.press('Enter')
    await expect(separator).toHaveAttribute('aria-valuenow', start)
    await expect(master).toBeVisible()
    await expect(selected).toBeInViewport({ ratio: 1 })
    expect((await search.boundingBox())!.y).toBeCloseTo(searchTop)
  })

  test(`${scenario.separator}可拖动分栏、完整展开任意表格并保留选中`, async ({
    page,
  }) => {
    await installMockAdminSession(page)
    await page.setViewportSize({ width: 1440, height: 650 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto(`/#/production-sales/replica-demo/${scenario.route}`)
    const master = page.getByRole('region', { name: scenario.master })
    const detail = page.getByRole('region', { name: scenario.detail })
    await master.getByText(scenario.record, { exact: true }).click()
    const selected = detail.getByText(scenario.detailRecord, { exact: true })
    await expect(selected).toBeVisible()
    const search = page.locator('.replica-search')
    const searchTop = (await search.boundingBox())!.y

    const separator = page.getByRole('separator', { name: scenario.separator })
    await expect(separator).toHaveAttribute('aria-orientation', 'horizontal')
    const grip = separator.locator('.split-gutter__visual')
    await grip.scrollIntoViewIfNeeded()
    const readSize = async () =>
      Number(await separator.getAttribute('aria-valuenow'))
    await expect(separator).toHaveAttribute('aria-valuemin', '0')
    await expect(separator).toHaveAttribute('aria-valuemax', '100')
    const start = await readSize()
    expect(start).toBeGreaterThan(0)
    expect(start).toBeLessThan(100)
    await grip.click()
    expect(await readSize()).toBe(start)

    const drag = async (delta: number) => {
      await grip.hover()
      const before = await readSize()
      const box = (await grip.boundingBox())!
      const x = box.x + box.width / 2
      const y = box.y + box.height / 2
      const { height } = page.viewportSize()!
      const endY = Math.min(height - 1, Math.max(1, y + delta))
      await page.mouse.down()
      await page.mouse.move(x, endY, { steps: 4 })
      await page.mouse.up()
      await expect
        .poll(async () => ((await readSize()) - before) * delta)
        .toBeGreaterThan(0)
    }
    const firstPane = page.locator('.replica-split-scroll .split-panel--first')
    const firstHeight = (await firstPane.boundingBox())!.height
    await drag(130)
    await expect
      .poll(async () => (await firstPane.boundingBox())!.height - firstHeight)
      .toBeGreaterThanOrEqual(100)
    await drag(-110)
    await separator.press('End')
    await expect.poll(readSize).toBe(100)
    await expectArrowReachable(
      separator.getByRole('button', { name: '展开第二面板' })
    )
    await expect(master.locator('.replica-toolbar')).toBeInViewport({
      ratio: 1,
    })
    await expectFirstPagerUsable(master.locator('.mach-pagination'))
    await expect(detail).toBeHidden()
    await scrollTable(master, 1000)
    await expect(
      master.getByText(scenario.lastMasterRecord, { exact: true })
    ).toBeInViewport({ ratio: 1 })

    await separator.press('Home')
    await expect.poll(readSize).toBe(0)
    await expect(master).toBeHidden()
    await selected.scrollIntoViewIfNeeded()
    expect((await search.boundingBox())!.y).toBeCloseTo(searchTop)
    await expect(selected).toBeInViewport({ ratio: 1 })
    await expect.poll(() => countVisibleRows(detail)).toBeGreaterThanOrEqual(3)
    const lastRecord = detail.getByText(scenario.lastDetailRecord, {
      exact: true,
    })
    await scrollTable(detail, 1000)
    await expect(lastRecord).toBeInViewport({ ratio: 1 })
    await scrollTable(detail, -1000)
    await expect(selected).toBeInViewport({ ratio: 1 })

    await separator.getByRole('button', { name: '展开首面板' }).click()
    await expect(master).toBeVisible()
    await expect.poll(readSize).toBeGreaterThan(0)
    await expect.poll(readSize).toBeLessThan(100)
    await expect(selected).toBeVisible()
  })
}

test('调度搜索仅应用提交条件并能重置默认计划与明细', async ({ page }) => {
  await installMockAdminSession(page)
  await page.setViewportSize({ width: 1712, height: 900 })
  await page.goto('/#/production-sales/replica-demo/dispatch')

  const search = page.locator('.replica-search')
  const plan = searchField(search, '计划号')
  const master = page.getByRole('region', { name: '计划信息' })
  const detail = page.getByRole('region', { name: '计划明细' })
  const initial = master.getByText('JH261202-102', { exact: true })
  await expect(initial).toBeVisible()
  await plan.fill('JH261202-106')
  await expect(initial).toBeVisible()
  await search.getByRole('button', { name: '搜索', exact: true }).click()
  await expect(initial).toHaveCount(0)
  await expect(detail.getByText('261202-106-01', { exact: true })).toBeVisible()

  await search.getByRole('button', { name: '重置', exact: true }).click()
  await expect(plan).toHaveValue('')
  await expect(initial).toBeVisible()
  await expect(master.getByText('JH261202-101', { exact: true })).toHaveCount(0)
  await expect(detail.getByText('261202-102-01', { exact: true })).toBeVisible()
})

test('炉次确认拒绝逆序日期并保留当前炉次和物件', async ({ page }) => {
  await installMockAdminSession(page)
  await page.setViewportSize({ width: 1712, height: 900 })
  await page.goto('/#/production-sales/replica-demo/heat-confirm')

  const master = page.getByRole('region', { name: '炉次确认列表' })
  const detail = page.getByRole('region', { name: '炉次明细列表' })
  await master.getByText('L261202-42', { exact: true }).click()
  const selected = detail.getByText('L261202-42-01', { exact: true })
  await expect(selected).toBeVisible()

  const search = page.locator('.replica-search')
  const from = searchField(search, '计划日期起')
  const to = searchField(search, '计划日期止')
  await from.fill('2026-12-03')
  await from.press('Tab')
  await to.fill('2026-12-01')
  await to.press('Tab')
  await search.getByRole('button', { name: '搜索', exact: true }).click()
  await expect(page.getByText('计划日期止不能早于计划日期起')).toBeVisible()
  await expect(selected).toBeVisible()

  await search.getByRole('button', { name: '重置', exact: true }).click()
  await expect(from).toHaveValue('')
  await expect(to).toHaveValue('')
  await expect(detail.getByText('L261202-41-01', { exact: true })).toBeVisible()
})

test('调度批量操作确认等待关闭并在离开页面时取消', async ({ page }) => {
  await installMockAdminSession(page)
  await page.setViewportSize({ width: 1712, height: 900 })
  await page.goto('/#/production-sales/replica-demo/dispatch')

  const master = page.getByRole('region', { name: '计划信息' })
  const check = master
    .locator('.mach-row[data-id="plan-6"]')
    .getByRole('checkbox')
  const release = master.getByRole('button', { name: '指示下达' })
  const dialog = page.locator('.n-dialog:visible').filter({
    hasText: '确定对选中的 1 条计划执行指示下达吗？',
  })
  await check.click()
  await release.dblclick()
  await expect(dialog).toHaveCount(1)
  await dialog.getByRole('button', { name: '取消', exact: true }).click()
  await expect(dialog).toHaveCount(0)

  await release.click()
  await expect(dialog).toHaveCount(1)
  await page.evaluate(() => {
    location.hash = '/production-sales/replica-demo/heat-confirm'
  })
  await expect(page.getByRole('region', { name: '炉次确认列表' })).toBeVisible()
  await expect(dialog).toHaveCount(0)

  await page.evaluate(() => {
    location.hash = '/production-sales/replica-demo/dispatch'
  })
  await expect(master).toBeVisible()
  if (!(await check.isChecked())) {
    await check.click()
  }
  await release.click()
  await expect(dialog).toHaveCount(1)
  await dialog.getByRole('button', { name: '确定', exact: true }).click()
  await expect(page.getByText('指示下达完成', { exact: true })).toBeVisible()
  await expect(dialog).toHaveCount(0)
})
