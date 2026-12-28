/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-03 19:00:00
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2026-12-04 16:12:46
 * @FilePath: \Robot_Admin\e2e\production-manufacturing-workflows.pw.ts
 * @Description: 制造执行炼钢调度、工序时间轴、钢水转移、生产器具管理和炉次确认交互回归
 * Copyright (c) 2026 by CHENY, All Rights Reserved.
 */
import { expect, test } from '@playwright/test'
import { installMockAdminSession } from './auth-fixture'

test('基础资料新增由表单校验空白字段并正常保存数值零', async ({ page }) => {
  await installMockAdminSession(page)
  await page.setViewportSize({ width: 1600, height: 920 })
  await page.goto('/#/production-sales/manufacturing/base-data/base-master')

  const ledger = page.getByRole('region', { name: '原物料资料列表' })
  await ledger.getByRole('button', { name: '新增', exact: true }).click()
  const editor = page.getByRole('dialog', { name: '新增原物料主档' })
  const input = (label: string) =>
    editor.locator('.n-form-item', { hasText: label }).locator('input')
  await input('物料编码').fill('YL-TEST')
  await input('料名').fill('   ')
  await input('料种').fill('合金料')
  await input('热值').fill('0')
  await editor.getByRole('button', { name: '确定', exact: true }).click()
  await expect(editor).toContainText('料名不能为空')
  await expect(
    ledger.getByRole('gridcell', { name: 'YL-TEST', exact: true })
  ).toHaveCount(0)

  await input('料名').fill('验证用合金')
  await editor.getByRole('button', { name: '确定', exact: true }).click()
  await expect(editor).toBeHidden()
  const row = ledger.getByRole('row').filter({ hasText: 'YL-TEST' })
  await expect(
    row.getByRole('gridcell', { name: '0', exact: true })
  ).toBeVisible()
})

test('原物料下拉与表格共用当前记录，删除后清空选择和预览', async ({ page }) => {
  await installMockAdminSession(page)
  await page.setViewportSize({ width: 1720, height: 1100 })
  await page.goto('/#/production-sales/manufacturing/base-data/base-master')

  const ledger = page.getByRole('region', { name: '原物料资料列表' })
  const picker = ledger.locator('.reference-picker')
  const preview = ledger.locator('.reference-preview')
  await picker.locator('.n-base-selection').click()
  await page.getByText(/^YL-001\s*·/).click()
  const editor = page.getByRole('dialog', { name: '修改原物料主档' })
  await expect(editor).toBeVisible()
  await editor.getByRole('button', { name: '取消', exact: true }).click()
  await expect(editor).toBeHidden()
  await expect(preview).toContainText('YL-001')

  const record = ledger.getByRole('gridcell', { name: 'YL-002', exact: true })
  await record.click()
  await expect(picker).toContainText('YL-002')
  await expect(preview).toContainText('YL-002')
  await expect(editor).toBeHidden()

  await ledger
    .locator('.mach-row[data-id="reference-2"] .mach-row-checkbox')
    .check()
  await ledger.getByRole('button', { name: '删除', exact: true }).click()
  const confirm = page.locator('.n-dialog:visible')
  await confirm.getByRole('button', { name: '确定', exact: true }).click()
  await expect(record).toHaveCount(0)
  await expect(picker).toContainText('请选择或搜索物料')
  await expect(preview).toHaveCount(0)
})

