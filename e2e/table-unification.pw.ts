/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-10-07
 * @FilePath: \Robot_Admin\e2e\table-unification.pw.ts
 * @Description: 验证业务、预览和演示表格统一使用组件，表头和数据默认居中
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import { test, expect, type Locator } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { useExcel } from '@robot-admin/file-utils/excel'
import { installMockAdminSession } from './auth-fixture'
import {
  createSampleWorkbook,
  XLSX_TYPE,
} from '../src/config/vite/demoOfficeFiles'

/** 检查真实渲染结果，避免只检查模板标签而漏掉列配置或样式覆盖。 */
const expectCenteredTable = async (table: Locator) => {
  await expect(table.locator('thead th').first()).toBeVisible()
  const alignment = await table
    .locator('thead th, tbody td:not([colspan])')
    .evaluateAll(cells => cells.map(cell => getComputedStyle(cell).textAlign))
  expect(alignment.length).toBeGreaterThan(0)
  expect(alignment.every(value => value === 'center')).toBe(true)
}

test.beforeEach(async ({ page }) => {
  await installMockAdminSession(page)
  await page.setViewportSize({ width: 1480, height: 1000 })
})

test('公司成员双状态同排居中，多角色不撑高表格且可查看全部', async ({
  page,
}) => {
  await page.goto('/#/sys-manage/user-manage')
  const table = page.locator('.user-management .n-data-table')
  const row = table.locator('tbody tr').filter({ hasText: 'lisi' })
  const status = row.locator('td').filter({ hasText: '账号停用' })
  await expect(status.locator('.n-tag')).toHaveText(['禁用', '账号停用'])
  const geometry = await status.evaluate(cell => {
    const [first, last] = Array.from(cell.querySelectorAll('.n-tag'), tag =>
      tag.getBoundingClientRect()
    )
    const rect = cell.getBoundingClientRect()
    return {
      offset: Math.abs(first.top - last.top),
      center: Math.abs(first.left + last.right - rect.left - rect.right) / 2,
      extraHeight:
        rect.height -
        cell.closest('tbody')!.rows[0].getBoundingClientRect().height,
    }
  })
  expect(geometry.offset).toBeLessThan(1)
  expect(geometry.center).toBeLessThan(1)
  expect(geometry.extraHeight).toBeLessThanOrEqual(1)

  const roles = [
    '跨部门生产排程协调部高级业务管理员',
    '普通员工',
    '审核人',
    '质量监督',
  ]
  await page.evaluate(roleNames => {
    localStorage.setItem(
      'robot-admin:mock-users:v1',
      JSON.stringify([
        {
          id: 'user_3',
          username: 'lisi',
          nickname: '李四',
          userType: 'internal',
          deptId: 'dept_4',
          status: 0,
          roleNames,
          createTime: '2024-01-03 09:00:00',
        },
      ])
    )
  }, roles)
  await page.reload()
  const group = row.locator('.table-tag-group')
  await expect(group.locator('.tag-count')).toHaveText('+3')
  const name = group.locator('.n-tag__content').first()
  expect(
    await name.evaluate(
      el =>
        el.scrollWidth > el.clientWidth &&
        getComputedStyle(el).textOverflow === 'ellipsis'
    )
  ).toBe(true)
  await group.hover()
  await expect(page.getByText(roles.join('、'), { exact: true })).toBeVisible()
})

for (const route of [
  '/sys-manage/dictionary-manage',
  '/sys-manage/user-manage',
  '/sys-manage/role-manage',
  '/sys-manage/permission-manage',
  '/account/activity-log',
  '/account/security',
  '/about',
  '/hooks/copy-text',
  '/hooks/download-all',
  '/directives/watermark-direct',
  '/dashboard/analysis',
  '/dashboard/statistics',
  '/large-screen/production-cost',
]) {
  test(`${route} 的表头与单元格统一居中`, async ({ page }, testInfo) => {
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    await page.goto(`/#${route}`)
    if (route === '/directives/watermark-direct') {
      await page
        .locator('.n-tabs-tab')
        .filter({ hasText: /^数据表格$/ })
        .click()
    }
    const tables = page.locator('.c-table-wrapper')
    await expect(tables.first()).toBeVisible()
    await Promise.all((await tables.all()).map(expectCenteredTable))
    // 页面上的 Naive 表格全部位于共享组件内部。
    expect(await page.locator('.n-data-table').count()).toBe(
      await tables.locator('.n-data-table').count()
    )
    if (route === '/large-screen/production-cost') {
      const colors = await tables
        .locator('.cost-ledger-link')
        .first()
        .evaluate(element => ({
          button: getComputedStyle(element).color,
          cell: getComputedStyle(element.closest('td')!).color,
        }))
      expect(colors.button).toBe(colors.cell)
    }
    expect(errors).toEqual([])
    if (
      [
        '/sys-manage/dictionary-manage',
        '/large-screen/production-cost',
      ].includes(route)
    ) {
      await expect(page.locator('.app-loading')).toBeHidden()
      await page.screenshot({ path: testInfo.outputPath('centered-table.png') })
    }
  })
}

