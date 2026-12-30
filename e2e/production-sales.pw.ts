/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-10-29
 * @FilePath: \Robot_Admin\e2e\production-sales.pw.ts
 * @Description: 产销复杂组合页面的实图、状态流转、空态主题与标签回归
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import { test, expect, type Page, type Locator } from '@playwright/test'
import type { App } from 'vue'
import type { Router } from 'vue-router'
import { installMockAdminSession } from './auth-fixture'

const pages = [
  { path: 'production-plan', title: '智能排产', root: 'production-plan' },
  {
    path: 'production-actual',
    title: '生产实绩',
    root: 'production-actual',
  },
  { path: 'sales-orders', title: '订单协同', root: 'business-workbench' },
  { path: 'shipping', title: '物流调度', root: 'shipping-workbench' },
  {
    path: 'remote-workbench',
    title: '远程数据工作台',
    root: 'remote-workbench',
  },
  {
    path: 'production-matrix',
    title: '质量检测矩阵',
    root: 'production-matrix',
  },
] as const

/** 使用真实表单标签定位控件，不依赖字段渲染顺序。 */
const field = (container: Locator, label: string) =>
  container.locator('.n-form-item').filter({
    has: container
      .page()
      .locator('.n-form-item-label')
      .filter({ hasText: label }),
  })

/** 初次导航后通过实际 Router 和 tags 切换，不刷新页面。 */
const navigate = (page: Page, path: string) =>
  page.evaluate(async target => {
    const app = (
      document.querySelector('#app') as HTMLElement & { __vue_app__: App }
    ).__vue_app__
    await (app.config.globalProperties.$router as Router).push(target)
  }, path)

/** 首次冷启动先等待业务根节点和加载层就绪，再以默认时限验证具体交互。 */
const openPage = async (
  page: Page,
  path: string,
  root: string
): Promise<void> => {
  await page.goto(path)
  await expect(page.getByTestId(root)).toBeVisible({ timeout: 15_000 })
  await expect(page.locator('.app-loading,.c-page-loading')).toHaveCount(0)
}

test.beforeEach(async ({ page }) => {
  await installMockAdminSession(page)
})

for (const mode of ['light', 'dark'] as const) {
  for (const item of pages) {
    test(`${mode} ${item.title}：宽屏实图与窄容器保持可操作且无横向页面溢出`, async ({
      page,
    }, info) => {
      const errors: string[] = []
      page.on('pageerror', error => errors.push(error.message))
      await page.addInitScript(
        value => localStorage.setItem('theme-mode', value),
        mode
      )
      await page.setViewportSize({ width: 1720, height: 1200 })
      await openPage(page, `/#/production-sales/${item.path}`, item.root)
      const root = page.getByTestId(item.root)
      await expect(root).toBeVisible()
      await expect(
        page.getByRole('heading', { name: item.title, exact: true })
      ).toBeVisible()
      await expect(root.locator('.mach-root').first()).toBeVisible()
      // 冷路由必须加载表格样式，只有节点可见不足以证明实际网格排版正确。
      await expect
        .poll(() =>
          root
            .locator('.mach-header')
            .first()
            .evaluate(element => getComputedStyle(element).display)
        )
        .toBe('flex')
      await expect(root).not.toHaveClass(/-enter-|-leave-/)
      if (item.path === 'remote-workbench') {
        await expect(root.locator('.remote-dictionary')).toHaveCount(0)
      }
      await page.screenshot({
        path: info.outputPath(`${item.path}-${mode}-wide.png`),
        animations: 'disabled',
      })
      await page.setViewportSize({ width: 760, height: 1100 })
      await expect
        .poll(() =>
          root.evaluate(element => element.scrollWidth - element.clientWidth)
        )
        .toBeLessThanOrEqual(1)
      await expect(
        page.getByRole('heading', { name: item.title, exact: true })
      ).toBeInViewport()
      await page.screenshot({
        path: info.outputPath(`${item.path}-${mode}-narrow.png`),
        animations: 'disabled',
      })
      expect(errors).toEqual([])
    })
  }
}