test('炼钢调度互换两条计划的工单和订单，主表与钢坯明细同步', async ({
  page,
}) => {
  await installMockAdminSession(page)
  await page.setViewportSize({ width: 1800, height: 950 })
  await page.goto('/#/production-sales/manufacturing/dispatch')

  const plans = page.getByRole('region', { name: '计划信息' })
  const slabs = page.getByRole('region', { name: '计划明细' })
  const source = plans.locator('.mach-row[data-id="plan-2"]')
  const target = plans.locator('.mach-row[data-id="plan-6"]')
  const orderCells =
    '[data-col-id="workOrder"], [data-col-id="order"], [data-col-id="orderItem"]'
  const sourceOrder = ['WO261202-01', 'SO261127-201', '20']
  const targetOrder = ['WO261202-02', 'SO261127-202', '30']

  await source.getByText('JH261202-102', { exact: true }).click()
  await expect(source.locator(orderCells)).toHaveText(sourceOrder)
  await expect(target.locator(orderCells)).toHaveText(targetOrder)
  await expect(
    slabs.locator('.mach-row[data-id="plan-2-slab-1"]').locator(orderCells)
  ).toHaveText(sourceOrder)

  await source.locator('.mach-row-checkbox').check()
  await plans.getByRole('button', { name: '工单变更', exact: true }).click()
  const editor = page.getByRole('dialog', { name: '工单变更' })
  await editor.locator('.n-base-selection').click()
  await page
    .getByText('JH261202-106（工单 WO261202-02）', { exact: true })
    .click()
  await editor.getByRole('button', { name: '确定', exact: true }).click()
  await expect(editor).toHaveCount(0)

  await expect(source.locator(orderCells)).toHaveText(targetOrder)
  await expect(target.locator(orderCells)).toHaveText(sourceOrder)
  await expect(
    slabs.locator('.mach-row[data-id="plan-2-slab-1"]').locator(orderCells)
  ).toHaveText(targetOrder)
  await target.getByText('JH261202-106', { exact: true }).click()
  await expect(
    slabs.locator('.mach-row[data-id="plan-6-slab-1"]').locator(orderCells)
  ).toHaveText(sourceOrder)
})

test('炼钢调度在确认后才下达指示，可以取消或撤回', async ({ page }) => {
  await installMockAdminSession(page)
  await page.setViewportSize({ width: 1800, height: 950 })
  await page.goto('/#/production-sales/manufacturing/dispatch')

  const plans = page.getByRole('region', { name: '计划信息' })
  const release = plans.getByRole('button', { name: '指示下达', exact: true })
  const withdraw = plans.getByRole('button', { name: '指示取消', exact: true })
  const confirmation = page.locator('.n-dialog:visible')
  const confirm = confirmation.getByRole('button', {
    name: '确定',
    exact: true,
  })
  const dismiss = confirmation.getByRole('button', {
    name: '取消',
    exact: true,
  })

  await plans.locator('.mach-row[data-id="plan-6"] .mach-row-checkbox').check()
  await release.click()
  await expect(confirmation).toContainText(
    '确定对选中的 1 条计划执行指示下达吗？'
  )
  await dismiss.click()
  await expect(confirmation).toHaveCount(0)

  await release.click()
  await confirm.click()
  await expect(page.getByText('指示下达完成', { exact: true })).toBeVisible()
  await expect(confirmation).toHaveCount(0)

  await withdraw.click()
  await expect(confirmation).toContainText(
    '确定对选中的 1 条计划执行指示取消吗？'
  )
  await confirm.click()
  await expect(page.getByText('指示取消完成', { exact: true })).toBeVisible()
})

test('炼钢调度保持同浇次内排序，应用查询时清除勾选并联动明细', async ({
  page,
}) => {
  await installMockAdminSession(page)
  await page.setViewportSize({ width: 1800, height: 1100 })
  await page.goto('/#/production-sales/manufacturing/dispatch')

  const plans = page.getByRole('region', { name: '计划信息' })
  const detail = page.getByRole('region', { name: '计划明细' })
  const plan = plans.locator('.mach-row[data-id="plan-8"]')
  const handle = plan.locator('.mach-row-drag-handle')
  const sequence = plan.locator('[data-col-id="sequence"]')
  await expect(sequence).toHaveText('8')
  await handle.press('Alt+ArrowDown')
  await expect(sequence).toHaveText('9')
  await expect(handle).toBeFocused()
  await handle.press('Alt+ArrowDown')
  await expect(sequence).toHaveText('9')

  await plan.locator('.mach-row-checkbox').check()
  const search = page.getByLabel('炼钢计划查询', { exact: true })
  await search
    .locator('.n-form-item', { hasText: '计划号' })
    .getByRole('textbox')
    .fill('JH261202-107')
  await expect(sequence).toBeVisible()
  await expect(plans.locator('.dispatch-selection')).toContainText('已选 1 条')
  await search.getByRole('button', { name: '搜索', exact: true }).click()
  await expect(sequence).toHaveCount(0)
  await expect(plans.locator('.dispatch-selection')).toHaveCount(0)
  await expect(detail.getByText('261202-107-01', { exact: true })).toBeVisible()
  await search.getByRole('button', { name: '重置', exact: true }).click()
  await expect(sequence).toHaveText('9')
})

