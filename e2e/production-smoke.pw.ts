/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-09-30
 * @FilePath: \Robot_Admin\e2e\production-smoke.pw.ts
 * @Description: 演示生产构建的关键页面浏览器回归测试
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */

import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { installMockAdminSession } from './auth-fixture'

const vercelConfig = JSON.parse(
  readFileSync(new URL('../vercel.json', import.meta.url), 'utf8')
) as {
  headers: Array<{ headers: Array<{ key: string; value: string }> }>
}
const productionCsp =
  vercelConfig.headers[0]?.headers.find(
    header => header.key === 'Content-Security-Policy'
  )?.value ?? ''

test('MachReport 从首页进入，按区域对账并按需导出 Excel 和中文 PDF', async ({
  page,
}) => {
  await installMockAdminSession(page)
  const fonts: string[] = []
  page.on('request', request => {
    if (
      request.method() === 'GET' &&
      request.url().endsWith('order-statement.otf')
    )
      fonts.push(request.url())
  })
  await page.goto('/#/home')
  await page.locator('.home-entry[href*="mach-report"]').click()
  const report = page.locator('.report-view')
  await expect(report).toContainText('区域订单对账单')
  const region = report.getByRole('combobox', { name: '订单区域' })
  await region.selectOption({ label: '华东' })
  const query = report.getByRole('button', { name: /查\s*询$/ })
  await query.click()
  await expect(report).toContainText('MT-2026-00001')
  await expect(report).toContainText(/订单合计\s*138\s*383,960\.00/)

  const exportReport = async (format: 'Excel' | 'PDF') => {
    await report.getByRole('button', { name: '导出', exact: true }).click()
    const pending = page.waitForEvent('download')
    await report.getByRole('menuitem', { name: `导出 ${format}` }).click()
    const file = await pending
    expect(await file.failure()).toBeNull()
    return readFileSync(await file.path())
  }
  const excel = await exportReport('Excel')
  expect(excel.toString('ascii', 0, 2)).toBe('PK')
  expect(fonts).toHaveLength(0)
  const pdf = await exportReport('PDF')
  expect(pdf.toString('ascii', 0, 5)).toBe('%PDF-')
  expect(fonts).toHaveLength(1)
  await report.getByRole('button', { name: /重\s*置$/ }).click()
  await expect(region).toHaveValue('')
  await query.click()
  await expect(report).toContainText('华北区域')
})

test('生产 CSP 下屏蔽外站后，登录机器人仍能加载并在鼠标移动时渲染', async ({
  page,
  baseURL,
}) => {
  test.setTimeout(45_000)
  const resources: string[] = []
  await page.setViewportSize({ width: 1120, height: 700 })
  expect(productionCsp).toBeTruthy()
  expect(productionCsp).toContain("media-src 'self' data: blob: https:;")

  const probeScript = `
    window.__cspProbe = (async () => {
      let jsEvalBlocked = false
      try { eval('1 + 1') } catch (error) {
        jsEvalBlocked = error instanceof EvalError
      }
      let wasmAvailable = false
      try {
        await WebAssembly.compile(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0]))
        wasmAvailable = true
      } catch {}
      return { jsEvalBlocked, wasmAvailable }
    })()
  `

  await page.route('**/*', async route => {
    const url = new URL(route.request().url())
    if (url.origin !== baseURL) return route.abort()
    if (/\.(splinecode|wasm)$|\/js\/spline\//.test(url.pathname))
      resources.push(url.pathname)
    if (route.request().url().endsWith('/csp-probe.js')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/javascript',
        body: probeScript,
      })
      return
    }

    if (route.request().resourceType() !== 'document') {
      await route.continue()
      return
    }

    const response = await route.fetch()
    await route.fulfill({
      response,
      headers: {
        ...response.headers(),
        'content-security-policy': productionCsp,
      },
    })
  })

  const runtimeResponse = page.waitForResponse(response =>
    /\/js\/spline\/[^/]+\/runtime\.js$/.test(new URL(response.url()).pathname)
  )
  await page.goto('/#/login')
  await expect(
    page.locator('link[rel="preload"][as="script"][href*="/js/login-"]')
  ).toHaveCount(1)
  const runtime = await runtimeResponse
  expect(runtime.ok()).toBe(true)
  expect(new URL(runtime.url()).origin).toBe(new URL(page.url()).origin)
  expect(
    await page.evaluate(
      async url => typeof (await import(url)).Application,
      runtime.url()
    )
  ).toBe('function')
  await page.addScriptTag({ url: new URL('/csp-probe.js', page.url()).href })
  const capabilities = await page.evaluate(
    () =>
      (
        window as typeof window & {
          __cspProbe: Promise<{
            jsEvalBlocked: boolean
            wasmAvailable: boolean
          }>
        }
      ).__cspProbe
  )
  expect(capabilities).toEqual({ jsEvalBlocked: true, wasmAvailable: true })
  const canvas = page.locator('.spline-background canvas.is-ready')
  await expect(canvas).toHaveCSS('opacity', '1', { timeout: 20_000 })
  await expect(page.locator('.robot-progress')).toHaveCount(0)
  await expect(page.locator('.spline-poster')).toHaveCSS('opacity', '0')
  for (const suffix of [
    '.splinecode',
    '/process.wasm',
    '/runtime.js',
    '/process.js',
  ])
    expect(
      resources.filter(path => path.endsWith(suffix)),
      suffix
    ).toHaveLength(1)
  await page.mouse.move(510, 240)
  const frame = await canvas.screenshot()
  await page.mouse.move(1060, 240, { steps: 6 })
  await expect
    .poll(async () => (await canvas.screenshot()).equals(frame))
    .toBe(false)
})