test('计划提交快照、产线树、炉次联动与下达状态保持一致', async ({ page }) => {
  await page.setViewportSize({ width: 1720, height: 1100 })
  await openPage(page, '/#/production-sales/production-plan', 'production-plan')
  const table = page.locator('[aria-label="排产计划台账"]')
  await expect(table).toContainText('18 项')
  const order = () =>
    table
      .locator('.mach-pane--center .mach-row[data-id]')
      .evaluateAll(rows =>
        rows
          .sort(
            (a, b) =>
              Number((a as HTMLElement).dataset.index) -
              Number((b as HTMLElement).dataset.index)
          )
          .map(row => (row as HTMLElement).dataset.id)
      )
  const handle = table.locator(
    '.mach-row[data-id="PLAN-6"] .mach-row-drag-handle'
  )
  await handle.focus()
  await page.keyboard.press('Alt+ArrowUp')
  await expect
    .poll(async () => (await order()).slice(4, 6))
    .toEqual(['PLAN-6', 'PLAN-5'])
  // 重排行已经可见，键盘焦点在下一帧回到同一计划的手柄。
  await expect(handle).toBeFocused()
  await page.keyboard.press('Alt+ArrowDown')
  await expect
    .poll(async () => (await order()).slice(4, 7))
    .toEqual(['PLAN-5', 'PLAN-6', 'PLAN-7'])
  await expect(handle).toBeFocused()
  // 下一行属于另一产线；键盘调整与指针拖放复用相同的业务约束。
  await page.keyboard.press('Alt+ArrowDown')
  await expect
    .poll(async () => (await order()).slice(4, 7))
    .toEqual(['PLAN-5', 'PLAN-6', 'PLAN-7'])
  await expect(
    table.locator('.mach-row[data-id="PLAN-2"] .mach-row-drag-handle')
  ).toBeDisabled()
  const search = page.locator('.ps-search')
  const keyword = field(search, '计划 / 客户').getByRole('textbox')
  await keyword.fill('PP-20261029-006')
  await search.getByRole('button', { name: '搜索', exact: true }).click()
  await expect(table).toContainText('1 项')
  await expect(handle).toBeDisabled()
  await search.getByRole('button', { name: '重置', exact: true }).click()
  await expect(table).toContainText('18 项')
  await expect(handle).toBeEnabled()
  await table.locator('.mach-row[data-id="PLAN-5"] .mach-row-checkbox').check()
  await page.getByRole('button', { name: '下达选中计划', exact: true }).click()
  await page
    .locator('.n-dialog')
    .getByRole('button', { name: '确认下达', exact: true })
    .click()
  await expect(
    table.locator('.mach-pane--center .mach-row[data-id="PLAN-5"]')
  ).toHaveAttribute('data-row-tone', 'warning')
  await expect(page.locator('.ps-status-line')).toContainText('已下达 1 项计划')
  await keyword.fill('PP-20261029-005')
  await expect(table).toContainText('18 项')
  await search.getByRole('button', { name: '搜索', exact: true }).click()
  await expect(table).toContainText('1 项')
  await table
    .locator('.mach-row[data-id="PLAN-5"] .mach-cell[data-col-id="line"]')
    .click()
  await expect(
    page.getByRole('heading', { name: 'PP-20261029-005 · 计划协同' })
  ).toBeVisible()
  await page.getByRole('button', { name: '查看产能负荷', exact: true }).click()
  await expect(page.locator('.plan-capacity')).toContainText('2 号连铸机')
})

test('重置计划查询回到首页，显式定位仍能跨页', async ({ page }) => {
  await openPage(page, '/#/production-sales/production-plan', 'production-plan')
  const ledger = page.getByRole('region', { name: '排产计划台账' })
  const pager = ledger.locator('.mach-pagination')
  const secondPage = pager.getByRole('button', {
    name: '跳至页码 2',
    exact: true,
  })
  await secondPage.click()
  await ledger
    .locator(
      '.mach-pane--center .mach-row[data-id="PLAN-11"] [data-col-id="line"]'
    )
    .click()
  const search = page.locator('.ps-search')
  await field(search, '计划 / 客户')
    .getByRole('textbox')
    .fill('pp-20261029-011')
  await search.getByRole('button', { name: '搜索', exact: true }).click()
  await expect(ledger).toContainText('1 项')
  await search.getByRole('button', { name: '重置', exact: true }).click()
  await expect(ledger).toContainText('18 项')
  await expect(
    pager.getByRole('button', { name: '跳至页码 1', exact: true })
  ).toHaveAttribute('aria-current', 'page')
  const quick = page.getByPlaceholder('输入计划号或客户，快速定位')
  await quick.fill('pp-20261029-011')
  await page.getByText('PP-20261029-011', { exact: true }).click()
  await expect(secondPage).toHaveAttribute('aria-current', 'page')
})