test('工序时间轴保持键盘选中、异常激活、炉次联动和时段导航', async ({
  page,
}) => {
  await installMockAdminSession(page)
  await page.setViewportSize({ width: 1650, height: 820 })
  await page.goto('/#/production-sales/manufacturing/tracking')

  const track = page.getByRole('region', { name: '工序时间轴', exact: true })
  const summary = page.getByRole('region', { name: '炉次摘要', exact: true })
  const details = page.getByRole('region', { name: '炉次成分', exact: true })
  const normal = track.getByRole('button', { name: /L261202-42 · 电炉/ })
  const abnormal = track.getByRole('button', { name: /L261202-43 · 电炉/ })
  const exception = page
    .locator('.n-modal:visible')
    .filter({ hasText: '工序异常明细' })

  await normal.press('Enter')
  await expect(normal).toHaveAttribute('aria-pressed', 'true')
  await expect(summary).toContainText('L261202-42')
  await expect(details).toContainText('L261202-42-1')
  await expect(exception).toHaveCount(0)

  await abnormal.click()
  await expect(abnormal).toHaveAttribute('aria-pressed', 'true')
  await expect(details).toContainText('L261202-43-1')
  await expect(exception).toHaveCount(0)
  await abnormal.press('Enter')
  await expect(exception).toContainText('等待钢包到位')
  await exception.getByRole('button', { name: '关闭', exact: true }).click()
  await expect(exception).toHaveCount(0)
  await abnormal.dblclick()
  await expect(exception).toContainText('工序异常明细（L261202-43 / 电炉）')
  await exception.getByRole('button', { name: '关闭', exact: true }).click()

  await track.getByRole('button', { name: '下个时段', exact: true }).click()
  await expect(page.locator('.tracking-legend time')).toHaveText('2026-12-03')
  await expect(normal).toHaveCount(0)
  await track.getByRole('button', { name: '上个时段', exact: true }).click()
  await expect(page.locator('.tracking-legend time')).toHaveText('2026-12-02')
  await expect(abnormal).toHaveAttribute('aria-pressed', 'true')
})

test('钢水转移确认、关闭取消草稿和带原因撤销共用原业务状态', async ({
  page,
}) => {
  await installMockAdminSession(page)
  await page.goto('/#/production-sales/manufacturing/transfer')

  const source = page.locator('.transfer-source-grid .mach-row').filter({
    has: page.getByText('L261202-41', { exact: true }),
  })
  const confirm = page.getByRole('button', { name: '确认分摊', exact: true })
  await expect(confirm).toBeDisabled()
  await source.getByText('L261202-41', { exact: true }).click()
  const target = page
    .locator('.transfer-pair section')
    .filter({
      has: page.getByRole('heading', { name: '目标炉次', exact: true }),
    })
    .locator('.mach-row[data-id="F001-L261202-61"] .mach-row-checkbox')
  await target.check()
  await confirm.click()
  const confirmDialog = page.locator('.n-dialog:visible')
  await confirmDialog.getByRole('button', { name: '确定', exact: true }).click()
  await expect(page.getByText('钢水转移及物料分摊已确认')).toBeVisible()

  await page.getByRole('tab', { name: '转移履历', exact: true }).click()
  const historyGrid = page.locator('.transfer-history-grid')
  await historyGrid.getByText('L261202-41', { exact: true }).click()
  const cancel = page.getByRole('button', {
    name: '取消选中转移',
    exact: true,
  })
  await cancel.click()
  const cancelDialog = page.getByRole('dialog', { name: '取消钢水转移' })
  const reason = cancelDialog.getByRole('textbox', { name: '取消原因' })
  await reason.fill('暂存但不提交')
  await cancelDialog.getByRole('button', { name: '取消', exact: true }).click()
  await expect(cancelDialog).toHaveCount(0)
  await expect(historyGrid.getByText('已确认', { exact: true })).toBeVisible()

  await cancel.click()
  await expect(reason).toHaveValue('')
  await reason.fill('  厂内计划调整  ')
  await cancelDialog.getByRole('button', { name: '确定', exact: true }).click()
  await expect(cancelDialog).toHaveCount(0)
  await expect(historyGrid.getByText('已取消', { exact: true })).toBeVisible()
  await expect(
    historyGrid.getByText('厂内计划调整', { exact: true })
  ).toBeVisible()
  await expect(cancel).toBeDisabled()

  await page.getByRole('tab', { name: '物料分摊', exact: true }).click()
  await expect(source.getByText('可转移', { exact: true })).toBeVisible()
})

