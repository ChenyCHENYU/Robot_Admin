/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-10-02
 * @FilePath: \Robot_Admin\e2e\enterprise-context.pw.ts
 * @Description: 企业公司切换与角色菜单的浏览器闭环
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */

import { expect, test } from '@playwright/test'
import { installMockAdminSession } from './auth-fixture'

import { solveDemoCaptcha } from './d_login'

test('验证身份后点击主公司直接进入，欢迎与退出通知完整显示', async ({
  page,
}) => {
  test.setTimeout(60_000)
  await page.goto('/#/login', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('.typewriter-overlay')).toHaveCount(0)
  await expect(page.locator('.c-login__social-row')).toHaveCount(0)
  await expect(page.locator('.c-login__captcha-wrap')).toBeVisible()
  await expect(page.locator('.login-workspace')).toContainText(
    '验证后选择工作公司，只有一家时自动进入'
  )
  await expect(page.locator('body')).not.toContainText('小金科技（总部）')
  await expect(page.locator('.company-entry')).toHaveCount(0)
  await solveDemoCaptcha(page)
  await page.locator('.c-login__submit-btn').click()
  await expect(page.locator('.login-workspace')).toContainText(
    '选择一家公司即可进入'
  )
  await expect(
    page.getByRole('heading', { name: '选择工作公司' })
  ).toBeFocused()
  await expect(page.getByPlaceholder('请输入密码')).toHaveCount(0)
  await page
    .getByRole('button', { name: '进入小金科技（总部）', exact: true })
    .click()

  await expect(page).toHaveURL(/#\/home$/, { timeout: 20_000 })
  await expect(page.locator('.navbar-right .user-dropdown')).toContainText(
    '小金科技（总部）'
  )
  await expect(page.locator('.enterprise-overview')).toContainText('企业管理员')
  const welcome = page
    .locator('.n-notification')
    .filter({ hasText: '欢迎回来，已进入「小金科技（总部）」' })
  await expect(welcome).toHaveCount(1)
  await expect(welcome).toContainText('CHENY')
  const bounds = (await welcome.boundingBox())!
  expect(bounds.x).toBeGreaterThan(600)
  await page.locator('.navbar-right .user-info').click()
  await page.getByText('退出登录', { exact: true }).click()
  await page.getByRole('button', { name: '确认退出', exact: true }).click()
  await expect(page).toHaveURL(/#\/login$/)
  await expect(
    page.locator('.n-notification').filter({ hasText: '已退出登录' })
  ).toContainText('CHENY，辛苦了')
  await expect(welcome).toHaveCount(0)
})

test('单公司自动进入，无公司明确阻止', async ({ page }) => {
  test.setTimeout(60_000)
  await page.goto('/#/login', { waitUntil: 'domcontentloaded' })
  await page.getByPlaceholder('请输入用户名').fill('NOACCESS')
  await solveDemoCaptcha(page)
  await page.locator('.c-login__submit-btn').click()
  await expect(page.locator('.login-workspace')).toContainText('账号或密码错误')
  expect(await page.evaluate(() => localStorage.getItem('token'))).toBeNull()
  await page.getByPlaceholder('请输入用户名').fill('STAFF')
  await solveDemoCaptcha(page)
  await page.locator('.c-login__submit-btn').click()
  await expect(page).toHaveURL(/#\/home$/, { timeout: 20_000 })
  await expect(page.locator('.navbar-right .user-dropdown')).toContainText(
    '小金智造'
  )
})

test('旧演示会话刷新后，当前公司和可切换公司同步使用新名称', async ({
  page,
}) => {
  await installMockAdminSession(page)
  await page.goto('/#/home')
  await expect(page.locator('.enterprise-overview')).toBeVisible()
  await page.evaluate(() => {
    const contexts = JSON.parse(localStorage.getItem('authContexts')!)
    for (const company of contexts) {
      company.companyName = '旧公司'
      company.tenantName = '旧租户'
    }
    contexts[0].id = 'starlab-shanghai'
    localStorage.setItem(
      'token',
      JSON.stringify('mock-access.starlab-shanghai.session')
    )
    localStorage.setItem(
      'refresh_token',
      JSON.stringify('mock-refresh.starlab-shanghai.session')
    )
    localStorage.setItem('authContexts', JSON.stringify(contexts))
    localStorage.setItem('activeAuthContext', JSON.stringify(contexts[0]))
  })
  await page.reload()
  await expect(page.locator('.enterprise-overview')).toContainText(
    '小金科技（总部）'
  )
  const cache = await page.evaluate(() => [
    localStorage.getItem('activeAuthContext'),
    localStorage.getItem('authContexts'),
    localStorage.getItem('token'),
    localStorage.getItem('refresh_token'),
  ])
  expect(cache[0]).toContain('小金科技（总部）')
  expect(cache[1]).toContain('小金科技（运营中心）')
  expect(cache[1]).toContain('小金智造')
  expect(cache.join()).not.toContain('旧租户')
  expect(cache[2]).toContain('mock-access.demo-hq.session')
  expect(cache[3]).toContain('mock-refresh.demo-hq.session')
})

test('保留当前公司时同步兼任变更，当前角色失效时重新登录', async ({ page }) => {
  await installMockAdminSession(page)
  await page.goto('/#/home')
  const user = page.locator('.navbar-right .user-info')
  await expect(user).toBeVisible()
  const changeMemberships = async (roleId: string, secondary?: string) => {
    await page.evaluate(
      ({ roleId, secondary }) => {
        const memberships = [{ contextId: 'demo-hq', isPrimary: true, roleId }]
        if (secondary)
          memberships.push({
            contextId: 'demo-ops',
            isPrimary: false,
            roleId: secondary,
          })
        localStorage.setItem(
          'robot-admin:mock-enterprise-directory:v2',
          JSON.stringify([{ username: 'CHENY', enabled: true, memberships }])
        )
      },
      { roleId, secondary }
    )
    await page.reload()
  }
  const companies = () =>
    page.evaluate(() =>
      JSON.parse(localStorage.getItem('authContexts')!).map(
        (item: { roles: { id: string }[] }) => item.roles[0].id
      )
    )
  await changeMemberships('platform-admin')
  await user.click()
  await expect.poll(companies).toEqual(['platform-admin'])
  await expect(page.getByRole('button', { name: '切换公司' })).toHaveCount(0)
  await changeMemberships('platform-admin', 'operations-manager')
  await expect.poll(companies).toEqual(['platform-admin', 'operations-manager'])
  await changeMemberships('platform-admin', 'auditor')
  await expect.poll(companies).toEqual(['platform-admin', 'auditor'])
  await changeMemberships('auditor')
  await expect(page).toHaveURL(/#\/login/)
})

test('切换公司后会话和菜单按新角色重建', async ({ page }) => {
  await installMockAdminSession(page)
  await page.goto('/#/home')
  await expect(page.locator('.navbar-right .user-dropdown')).toContainText(
    '小金科技（总部）'
  )

  await page.locator('.navbar-right .user-info').click()
  await page.getByRole('button', { name: '切换公司' }).click()
  await page
    .getByRole('button', {
      name: '进入 小金科技 · 小金科技（运营中心）',
    })
    .click()

  await expect(page).toHaveURL(/#\/home$/, { timeout: 20_000 })
  await expect(page.locator('.navbar-right .user-dropdown')).toContainText(
    '小金科技（运营中心）'
  )
  await expect(page.locator('.enterprise-overview')).toContainText('运营经理')
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem('token') || '""'))
  ).toMatch(/^mock-access\.demo-ops\./)

  await page.goto('/#/sys-manage/menu-manage')
  await expect(page).toHaveURL(/#\/401$/)
})

test('用户管理变更主/兼任公司后，下次登录进入新主公司', async ({ page }) => {
  test.setTimeout(90_000)
  await installMockAdminSession(page)
  await page.goto('/#/sys-manage/user-manage')
  const userRow = page.getByRole('row', { name: /zhangsan/ })
  await expect(userRow).toBeVisible()
  await expect(page.getByRole('row', { name: /wangwu/ })).toHaveCount(0)
  await userRow.locator('button').nth(1).click()
  await expect(page.getByText('企业归属与公司内角色')).toBeVisible()
  const operationsRow = page
    .locator('.membership-editor__row')
    .filter({ hasText: '小金科技（运营中心）' })
  await operationsRow.getByRole('button', { name: '设为主公司' }).click()
  await page.getByRole('button', { name: '确认修改' }).click()
  await expect(page.getByText('修改成功')).toBeVisible()

  const saved = await page.evaluate(() =>
    JSON.parse(
      localStorage.getItem('robot-admin:mock-enterprise-directory:v2') || '[]'
    )
  )
  const zhangsan = saved.find(
    (user: { username: string }) => user.username === 'zhangsan'
  )
  expect(
    zhangsan.memberships.find((item: { isPrimary: boolean }) => item.isPrimary)
      ?.contextId
  ).toBe('demo-ops')

  await page.evaluate(() => {
    for (const key of [
      'token',
      'refresh_token',
      'userInfo',
      'authContexts',
      'activeAuthContext',
    ])
      localStorage.removeItem(key)
  })
  await page.goto('/?auth-reset=1#/login')
  await page.getByPlaceholder('请输入用户名').fill('zhangsan')
  await solveDemoCaptcha(page)
  await page.locator('.c-login__submit-btn').click()
  await page
    .getByRole('button', { name: '进入小金科技（运营中心）', exact: true })
    .click()
  await expect(page).toHaveURL(/#\/home$/, { timeout: 20_000 })
  await expect(page.locator('.navbar-right .user-dropdown')).toContainText(
    '小金科技（运营中心）'
  )
  await expect(page.locator('.enterprise-overview')).toContainText(
    '小金科技（运营中心）'
  )
})

test('验证后选择兼任公司，进入后的菜单与切换公司保持一致', async ({ page }) => {
  test.setTimeout(60_000)
  await page.goto('/#/login', { waitUntil: 'domcontentloaded' })
  await solveDemoCaptcha(page)
  await page.locator('.c-login__submit-btn').click()
  await expect(page.locator('.login-workspace')).toContainText(
    '小金科技（总部）'
  )
  await page
    .getByRole('button', { name: '进入小金科技（运营中心）', exact: true })
    .click()
  await expect(page).toHaveURL(/#\/home$/, { timeout: 20_000 })
  await expect(page.locator('.enterprise-overview')).toContainText('运营经理')
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem('token') || '""'))
  ).toMatch(/^mock-access\.demo-ops\./)
  await page.goto('/#/sys-manage/menu-manage')
  await expect(page).toHaveURL(/#\/401$/)
  await page.locator('.navbar-right .user-info').click()
  await page.getByRole('button', { name: '切换公司' }).click()
  await page
    .getByRole('button', { name: '进入 小金科技 · 小金科技（总部）' })
    .click()
  await expect(page.locator('.enterprise-overview')).toContainText('企业管理员')
  await page.goto('/#/sys-manage/menu-manage')
  await expect(page).toHaveURL(/#\/sys-manage\/menu-manage$/)
})

test('返回账号登录立即清空已验证公司和票据，不能携带旧选择提交', async ({
  page,
}) => {
  test.setTimeout(60_000)
  await page.goto('/#/login', { waitUntil: 'domcontentloaded' })
  await solveDemoCaptcha(page)
  await page.locator('.c-login__submit-btn').click()
  await expect(
    page.getByRole('button', { name: '进入小金科技（总部）', exact: true })
  ).toBeEnabled()
  await page.getByRole('button', { name: '重新验证账号' }).click()
  await page.getByPlaceholder('请输入用户名').fill('STAFF')
  await expect(page.locator('.login-workspace')).not.toContainText(
    '小金科技（总部）'
  )
  await expect(
    page.getByRole('button', { name: '进入小金科技（总部）', exact: true })
  ).toHaveCount(0)
  await page.getByPlaceholder('请输入用户名').clear()
  await expect(page.locator('.login-workspace')).toContainText(
    '验证后选择工作公司，只有一家时自动进入'
  )
  await expect(page.locator('.c-login__submit-btn')).toBeDisabled()
  await page.getByPlaceholder('请输入密码').first().press('Enter')
  await expect(page).toHaveURL(/#\/login$/)
  expect(await page.evaluate(() => localStorage.getItem('token'))).toBeNull()
})

test('回车不能绕过登录人机验证', async ({ page }) => {
  await page.goto('/#/login', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('.login-workspace')).toContainText(
    '验证后选择工作公司，只有一家时自动进入'
  )
  await page.getByPlaceholder('请输入密码').first().press('Enter')
  await expect(page).toHaveURL(/#\/login$/)
  expect(await page.evaluate(() => localStorage.getItem('token'))).toBeNull()
  await expect(page.locator('.c-login__submit-btn')).toBeDisabled()
})

for (const layout of [
  { width: 390, mode: 'light' },
  { width: 1657, mode: 'dark' },
]) {
  test(`${layout.width}px ${layout.mode} 公司卡片和欢迎告别布局完整`, async ({
    page,
  }, testInfo) => {
    // 真实拼图、两次截图及进入/退出构成冷启动长链，单步骤仍沿用原有 5 秒断言。
    test.setTimeout(90_000)
    await page.setViewportSize({ width: layout.width, height: 1000 })
    await page.addInitScript(mode => {
      localStorage.setItem('theme-mode', mode)
    }, layout.mode)
    await page.goto('/#/login')
    await solveDemoCaptcha(page)
    await page.locator('.c-login__submit-btn').click()
    await expect(page.locator('.company-entry__item')).toHaveCount(3)
    await expect(
      page.getByRole('button', { name: '确认工作公司' })
    ).toHaveCount(0)
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth
      )
    ).toBeLessThanOrEqual(1)
    await page.screenshot({
      path: testInfo.outputPath('company-entry.png'),
      fullPage: true,
    })
    await page
      .getByRole('button', { name: '进入小金科技（总部）', exact: true })
      .click()
    const welcome = page
      .locator('.n-notification')
      .filter({ hasText: '欢迎回来' })
    await expect(welcome).toBeVisible()
    if (layout.mode === 'dark') {
      await expect(welcome).not.toHaveCSS(
        'background-color',
        'rgb(255, 255, 255)'
      )
    }
    await welcome.hover()
    const noticeBounds = (await welcome.boundingBox())!
    const accountBounds = (await page
      .locator('.navbar-right .user-info')
      .boundingBox())!
    expect(noticeBounds.y).toBeGreaterThan(
      accountBounds.y + accountBounds.height
    )
    await page.screenshot({ path: testInfo.outputPath('welcome.png') })
    await page.locator('.navbar-right .user-info').click()
    await page.getByText('退出登录', { exact: true }).click()
    await page.getByRole('button', { name: '确认退出', exact: true }).click()
    await expect(page).toHaveURL(/#\/login$/)
    await expect(
      page.locator('.n-notification').filter({ hasText: '已退出登录' })
    ).toBeVisible()
    await expect(welcome).toHaveCount(0)
    await expect(page.locator('.n-dialog')).toHaveCount(0)
    await page.screenshot({ path: testInfo.outputPath('farewell.png') })
  })
}