test('等量切换产线后详情沿用台账的实际降序', async ({ page }) => {
  await page.setViewportSize({ width: 1720, height: 1100 })
  await openPage(page, '/#/production-sales/production-plan', 'production-plan')
  const table = page.getByRole('region', { name: '排产计划台账' })
  const weight = table.locator('.mach-header-cell[data-col-id="weight"]')
  await weight.locator('.mach-header-label').click()
  await weight.locator('.mach-header-label').click()
  await expect(weight).toHaveAttribute('aria-sort', 'descending')

  const resources = page.getByRole('complementary', { name: '产线资源' })
  const details = page.getByRole('region', { name: '计划协同详情' })
  await resources.getByText('2# 连铸 · 板坯', { exact: true }).click()
  await expect(table).toContainText('6 项')
  await expect(
    details.getByRole('heading', { name: 'PP-20261029-012 · 计划协同' })
  ).toBeVisible()
  await resources.getByText('3# 连铸 · 合金', { exact: true }).click()
  await expect(table).toContainText('6 项')
  await expect(
    details.getByRole('heading', { name: 'PP-20261029-018 · 计划协同' })
  ).toBeVisible()
})

test('生产搜索三项展开为四项，右侧操作不移位，进阶查询定位而不改写台账条件', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1720, height: 1100 })
  await openPage(page, '/#/production-sales/production-plan', 'production-plan')
  const search = page.locator('.ps-search')
  const searchButton = search.getByRole('button', { name: '搜索', exact: true })
  await expect(field(search, '班次')).toBeHidden()
  const collapsed = await searchButton.boundingBox()
  await search.getByRole('button', { name: '展开搜索条件' }).click()
  await expect(field(search, '班次')).toBeVisible()
  await expect
    .poll(async () => {
      const expanded = await searchButton.boundingBox()
      return Math.abs((expanded?.x ?? 0) - (collapsed?.x ?? 0))
    })
    .toBeLessThan(2)
  await page
    .locator('.plan-resources')
    .getByText('2# 连铸 · 板坯', { exact: true })
    .click()
  await field(search, '计划 / 客户')
    .getByRole('textbox')
    .fill('PP-20261029-007')
  await searchButton.click()
  const ledger = page.getByRole('region', { name: '排产计划台账' })
  await expect(ledger).toContainText('1 项')

  await search.getByRole('button', { name: '进阶查询' }).click()
  const picker = page.locator('.c-data-picker__modal:visible')
  await expect(picker).toContainText('进阶查询 · 定位计划')
  await expect(field(picker, '当前产线')).toContainText('2# 连铸 · 板坯')
  await expect(
    picker.getByRole('row', { name: /PP-20261029-001/ })
  ).toHaveCount(0)
  await field(picker, '计划 / 客户')
    .getByRole('textbox')
    .fill('PP-20261029-008')
  await field(picker, '浇次').getByRole('textbox').fill('J1030')
  await picker.getByRole('button', { name: '搜索', exact: true }).click()
  const result = picker.getByRole('row', { name: /PP-20261029-008/ })
  await expect(picker.locator('tbody tr')).toHaveCount(1)
  await picker.getByRole('button', { name: '重置', exact: true }).click()
  await expect(field(picker, '当前产线')).toContainText('2# 连铸 · 板坯')
  await expect(picker.locator('tbody tr')).toHaveCount(6)
  await result.locator('.n-radio').click()
  await picker.getByRole('button', { name: '确定', exact: true }).click()
  await expect(picker).toHaveCount(0)
  await expect(
    page.getByRole('heading', { name: 'PP-20261029-008 · 计划协同' })
  ).toBeVisible()
  await expect(page.locator('.ps-status-line')).toContainText(
    '当前台账筛选隐藏了该计划'
  )
  await expect(field(search, '计划 / 客户').getByRole('textbox')).toHaveValue(
    'PP-20261029-007'
  )
  await expect(ledger).toContainText('1 项')
  await search.getByRole('button', { name: '重置', exact: true }).click()
  await expect(ledger).toContainText('6 项')
})