test('生产器具管理保留跨页勾选，取消后仍可确认删除两页记录', async ({ page }) => {
  await installMockAdminSession(page)
  await page.setViewportSize({ width: 1650, height: 900 })
  await page.goto('/#/production-sales/manufacturing/ladle')

  const list = page.getByRole('region', { name: '生产器具管理列表' })
  const edit = list.getByRole('button', { name: '修改', exact: true })
  const remove = list.getByRole('button', { name: '删除', exact: true })
  const numbers = list.locator('.mach-pagination-numbers')
  const pageOne = numbers.getByRole('button', { name: '跳至页码 1' })
  const pageTwo = numbers.getByRole('button', { name: '跳至页码 2' })
  const first = list.locator('.mach-row[data-id="ladle-1"]')
  const second = list.locator('.mach-row[data-id="ladle-12"]')
  const firstCheckbox = first.locator('.mach-row-checkbox')
  const secondCheckbox = second.locator('.mach-row-checkbox')
  const confirmation = page.locator('.n-dialog:visible')

  await expect(edit).toBeDisabled()
  await expect(remove).toBeDisabled()
  await firstCheckbox.check()
  await expect(edit).toBeEnabled()
  await expect(remove).toBeEnabled()

  await pageTwo.click()
  await expect(first).toHaveCount(0)
  await expect(edit).toBeEnabled()
  await secondCheckbox.check()
  await expect(edit).toBeDisabled()
  await remove.click()
  await expect(confirmation).toContainText('确定删除选中的 2 条钢包记录吗？')
  await confirmation.getByRole('button', { name: '取消', exact: true }).click()
  await expect(confirmation).toHaveCount(0)
  await expect(secondCheckbox).toBeChecked()

  await pageOne.click()
  await expect(firstCheckbox).toBeChecked()
  await expect(edit).toBeDisabled()
  await remove.click()
  await expect(confirmation).toContainText('确定删除选中的 2 条钢包记录吗？')
  await confirmation.getByRole('button', { name: '删除', exact: true }).click()
  await expect(page.getByText('选中记录已删除', { exact: true })).toBeVisible()
  await expect(edit).toBeDisabled()
  await expect(remove).toBeDisabled()
  await expect(list.locator('.mach-pagination-total')).toHaveText('共 11 条')
  await expect(first).toHaveCount(0)

  await pageTwo.click()
  await expect(
    list.getByRole('gridcell', { name: 'GB-13', exact: true })
  ).toBeVisible()
  await expect(second).toHaveCount(0)
})

test('钢包表单校验编号和日期，炉役关闭状态只用于查询和显示', async ({
  page,
}) => {
  await installMockAdminSession(page)
  await page.setViewportSize({ width: 2240, height: 1000 })
  await page.goto('/#/production-sales/manufacturing/ladle')

  const list = page.getByRole('region', { name: '生产器具管理列表' })
  await expect(
    list.getByRole('columnheader', { name: /炉役关闭标记/ })
  ).toBeVisible()
  await list.getByRole('button', { name: '新增', exact: true }).click()
  const editor = page.getByRole('dialog', { name: '新增钢包' })
  const save = editor.getByRole('button', { name: '确定', exact: true })
  const ladleNo = editor.getByRole('textbox', { name: '钢包编号' })
  const date = (label: string) =>
    editor.locator('.n-form-item').filter({ hasText: label }).locator('input')

  await expect(editor.getByText('炉役关闭标记', { exact: true })).toHaveCount(0)
  await ladleNo.fill('   ')
  await editor.getByRole('textbox', { name: '炉役号' }).fill('LY-TEST')
  await save.click()
  await expect(editor).toContainText('请填写钢包编号')

  await ladleNo.fill('GB-TEST')
  await date('上线日期').fill('2026-12-05')
  await date('下线日期').fill('2026-12-04')
  await save.click()
  await expect(
    page.getByText('下线日期不能早于上线日期', { exact: true })
  ).toBeVisible()

  await date('下线日期').fill('2026-12-05')
  await save.click()
  await expect(editor).toBeHidden()
  const record = list.getByRole('row').filter({ hasText: 'GB-TEST' })
  await expect(
    record.getByRole('gridcell', { name: '否', exact: true })
  ).toBeVisible()

  const search = page.locator('.manufacturing-search')
  await search.getByRole('button', { name: '展开搜索条件' }).click()
  await search
    .locator('.n-form-item')
    .filter({ hasText: '炉役关闭标记' })
    .locator('.n-base-selection')
    .click()
  await page
    .locator('.n-base-select-option:visible')
    .filter({ hasText: /^是$/ })
    .click()
  await search.getByRole('button', { name: '搜索', exact: true }).click()
  await expect(
    list.getByRole('gridcell', { name: 'GB-05', exact: true })
  ).toBeVisible()
  await expect(record).toHaveCount(0)
})