test('树形表格迁移后可收起与展开子节点，数据保持居中', async ({ page }) => {
  await page.goto('/#/demo/table-manage/table')
  await page
    .locator('.n-tabs-tab')
    .filter({ hasText: /^树形表格$/ })
    .click()
  const table = page.locator('.c-table-wrapper').last()
  await expectCenteredTable(table)
  const rows = await table.locator('tbody tr').count()
  await table.locator('.n-data-table-expand-trigger').first().click()
  await expect(table.locator('tbody tr')).not.toHaveCount(rows)
  await table.locator('.n-data-table-expand-trigger').first().click()
  await expect(table.locator('tbody tr')).toHaveCount(rows)
})

test('账户记录分页和筛选继续使用同一状态', async ({ page }) => {
  await page.goto('/#/account/activity-log')
  const table = page.locator('.c-table-wrapper')
  await expect(table.locator('tbody tr')).toHaveCount(10)
  // 演示记录会先预填；请求完成前 Naive 用 div 的禁用类拦截分页，不能只等行数。
  await expect(
    table.getByText('正在加载操作记录', { exact: true })
  ).toBeHidden()
  const secondPage = table
    .locator('.n-pagination-item')
    .filter({ hasText: /^2$/ })
  await expect(secondPage).not.toHaveClass(/n-pagination-item--disabled/)
  await secondPage.click()
  await expect(table.locator('.n-pagination-item--active')).toHaveText('2')
  await expect(
    table.locator('tbody tr').first().locator('td[data-col-key="_index"]')
  ).toHaveText('11')
  const latestTime = await table
    .locator('tbody tr')
    .last()
    .locator('td[data-col-key="time"]')
    .innerText()
  await table.locator('.n-pagination-item').filter({ hasText: /^1$/ }).click()
  await table.getByRole('columnheader', { name: '时间', exact: true }).click()
  await table.getByRole('columnheader', { name: '时间', exact: true }).click()
  await expect(
    table.locator('tbody tr').first().locator('td[data-col-key="time"]')
  ).toHaveText(latestTime)
  const search = page.locator('.activity-log-page .search-card')
  await search
    .getByRole('textbox', { name: '操作日志关键词' })
    .fill('用户登录系统')
  await search.getByRole('button', { name: '搜索', exact: true }).click()
  await expect(table.locator('.n-pagination-item--active')).toHaveText('1')
  await expect(table.locator('tbody')).toContainText('用户登录系统')
  await search.getByRole('button', { name: '重置', exact: true }).click()
  await expect(table.locator('tbody tr')).toHaveCount(10)
  await expectCenteredTable(table)
})

test('超级表格继承全局数字分页，翻页仍保留绝对序号', async ({ page }) => {
  await page.goto('/#/demo/table-manage/table')
  const table = page.locator('.c-table-wrapper').first()
  const pagination = table.locator('.pagination-wrapper')
  await expect(pagination).toBeVisible()
  await expect(pagination.locator('.n-pagination-prefix')).toContainText('36')
  await expect(pagination.locator('.n-pagination-suffix')).toHaveCount(0)
  const firstPageRows = await table.locator('tbody tr').count()
  await pagination
    .locator('.n-pagination-item')
    .filter({ hasText: /^2$/ })
    .click()
  await expect(pagination.locator('.n-pagination-item--active')).toHaveText('2')
  await expect(
    table.locator('tbody tr').first().locator('td[data-col-key="_index"]')
  ).toHaveText(String(firstPageRows + 1))
  await pagination.scrollIntoViewIfNeeded()
  await expect(pagination).toBeInViewport({ ratio: 1 })
})

test('关于页末页与筛选后分页器位置保持一致', async ({ page }) => {
  await page.goto('/#/about')
  const section = page.locator('.about-dependencies').first()
  const pagination = section.locator('.n-pagination')
  await expect(pagination).toBeVisible()
  await pagination.scrollIntoViewIfNeeded()
  const before = (await pagination.boundingBox())!
  const beforeOffset = before.y - (await section.boundingBox())!.y
  const items = pagination.locator(
    '.n-pagination-item:not(.n-pagination-item--button)'
  )
  await items.last().click()
  const afterOffset =
    (await pagination.boundingBox())!.y - (await section.boundingBox())!.y
  expect(Math.abs(afterOffset - beforeOffset)).toBeLessThan(2)
  await expectCenteredTable(section.locator('.c-table-wrapper'))
})

