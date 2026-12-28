/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-02 18:49:06
 * @FilePath: \Robot_Admin\e2e\production-manufacturing-split.pw.ts
 * @Description: 炼钢制造执行页矮窗口拖动、可见行与明细滚动回归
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
    nextPlan: 'JH261202-103',
    nextPlanFirstSlab: '261202-103-01',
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
    await page.goto(`/#/production-sales/manufacturing/${scenario.route}`)
    const master = page.getByRole('region', { name: scenario.master })
    const detail = page.getByRole('region', { name: scenario.detail })
    await master.getByText(scenario.record, { exact: true }).click()
    const selected = detail.getByText(scenario.detailRecord, { exact: true })
    await expect(selected).toBeVisible()
    const separator = page.getByRole('separator', { name: scenario.separator })
    const controls = separator.locator('..')
    const waitForPanes = () =>
      expect
        .poll(() =>
          separator.evaluate(
            element =>
              element
                .closest('.split-gutter')!
                .previousElementSibling!.getAnimations().length
          )
        )
        .toBe(0)
    const clickArrow = async (name: string) => {
      await waitForPanes()
      const arrow = controls.getByRole('button', { name, exact: true })
      await expectArrowReachable(arrow)
      const { x, y } = (await hitPoint(arrow))!
      await page.mouse.click(x, y)
    }

    await expect.poll(() => hitPoint(separator)).not.toBeNull()
    const first = (await hitPoint(separator))!
    await page.mouse.move(first.x, first.y)
    await clickArrow('折叠首面板')
    await expect(separator).toHaveAttribute('aria-valuenow', '0')
    await expect(master).toBeHidden()
    await clickArrow('折叠第二面板')
    await expect(separator).toHaveAttribute('aria-valuenow', '100')
    await waitForPanes()
    await expect(detail).toBeHidden()

    const toolbar = master.locator('.manufacturing-toolbar')
    await expect(toolbar).toBeInViewport({ ratio: 1 })
    await expect
      .poll(() => hitPoint(toolbar.getByRole('button').first()))
      .not.toBeNull()
    await expectArrowReachable(
      controls.getByRole('button', { name: '折叠首面板' })
    )
    const restoreSecond = controls.getByRole('button', {
      name: '展开第二面板',
    })
    await expectArrowReachable(restoreSecond)
    if (browserName !== 'webkit') await expect(restoreSecond).toBeFocused()

    await expect(separator).toBeInViewport({ ratio: 1 })
    await expect.poll(() => hitPoint(separator)).not.toBeNull()
    const second = (await hitPoint(separator))!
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
      await page.goto(`/#/production-sales/manufacturing/${scenario.route}`)
      const master = page.getByRole('region', { name: scenario.master })
      const detail = page.getByRole('region', { name: scenario.detail })
      await master.getByText(scenario.record, { exact: true }).click()
      const selected = detail.getByText(scenario.detailRecord, { exact: true })
      const separator = page.getByRole('separator', {
        name: scenario.separator,
      })
      const controls = separator.locator('..')
      const readSize = async () =>
        Number(await separator.getAttribute('aria-valuenow'))
      const workspace = page.locator('.manufacturing-split-scroll')
      const endY = height - 5
      expect(endY).toBeGreaterThan(
        await workspace.evaluate(
          element => element.getBoundingClientRect().bottom
        )
      )

      await expect.poll(() => hitPoint(separator)).not.toBeNull()
      const first = (await hitPoint(separator))!
      await page.mouse.move(first.x, first.y)
      await page.mouse.down()
      await page.mouse.move(first.x, endY, { steps: 12 })
      await page.mouse.up()

      await expect.poll(readSize).toBe(100)
      await expectArrowReachable(
        controls.getByRole('button', { name: '展开第二面板' })
      )

      await expect(separator).toBeInViewport({ ratio: 1 })
      await expect.poll(() => hitPoint(separator)).not.toBeNull()
      const second = (await hitPoint(separator))!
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
    await page.goto(`/#/production-sales/manufacturing/${scenario.route}`)
    const master = page.getByRole('region', { name: scenario.master })
    const detail = page.getByRole('region', { name: scenario.detail })
    await master.getByText(scenario.record, { exact: true }).click()
    const selected = detail.getByText(scenario.detailRecord, { exact: true })
    await expect(selected).toBeVisible()

    if ('nextPlan' in scenario) {
      const action = master.getByRole('button', {
        name: '指示下达',
        exact: true,
      })
      await expect(action).toHaveCSS('font-size', '12px')
      expect((await action.boundingBox())!.height).toBeLessThanOrEqual(24)

      const detailPager = detail.locator('.mach-pagination')
      await expectFirstPagerUsable(
        master.locator('.mach-pagination'),
        'numbered'
      )
      await expectFirstPagerUsable(detailPager, 'numbered')
      const jump = detailPager.getByRole('textbox', {
        name: '跳至页码',
        exact: true,
      })
      await jump.fill('2')
      await jump.press('Enter')
      await expect(
        detailPager.getByRole('button', { name: '跳至页码 2', exact: true })
      ).toHaveAttribute('aria-current', 'page')
      await master.getByText(scenario.nextPlan, { exact: true }).click()
      await expect(
        detail.getByText(scenario.nextPlanFirstSlab, { exact: true })
      ).toBeVisible()
      await expect(
        detailPager.getByRole('button', { name: '上一页', exact: true })
      ).toBeDisabled()
      await master.getByText(scenario.record, { exact: true }).click()
    }

    const search = page.locator('.manufacturing-search')
    const searchTop = (await search.boundingBox())!.y
    const separator = page.getByRole('separator', { name: scenario.separator })
    const controls = separator.locator('..')
    const start = (await separator.getAttribute('aria-valuenow'))!
    await separator.hover()
    await controls.getByRole('button', { name: '折叠第二面板' }).click()
    await expect(separator).toHaveAttribute('aria-valuenow', '100')
    await expect(detail).toBeHidden()

    const restoreSecond = controls.getByRole('button', {
      name: '展开第二面板',
    })
    await expectArrowReachable(restoreSecond)
    await restoreSecond.click()
    await expect(separator).toHaveAttribute('aria-valuenow', start)
    await expect(selected).toBeInViewport({ ratio: 1 })

    await separator.hover()
    const collapseFirst = controls.getByRole('button', { name: '折叠首面板' })
    await collapseFirst.focus()
    await collapseFirst.press('Space')
    await expect(separator).toHaveAttribute('aria-valuenow', '0')
    const restoreFirst = controls.getByRole('button', { name: '展开首面板' })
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
    await page.goto(`/#/production-sales/manufacturing/${scenario.route}`)
    const master = page.getByRole('region', { name: scenario.master })
    const detail = page.getByRole('region', { name: scenario.detail })
    await master.getByText(scenario.record, { exact: true }).click()
    const selected = detail.getByText(scenario.detailRecord, { exact: true })
    await expect(selected).toBeVisible()
    const search = page.locator('.manufacturing-search')
    const searchTop = (await search.boundingBox())!.y

    const separator = page.getByRole('separator', { name: scenario.separator })
    await expect(separator).toHaveAttribute('aria-orientation', 'horizontal')
    const controls = separator.locator('..')
    await separator.scrollIntoViewIfNeeded()
    const readSize = async () =>
      Number(await separator.getAttribute('aria-valuenow'))
    await expect(separator).toHaveAttribute('aria-valuemin', '0')
    await expect(separator).toHaveAttribute('aria-valuemax', '100')
    const start = await readSize()
    expect(start).toBeGreaterThan(0)
    expect(start).toBeLessThan(100)
    await separator.click()
    expect(await readSize()).toBe(start)

    const drag = async (delta: number) => {
      await separator.hover()
      const before = await readSize()
      const box = (await separator.boundingBox())!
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
    const firstPane = page.locator('.manufacturing-split-scroll .split-panel--first')
    const firstHeight = (await firstPane.boundingBox())!.height
    await drag(130)
    await expect
      .poll(async () => (await firstPane.boundingBox())!.height - firstHeight)
      .toBeGreaterThanOrEqual(100)
    await drag(-110)
    await separator.press('End')
    await expect.poll(readSize).toBe(100)
    await expectArrowReachable(
      controls.getByRole('button', { name: '展开第二面板' })
    )
    await expect(master.locator('.manufacturing-toolbar')).toBeInViewport({
      ratio: 1,
    })
    await expectFirstPagerUsable(master.locator('.mach-pagination'), 'numbered')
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
    const detailPager = detail.locator('.mach-pagination')
    if ('nextPlan' in scenario) {
      await expectFirstPagerUsable(detailPager, 'numbered')
      await detailPager
        .getByRole('button', { name: '下一页', exact: true })
        .click()
    }
    const lastRecord = detail.getByText(scenario.lastDetailRecord, {
      exact: true,
    })
    await scrollTable(detail, 1000)
    await expect(lastRecord).toBeInViewport({ ratio: 1 })
    if ('nextPlan' in scenario) {
      await detailPager
        .getByRole('button', { name: '上一页', exact: true })
        .click()
    }
    await scrollTable(detail, -1000)
    await expect(selected).toBeInViewport({ ratio: 1 })

    await controls.getByRole('button', { name: '展开首面板' }).click()
    await expect(master).toBeVisible()
    await expect.poll(readSize).toBeGreaterThan(0)
    await expect.poll(readSize).toBeLessThan(100)
    await expect(selected).toBeVisible()
  })
}