test('炉次确认的搜索字段等宽对齐，悬停时面板位置稳定', async ({ page }) => {
  await installMockAdminSession(page)
  await page.setViewportSize({ width: 1800, height: 950 })
  await page.goto('/#/production-sales/manufacturing/heat-confirm')

  const search = page.getByLabel('炉次确认查询', { exact: true })
  const fieldLayout = search.locator('.form-search-layout')
  const fields = () =>
    fieldLayout.locator('.form-search-item-box:visible').evaluateAll(elements =>
      elements.map(field => {
        const control = field.querySelector('.n-form-item-blank > :first-child')
        const label = field.querySelector('.n-form-item-label')!
        const text =
          control!.querySelector('.n-input__input-el, .n-base-selection') ??
          control!
        const { x, y, width, height } = control!.getBoundingClientRect()
        const labelStyle = getComputedStyle(label)
        return {
          x,
          y,
          width,
          height,
          labelFont: labelStyle.fontSize,
          labelGap: labelStyle.paddingInlineEnd,
          controlFont: getComputedStyle(text).fontSize,
        }
      })
    )
  const columns = () =>
    fieldLayout.evaluate(
      element => getComputedStyle(element).gridTemplateColumns.split(' ').length
    )
  await expect.poll(columns).toBe(4)
  await expect(fieldLayout).toHaveCSS('column-gap', '32px')
  await expect.poll(async () => (await fields()).length).toBe(7)
  const desktop = await fields()
  expect(
    Math.max(...desktop.map(field => field.width)) -
      Math.min(...desktop.map(field => field.width))
  ).toBeLessThan(2)
  for (const index of [0, 1, 2])
    expect(desktop[index].x).toBeCloseTo(desktop[index + 4].x, 0)
  const gaps = desktop
    .slice(1, 4)
    .map((field, index) => field.x - desktop[index].x - desktop[index].width)
  expect(Math.min(...gaps)).toBeGreaterThanOrEqual(110)
  expect(Math.max(...gaps) - Math.min(...gaps)).toBeLessThan(2)
  expect(
    desktop.every(
      field =>
        field.labelGap === '16px' &&
        field.labelFont === '12px' &&
        field.controlFont === '12px'
    )
  ).toBe(true)
  const actions = await search
    .getByRole('button', { name: '搜索', exact: true })
    .boundingBox()
  const bottomField = desktop.at(-1)!
  expect(
    Math.abs(
      actions!.y + actions!.height / 2 - bottomField.y - bottomField.height / 2
    )
  ).toBeLessThan(2)

  const card = () =>
    search.evaluate(element => {
      const style = getComputedStyle(element)
      return {
        top: element.getBoundingClientRect().top,
        transform: style.transform,
        duration: style.transitionDuration,
        shadow: style.boxShadow,
      }
    })
  await page.mouse.move(0, 0)
  const before = await card()
  await search.hover()
  expect(await card()).toEqual(before)
  expect(before.transform).toBe('none')
  expect(before.duration).toBe('0s')

  await page.setViewportSize({ width: 980, height: 950 })
  await expect.poll(columns).toBeLessThan(4)
  await expect
    .poll(async () => {
      const narrow = await fields()
      const widths = narrow.map(field => field.width)
      return (
        Math.min(...widths) > 0 && Math.max(...widths) - Math.min(...widths) < 2
      )
    })
    .toBe(true)
})