test('表单数据预览沿用统一表格，字段和状态仍可查看', async ({ page }) => {
  await page.goto('/#/demo/form-manage/form')
  await page.getByRole('button', { name: '填充测试', exact: true }).click()
  await page.getByRole('button', { name: '预览数据', exact: true }).click()
  const preview = page.locator('.modal-content')
  await preview.getByRole('button', { name: /表格/ }).click()
  const table = preview.locator('.c-table-wrapper')
  await expect(table.locator('tbody')).toContainText('已填写')
  await expectCenteredTable(table)
})

test('角色详情抽屉窄屏仍使用左侧标签', async ({ page }) => {
  await page.goto('/#/sys-manage/role-manage')
  await page
    .locator('.role-management tbody')
    .getByRole('button', {
      name: /^(查看|详情|查看详情)$/,
    })
    .first()
    .click()
  const drawer = page.getByRole('dialog').filter({ hasText: '角色详情' })
  await expect(
    drawer.locator('.n-descriptions--left-label-placement')
  ).toBeVisible()
  await page.setViewportSize({ width: 390, height: 840 })
  await expect(drawer).toBeInViewport({ ratio: 1 })
  await expect(
    drawer.locator('.n-descriptions--left-label-placement')
  ).toBeVisible()
})

test('角色用户弹窗与权限治理子页同样居中', async ({ page }) => {
  await page.goto('/#/sys-manage/role-manage')
  await page.getByRole('button', { name: '1 人', exact: true }).click()
  const userTable = page.locator('.n-dialog .c-table-wrapper')
  await expect(userTable.locator('tbody tr').first()).toBeVisible()
  await expectCenteredTable(userTable)
  await page.getByRole('button', { name: '关闭', exact: true }).click()
  await page.goto('/#/sys-manage/permission-manage')
  await page
    .locator('.n-tabs-tab')
    .filter({ hasText: /^数据权限$/ })
    .click()
  await expectCenteredTable(page.locator('.c-table-wrapper').last())
  await page
    .locator('.n-tabs-tab')
    .filter({ hasText: /^临时授权$/ })
    .click()
  const authorizationTable = page.locator('.c-table-wrapper').last()
  await expectCenteredTable(authorizationTable)
  expect(
    await authorizationTable
      .locator('tbody .n-space')
      .evaluateAll(elements =>
        elements.every(
          element => getComputedStyle(element).justifyContent === 'center'
        )
      )
  ).toBe(true)
})

test('Excel 导入、处理预览与历史统一居中，导出数据不包含展示行键', async ({
  page,
}) => {
  await page.goto('/#/hooks/excel-all')
  await page
    .locator('input[type="file"]')
    .first()
    .setInputFiles({
      name: '两条员工记录.xlsx',
      mimeType: XLSX_TYPE,
      buffer: Buffer.from(
        await createSampleWorkbook([
          {
            name: '员工',
            rows: [
              ['姓名', '部门', '薪资'],
              ['张三', '技术部', 8000],
              ['李四', '设计部', 9000],
            ],
          },
        ])
      ),
    })
  await expect(page.locator('.preview-table tbody')).toContainText('张三')
  await expectCenteredTable(page.locator('.preview-table'))
  await page
    .getByRole('navigation', { name: '工作簿操作' })
    .getByRole('button', { name: /^整理与检查/ })
    .click()
  await page.getByRole('button', { name: '筛选非空行', exact: true }).click()
  const tables = page.locator('.c-table-wrapper:visible')
  await expect(tables).toHaveCount(2)
  await Promise.all((await tables.all()).map(expectCenteredTable))
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: '导出处理结果', exact: true }).click()
  const savedPath = await (await downloadPromise).path()
  if (!savedPath) throw new Error('未获得处理结果导出文件')
  const bytes = await readFile(savedPath)
  const excel = useExcel()
  const exported = await excel.readFile(new Blob([new Uint8Array(bytes)]))
  const rows = exported[excel.sheets.value[0]]
  expect(rows).toHaveLength(2)
  expect(rows.every(row => !Object.hasOwn(row, '__previewRowKey'))).toBe(true)
})
test('窄屏能切换编辑模式，动态行列表能直接看见姓名', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/#/demo/table-manage/table')
  const mode = page
    .locator('.mode-selection')
    .getByText('禁用编辑', { exact: true })
  await mode.scrollIntoViewIfNeeded()
  const group = page.locator('.mode-selection')
  await expect
    .poll(() => group.evaluate(el => el.scrollHeight - el.clientHeight))
    .toBeLessThanOrEqual(1)
  await expect(mode).toBeInViewport({ ratio: 1 })
  await mode.click()
  await expect(
    page.getByRole('button', { name: '新增员工' }).first()
  ).toBeDisabled()

  await page.goto('/#/demo/table-manage/table-dynamic')
  const table = page.locator('.table-dynamic-demo .n-data-table').first()
  const name = table.getByText('姓名', { exact: true }).first()
  await expect(name).toBeInViewport({ ratio: 1 })
  await name.click({ trial: true, timeout: 4000 })
})