test('场景下载失败保留首帧和登录功能，网络恢复后可重新开启互动', async ({
  page,
}) => {
  const icons: string[] = []
  page.on('request', request => {
    if (/api\.(iconify\.design|simplesvg\.com|unisvg\.com)/.test(request.url()))
      icons.push(request.url())
  })
  await page.route('**/*.splinecode*', route => route.abort())
  await page.goto('/#/login')
  const poster = page.locator('.spline-poster')
  await expect(
    page.locator('link[rel="preload"][as="image"][href*="login-robot-"]')
  ).toHaveCount(1)
  await poster.evaluate(node => (node as HTMLImageElement).decode())
  await expect(poster).toHaveCSS('opacity', '1')
  await expect(page.locator('.login-logo')).toHaveCount(0)
  await expect(page.locator('.c-login__input-icon svg').first()).toBeVisible()
  const retry = page.getByRole('button', { name: '开启 3D 互动' })
  await expect(retry).toBeVisible()
  await expect(page.getByPlaceholder('请输入用户名')).toBeEditable()
  expect(icons).toEqual([])
  await page.unroute('**/*.splinecode*')
  await retry.click()
  await expect(page.locator('.spline-background canvas.is-ready')).toBeVisible({
    timeout: 20_000,
  })
})

for (const dependency of ['process.js', 'process.wasm']) {
  test(`建模依赖 ${dependency} 请求中断后可原地重试，保留已填写的账号`, async ({
    page,
  }) => {
    const resource = `**/${dependency}`
    await page.route(resource, route => route.abort())
    await page.goto('/#/login')
    const retry = page.getByRole('button', { name: '开启 3D 互动' })
    await expect(retry).toBeVisible()
    const username = page.getByPlaceholder('请输入用户名')
    await username.fill('demo-retry')
    await page.unroute(resource)
    await retry.click()
    await expect(page.locator('.spline-background canvas.is-ready')).toHaveCSS(
      'opacity',
      '1',
      { timeout: 20_000 }
    )
    await expect(username).toHaveValue('demo-retry')
  })
}

test('省流量时先显示首帧，用户开启后再请求互动模型', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'connection', {
      value: { saveData: true, effectiveType: '4g' },
    })
  })
  const resources: string[] = []
  page.on('request', request => {
    const { pathname } = new URL(request.url())
    if (/\.(splinecode|wasm)$|\/js\/spline\//.test(pathname))
      resources.push(pathname)
  })
  await page.goto('/#/login')
  const activate = page.getByRole('button', { name: '开启 3D 互动' })
  await expect(activate).toBeVisible()
  await expect(page.locator('.spline-poster')).toBeVisible()
  await expect(page.locator('.spline-background canvas')).toHaveCount(0)
  expect(resources).toEqual([])
  await activate.click()
  await expect(page.locator('.spline-background canvas.is-ready')).toBeVisible({
    timeout: 30_000,
  })
  expect(resources.filter(path => path.endsWith('.splinecode'))).toHaveLength(1)
})

test('窄屏减少动效时默认显示首帧，主动开启后才加载 3D', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/#/login')
  await expect(page.locator('.spline-background canvas')).toHaveCount(0)
  await expect(page.locator('link[rel="preload"][as="fetch"]')).toHaveCount(0)
  const poster = await page.locator('.spline-poster').boundingBox()
  const panel = await page.locator('.login-wrapper').boundingBox()
  expect(poster!.y + poster!.height).toBeLessThanOrEqual(panel!.y)
  await expect(page.locator('.c-login__submit-btn')).toBeInViewport()
  await page.getByRole('button', { name: '开启 3D 互动' }).click()
  await expect(page.locator('.spline-background canvas.is-ready')).toBeVisible({
    timeout: 20_000,
  })
})

test('未登录访问业务页会回到登录页，演示凭据保持可见', async ({ page }) => {
  const pageErrors: string[] = []
  page.on('pageerror', error => pageErrors.push(error.message))

  await page.goto('/#/home')
  await expect(page).toHaveURL(/#\/login$/)
  await expect(page.getByPlaceholder('请输入用户名')).toHaveValue('CHENY')
  await expect(page.getByPlaceholder('请输入密码').first()).toHaveValue(
    '123456'
  )
  expect(pageErrors).toEqual([])
})

test('真实业务构建不会预填演示账号与密码', async ({ page }) => {
  await page.goto('http://127.0.0.1:4174/#/login')
  await expect(page.getByPlaceholder('请输入用户名')).toHaveValue('')
  await expect(page.getByPlaceholder('请输入密码').first()).toHaveValue('')
})

test('认证壳层、地图及退出登录在正式产物中可用', async ({ page }) => {
  const pageErrors: string[] = []
  page.on('pageerror', error => pageErrors.push(error.message))
  await installMockAdminSession(page)

  await page.goto('/#/home')
  await expect(page.locator('#guide-menu')).toBeVisible()

  await page.goto('/#/plugins/map')
  await expect(page.locator('.leaflet-container')).toHaveCount(1)
  await expect(page.locator('.n-message--error')).toHaveCount(0)

  await page.locator('.user-info').first().click()
  await page.getByText('退出登录', { exact: true }).click()
  await page.getByRole('button', { name: '确认退出' }).click()
  await expect(page).toHaveURL(/#\/login$/)
  expect(await page.evaluate(() => localStorage.getItem('token'))).toBeNull()
  expect(pageErrors).toEqual([])
})