test('炉次确认的紧凑搜索允许业务覆盖字号', async ({ page }) => {
  await installMockAdminSession(page)
  await page.goto('/#/production-sales/manufacturing/heat-confirm')

  const search = page.getByLabel('炉次确认查询', { exact: true })
  const controls = [
    search.locator('.n-form-item-label').first(),
    search.getByPlaceholder('选择日期').first(),
    search.locator('.n-base-selection').first(),
  ]
  const expectFontSize = (size: string) =>
    Promise.all(
      controls.map(control => expect(control).toHaveCSS('font-size', size))
    )
  await expectFontSize('12px')

  await search.evaluate(element =>
    element.style.setProperty('--c-search-font-size', '15px')
  )
  await expectFontSize('15px')
  await search.evaluate(element =>
    element.style.removeProperty('--c-search-font-size')
  )

  // 使用普通页面选择器验证字号覆盖，不依赖加载顺序或 !important。
  await page.evaluate(() => {
    const stylesheet = document.createElement('style')
    stylesheet.textContent =
      '[aria-label="炉次确认查询"] .n-form-item :is(.n-form-item-label, .n-input, .n-base-selection) { font-size: 16px }'
    document.head.prepend(stylesheet)
  })
  await expectFontSize('16px')
})

test('炉次确认支持取消和 Escape，物件表检及两级回退保持独立', async ({
  page,
}) => {
  await installMockAdminSession(page)
  await page.setViewportSize({ width: 1800, height: 950 })
  await page.goto('/#/production-sales/manufacturing/heat-confirm')

  const heats = page.getByRole('region', { name: '炉次确认列表' })
  const pieces = page.getByRole('region', { name: '炉次明细列表' })
  const heat = heats.locator('.mach-row[data-id="heat-3"]')
  const piece = pieces.locator('.mach-row[data-id="L261202-43-01"]')
  const neighbor = pieces.locator('.mach-row[data-id="L261202-43-02"]')
  const state = heat.locator('[data-col-id="confirmed"]')
  const inspection = '[data-col-id="inspection"]'
  const start = heats.getByRole('button', { name: '确认', exact: true })
  const dialog = page.getByRole('dialog', { name: /^(确认|回退|重发表检)$/ })
  const accept = dialog.getByRole('button', { name: '确定', exact: true })

  await heat.getByText('L261202-43', { exact: true }).click()
  await heat.locator('.mach-row-checkbox').check()
  await start.click()
  await expect(dialog).toContainText('确定对所选 1 个炉次执行「确认」吗？')
  await dialog.getByRole('button', { name: '取消', exact: true }).click()
  await expect(dialog).toBeHidden()
  await expect(state).toHaveText('未确认')

  await start.click()
  await expect(dialog).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(state).toHaveText('未确认')

  await start.click()
  await accept.click()
  await expect(dialog).toBeHidden()
  await expect(state).toHaveText('已确认')

  await piece.locator('.mach-row-checkbox').check()
  await pieces.getByRole('button', { name: '重发表检', exact: true }).click()
  await expect(dialog).toContainText('确定对所选 1 个物件执行「重发表检」吗？')
  await accept.click()
  await expect(dialog).toBeHidden()
  await expect(piece.locator(inspection)).toHaveText('已提交')
  await expect(neighbor.locator(inspection)).toHaveText('待处理')
  await expect(heat.locator(inspection)).toHaveText('待处理')

  await piece.locator('.mach-row-checkbox').check()
  await pieces.getByRole('button', { name: '回退', exact: true }).click()
  await accept.click()
  await expect(dialog).toBeHidden()
  await expect(piece.locator(inspection)).toHaveText('待处理')
  await expect(state).toHaveText('已确认')

  await heat.locator('.mach-row-checkbox').check()
  await heats.getByRole('button', { name: '回退', exact: true }).click()
  await accept.click()
  await expect(dialog).toBeHidden()
  await expect(state).toHaveText('未确认')
  await expect(piece.locator(inspection)).toHaveText('未申请')
})
