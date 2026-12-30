/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-10-05
 * @FilePath: \Robot_Admin\e2e\error-page-colors.pw.ts
 * @Description: 异常页冷加载与导航后的真实渐变配色回归，防止懒加载扫描遗漏
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import { expect, test } from '@playwright/test'
import { installMockAdminSession } from './auth-fixture'

const errorPages = [
  { code: '401', from: 'rgb(248', via: 'rgb(127', icon: 'rgb(251, 146, 60)' },
  { code: '403', from: 'rgb(96', via: 'rgb(30', icon: 'rgb(129, 140, 248)' },
  { code: '404', from: 'rgb(34', via: 'rgb(88', icon: 'rgb(192, 132, 252)' },
  {
    code: '500',
    from: 'rgb(251, 113, 133)',
    via: 'rgb(30, 41, 59)',
    icon: 'rgb(253, 164, 175)',
  },
]
for (const error of errorPages) {
  test(`${error.code} 冷加载、刷新和跨页面返回保持彩色渐变`, async ({
    page,
  }) => {
    await installMockAdminSession(page)
    /** 每次导航完成后检查真实浏览器配色，不依赖类名存在。 */
    const assertColors = async () => {
      const code = page.locator('.error-screen h1')
      await expect(code).toHaveText(error.code)
      const colors = await code.evaluate(element => {
        const style = getComputedStyle(element)
        const wrapper = element.closest('.error-screen')!
        const icon = wrapper.querySelector('[class*="text-6xl"]')!
        return {
          text: style.backgroundImage,
          background: getComputedStyle(wrapper).backgroundImage,
          icon: getComputedStyle(icon).color,
          filter: getComputedStyle(document.documentElement).filter,
        }
      })
      expect(colors.text).toContain(error.from)
      expect(colors.background).toContain(error.via)
      expect(colors.icon).toBe(error.icon)
      expect(colors.filter).toBe('none')
      await expect(
        page.getByRole('button', { name: '返回首页', exact: true })
      ).toHaveCSS('background-image', /linear-gradient/)
    }
    await page.goto(`/#/error-page/${error.code}`)
    await assertColors()
    const particles = page.locator('[data-error-particle]')
    await expect(particles).toHaveCount(20)
    const positions = await particles.evaluateAll(elements =>
      elements.map(el => el.getAttribute('style'))
    )
    await expect(page.locator('.error-screen__countdown')).toContainText('4秒')
    expect(
      await particles.evaluateAll(elements =>
        elements.map(el => el.getAttribute('style'))
      )
    ).toEqual(positions)
    await page.reload()
    await assertColors()
    await page.goto('/#/home')
    await page.goto(`/#/error-page/${error.code}`)
    await assertColors()
    await page.getByRole('button', { name: '返回首页', exact: true }).click()
    await expect(page.locator('.enterprise-overview')).toBeVisible()
  })
}

for (const [height, action, target] of [
  [720, '返回上页', '/dashboard/statistics'],
  [600, '返回首页', '/home'],
] as const) {
  test(`从菜单进入 404，${height}px 高度下无需滚动即可${action}`, async ({
    page,
  }) => {
    await installMockAdminSession(page)
    await page.setViewportSize({ width: 1366, height })
    await page.goto('/#/dashboard/statistics')
    const menu = page.locator('#guide-menu')
    await menu.getByText('异常页面', { exact: true }).click()
    await menu.getByText('404', { exact: true }).click()
    const button = page.getByRole('button', { name: action, exact: true })
    // 自动点击会先滚动元素，须提前检查按钮是否已完整处于可视区。
    await expect(button).toBeInViewport({ ratio: 1 })
    await button.click()
    await expect(page).toHaveURL(`/#${target}`)
  })
}

test('直接打开 404 没有站内历史，返回上页回到首页', async ({ page }) => {
  await installMockAdminSession(page)
  await page.goto('/#/404')
  await page.getByRole('button', { name: '返回上页' }).click()
  await expect(page.locator('.enterprise-overview')).toBeVisible()
})

test('访客直接打开 404，返回上页按访问权限进入登录页', async ({ page }) => {
  await page.goto('/#/404')
  await page.getByRole('button', { name: '返回上页' }).click()
  await expect(page).toHaveURL('/#/login')
})

for (const path of ['/401', '/404']) {
  test(`免登录 ${path} 入口同样保留配色`, async ({ page }) => {
    await page.goto(`/#${path}`)
    const code = page.locator('.error-screen h1')
    await expect(code).toHaveText(path === '/401' ? '401' : '404')
    await expect(code).toHaveCSS('background-image', /linear-gradient/)
  })
}
test('暂停返回后可以阅读错误说明，继续时沿用剩余时间', async ({ page }) => {
  await installMockAdminSession(page)
  await page.clock.install()
  await page.goto('/#/error-page/404')
  await page.getByRole('button', { name: '暂停', exact: true }).click()
  await page.clock.fastForward(6000)
  await expect(page.locator('.error-screen__countdown')).toContainText('已暂停')
  await page.getByRole('button', { name: '继续', exact: true }).click()
  await page.clock.runFor(5100)
  await expect(page).toHaveURL('/#/home')
})