for (const width of [1440, 390]) {
  test(`进阶查询分页在候选区右侧（${width}px）`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 900 })
    await openPage(
      page,
      '/#/production-sales/production-plan',
      'production-plan'
    )
    const openPicker = page.getByRole('button', { name: '进阶查询' })
    await expect(
      openPicker.locator('.n-button__icon svg[aria-hidden="true"] path')
    ).toBeVisible()
    await openPicker.click()
    const picker = page.getByRole('dialog', { name: '进阶查询 · 定位计划' })
    const resultBar = picker.locator('.c-data-picker__result-bar')
    const pager = picker.getByRole('navigation', { name: '候选数据分页' })
    const confirm = picker.getByRole('button', { name: '确定', exact: true })
    await Promise.all(
      [confirm, picker.getByRole('button', { name: '取消', exact: true })].map(
        action =>
          expect(
            action.locator('.n-button__icon [aria-hidden="true"]')
          ).toHaveCSS('mask-image', /url\(/)
      )
    )
    await expect(resultBar).toContainText('共 18 条')
    await expect(confirm).toBeDisabled()
    await expect(pager).toBeVisible()
    await expect
      .poll(async () => {
        const bar = await resultBar.boundingBox()
        const box = await pager.boundingBox()
        return bar && box
          ? Math.abs(box.x + box.width - bar.x - bar.width)
          : Infinity
      })
      .toBeLessThan(2)
    await pager.getByText('2', { exact: true }).click()
    const row = picker.getByRole('row', { name: /PP-20261029-007/ })
    await row.locator('.n-radio').click()
    await expect(resultBar).toContainText('已选 1 项')
    await expect(row.locator('.n-radio')).toHaveClass(/n-radio--checked/)
    if (width === 1440) {
      await page.screenshot({
        path: testInfo.outputPath('plan-advanced.png'),
        animations: 'disabled',
      })
      await picker.screenshot({
        path: testInfo.outputPath('plan-advanced-detail.jpg'),
        quality: 82,
        animations: 'disabled',
      })
    }
    await confirm.click()
    await expect(
      page.getByRole('heading', { name: 'PP-20261029-007 · 计划协同' })
    ).toBeVisible()
  })
}

test('批量核对计划在确认前保留草稿，确认后回写两个计划号', async ({ page }) => {
  await openPage(page, '/#/production-sales/production-plan', 'production-plan')
  const picker = page.getByRole('region', { name: '生产计划选择' })
  const status = picker.getByRole('status')
  await picker.getByRole('button', { name: '批量核对计划' }).click()
  const dialog = page.getByRole('dialog', { name: '批量核对计划编号' })
  await dialog.getByRole('button', { name: '批量粘贴' }).click()
  await dialog
    .getByRole('textbox', { name: '待匹配编码' })
    .fill('PP-20261029-001\nPP-20261029-002')
  await dialog.getByRole('button', { name: '匹配编码' }).click()
  await dialog.getByRole('button', { name: '加入 2 项' }).click()
  await expect(status).toContainText('可复制计划号')

  await dialog.getByRole('button', { name: '确定', exact: true }).click()
  await expect(dialog).toBeHidden()
  await expect(status).toContainText('已核对 2 项')
  await expect(status).toContainText('PP-20261029-001')
  await expect(status).toContainText('PP-20261029-002')
})

test('实绩保留成分偏差、跨炉次保存快照和未保存切换保护', async ({ page }) => {
  await page.setViewportSize({ width: 1720, height: 1200 })
  await openPage(
    page,
    '/#/production-sales/production-actual',
    'production-actual'
  )
  const carbon = field(
    page.locator('[data-section="chemistry"]'),
    '碳 C'
  ).locator('input')
  await page
    .locator('.actual-chemistry-grid .mach-row[data-id="carbon"]')
    .getByRole('button', { name: '定位实测录入' })
    .click()
  await expect(carbon).toBeFocused()
  await carbon.fill('0.6')
  await carbon.press('Tab')
  await expect(
    page.locator(
      '.actual-chemistry-grid .mach-pane--center .mach-row[data-id="carbon"]'
    )
  ).toHaveAttribute('data-row-tone', 'danger')
  await page.getByRole('button', { name: '保存实绩', exact: true }).click()
  await expect(page.locator('.ps-status-line')).toContainText(
    '1 项成分偏差待复核'
  )
  await page
    .locator('.actual-heat-list button')
    .filter({ hasText: 'L261029102' })
    .click()
  await expect(page.locator('.actual-context h2')).toHaveText('L261029102')
  await page
    .locator('.actual-heat-list button')
    .filter({ hasText: 'L261029101' })
    .click()
  await expect(carbon).toHaveValue('0.600')
  await carbon.fill('0.19')
  await carbon.press('Tab')
  await page
    .locator('.actual-heat-list button')
    .filter({ hasText: 'L261029102' })
    .click()
  await expect(
    page.getByText('当前炉次有未保存实绩', { exact: true })
  ).toBeVisible()
  await page.getByRole('button', { name: '保留当前炉次', exact: true }).click()
  await expect(page.locator('.actual-context h2')).toHaveText('L261029101')
})

test('发运库存守恒、超载阻止、装车和出厂状态流转，空态为淡蓝', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 1720, height: 1200 })
  await openPage(page, '/#/production-sales/shipping', 'shipping-workbench')
  await page.getByRole('button', { name: '生成装车单', exact: true }).click()
  await expect(page.locator('.ps-status-line')).toContainText(
    '重量需与发运计划一致'
  )
  await page.getByRole('button', { name: '推荐配载', exact: true }).click()
  await expect(page.locator('.shipping-stock .ps-toolbar')).toContainText(
    '22.800 t'
  )
  const capacity = field(page.locator('.shipping-vehicle'), '额定载重').locator(
    'input'
  )
  const overloaded = page.getByText('已选库存超过车辆额定载重')
  await capacity.fill('20')
  await capacity.press('Tab')
  await expect(overloaded).toBeVisible()
  await page.getByRole('button', { name: '生成装车单', exact: true }).click()
  await expect(page.locator('.ps-status-line')).toContainText(
    '超过车辆额定载重'
  )
  await capacity.fill('32')
  await capacity.press('Tab')
  await expect(overloaded).toBeHidden()
  await page.getByRole('button', { name: '生成装车单', exact: true }).click()
  await expect(page.locator('.ps-status-line')).toContainText('已生成装车单')
  await expect(
    page.getByRole('button', { name: '生成装车单', exact: true })
  ).toBeDisabled()
  await page.getByRole('button', { name: '确认出厂', exact: true }).click()
  await page
    .locator('.n-dialog')
    .getByRole('button', { name: '确认出厂', exact: true })
    .click()
  await expect(page.locator('.ps-status-line')).toContainText('已确认出厂')
  const search = page.locator('.ps-search')
  await field(search, '发运单 / 客户').getByRole('textbox').fill('无此发运单')
  await search.getByRole('button', { name: '搜索', exact: true }).click()
  const empty = page.locator('.shipping-queue .n-empty__icon')
  await expect(empty).toBeVisible()
  expect(await empty.evaluate(element => getComputedStyle(element).color)).toBe(
    'rgb(166, 197, 235)'
  )
  await page.screenshot({
    path: info.outputPath('shipping-empty-light.png'),
    animations: 'disabled',
  })
})

test('旧工作台入口转到产销模块，六个业务页经 tags 往返不白屏', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1720, height: 1200 })
  await openPage(page, '/#/demo/business-workbench', 'business-workbench')
  await expect(page).toHaveURL(/#\/production-sales\/sales-orders$/)
  await expect(page.getByTestId('business-workbench')).toBeVisible()
  // 初始化目标后使用真实标签往返；导航具有先后依赖。
  /* eslint-disable no-await-in-loop */
  for (const item of pages) {
    await navigate(page, `/production-sales/${item.path}`)
    await expect(page.getByTestId(item.root)).toBeVisible()
  }
  for (const item of [...pages].reverse()) {
    await page
      .locator(`.tags-track [data-path="/production-sales/${item.path}"]`)
      .click()
    await expect(page.getByTestId(item.root)).toBeVisible()
    await expect(
      page.getByRole('heading', { name: item.title, exact: true })
    ).toBeVisible()
  }
  /* eslint-enable no-await-in-loop */
})
test('短屏首屏可核对前三条计划并使用批量核对', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await openPage(page, '/#/production-sales/production-plan', 'production-plan')
  const ledger = page.getByRole('region', { name: '排产计划台账' })
  await expect(
    ledger.getByRole('button', { name: '批量核对计划' })
  ).toBeInViewport({ ratio: 1 })
  // 台账可以横滚，计划号在左侧固定区，按前三行的完整单元格判断。
  const numbers = ledger.locator('.mach-row[data-id] [data-col-id="planNo"]')
  await Promise.all(
    [0, 1, 2].map(i => expect(numbers.nth(i)).toBeInViewport({ ratio: 1 }))
  )
})
