/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-10-07
 * @Description: 首屏交互接管、真实路由等待、快速跳转和失败恢复的加载反馈回归
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import { test, expect, type Page } from '@playwright/test'
import { installMockAdminSession } from './auth-fixture'

const stepsModule =
  /(?:\/js\/31-steps-[^/]+\.js|\/src\/views\/demo\/31-steps\/index\.vue(?:\?.*)?)$/
const entryModule = /(?:\/js\/index-[^/]+\.js|\/src\/main\.ts)$/

/** 通过真实浏览器地址导航，不直接访问组件或隐藏的应用状态。 */
const navigate = (page: Page, path: string) =>
  page.evaluate(target => {
    window.location.hash = target
  }, path)

/** 首屏加载完成后开始路由切换，避免把两类反馈混为一谈。 */
const openWorkspace = async (page: Page, dark = false) => {
  await installMockAdminSession(page)
  if (dark)
    await page.addInitScript(() => localStorage.setItem('theme-mode', 'dark'))
  await page.setViewportSize({ width: 1440, height: 960 })
  await page.goto('/#/sys-manage/role-manage')
  await expect(page.locator('.role-management tbody')).toContainText(
    '超级管理员'
  )
  await expect(page.locator('.app-loading')).toBeHidden()
  await expect(page.locator('.c-page-loading')).toHaveCount(0)
  await expect(page.locator('.route-wave')).toHaveCount(0)
}

/** 测试期间阻塞真实模块请求，模拟弱网时的等待。 */
const holdModule = async (page: Page, pattern: RegExp) => {
  let release!: () => void
  const barrier = new Promise<void>(resolve => {
    release = resolve
  })
  await page.route(pattern, async route => {
    await barrier
    await route.continue()
  })
  return release
}

for (const { mode, reduced } of [
  { mode: 'light', reduced: false },
  { mode: 'dark', reduced: false },
  { mode: 'dark', reduced: true },
]) {
  test(`首屏 ${mode}${reduced ? ' 减少动态效果' : ''}展示品牌，挂载后交还交互`, async ({
    page,
  }, info) => {
    await page.setViewportSize(
      mode === 'dark'
        ? { width: 390, height: 844 }
        : { width: 1440, height: 960 }
    )
    await page.emulateMedia({
      reducedMotion: reduced ? 'reduce' : 'no-preference',
    })
    await page.addInitScript(theme => {
      localStorage.setItem('theme-mode', theme)
      const { animate } = Element.prototype
      /** 暂停首屏淡出，以便验证淡出期间实际可以操作登录页。 */
      Element.prototype.animate = function pauseStartupFade(...args) {
        const animation = animate.apply(this, args)
        if (this.id === 'app-loading') animation.pause()
        return animation
      }
    }, mode)
    const requests: string[] = []
    page.on('request', request =>
      requests.push(new URL(request.url()).pathname)
    )

    const release = await holdModule(page, entryModule)
    const splash = page.locator('.app-loading')
    try {
      await page.goto('/#/login', { waitUntil: 'commit' })
      const status = splash.getByRole('status', { name: '加载中' })
      await expect(status).toHaveCSS('opacity', '1')
      await expect(status).toHaveCSS('animation-name', 'none')
      await expect(splash.locator('.app-loading__orbit')).toHaveCSS(
        'animation-delay',
        '0s'
      )
      await expect(status).toHaveText('Robot Admin')
      const background =
        mode === 'dark' ? 'rgb(13, 20, 32)' : 'rgb(243, 246, 252)'
      await expect(splash).toHaveCSS('background-color', background)
      await expect(page.locator('html')).toHaveCSS(
        'background-color',
        background
      )
      await expect(
        splash.locator('svg.app-loading__mark .app-loading__mascot')
      ).toBeVisible()
      await expect(splash.locator('img, image')).toHaveCount(0)
      const animations = await splash.evaluate(el =>
        el
          .getAnimations({ subtree: true })
          .filter(animation => animation instanceof CSSAnimation)
          .map(animation => ({
            name: animation.animationName,
            state: animation.playState,
          }))
      )
      expect(animations).toEqual(
        reduced
          ? []
          : expect.arrayContaining([
              { name: 'startup-orbit', state: 'running' },
              { name: 'startup-float', state: 'running' },
            ])
      )
      await page.screenshot({ path: info.outputPath(`startup-${mode}.png`) })
    } finally {
      release()
    }

    const username = page.getByPlaceholder('请输入用户名')
    if (!reduced) {
      await expect(splash).toHaveAttribute('data-leaving', '')
      await expect(splash).toHaveCSS('pointer-events', 'none')
      await Promise.all(
        ['orbit', 'mascot'].map(part =>
          expect(splash.locator(`.app-loading__${part}`)).toHaveCSS(
            'animation-play-state',
            'running'
          )
        )
      )
      await username.click()
      await expect(username).toBeFocused()
      await expect(splash.locator('.app-loading__title')).toHaveCSS(
        'opacity',
        '0'
      )
      await splash.evaluate(el =>
        el.getAnimations().forEach(animation => animation.finish())
      )
    }
    await expect(username).toBeEditable()
    await expect(splash).toHaveCount(0)
    await expect(page.locator('#loading-style')).toHaveCount(0)
    expect(requests).not.toContain('/startup-robot.webp')
    expect(requests).not.toContain('/robot.gif')
    expect(requests).not.toContain('/loading-init.js')
    expect(requests).not.toContain('/theme-init.js')
    expect(requests).not.toContain('/startup.js')
  })
}

for (const dark of [false, true]) {
  test(`${dark ? '暗色' : '亮色'}慢路由显示波形 SVG，模块就绪后结束且保留布局`, async ({
    page,
  }, info) => {
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    await openWorkspace(page, dark)
    const release = await holdModule(page, stepsModule)
    await navigate(page, '/demo/steps')
    const overlay = page.locator('.c-page-loading')
    try {
      await expect(overlay.getByRole('status')).toBeVisible()
      await expect(page.locator('#nprogress')).toHaveCount(0)
      await expect(overlay.locator('svg')).toHaveAttribute(
        'aria-hidden',
        'true'
      )
      expect(
        await overlay.evaluate(el => getComputedStyle(el).pointerEvents)
      ).toBe('none')
      const colors = await overlay.evaluate(el => {
        const probe = document.createElement('span')
        probe.style.color = 'var(--app-primary)'
        document.querySelector('.role-management')!.append(probe)
        const primary = getComputedStyle(probe).color
        probe.remove()
        return { color: getComputedStyle(el).color, primary }
      })
      expect(colors.color).toBe(colors.primary)
      await expect(page.locator('.role-management')).toBeVisible()
      await page.screenshot({
        path: info.outputPath(`page-loading-${dark ? 'dark' : 'light'}.png`),
      })
    } finally {
      release()
    }
    await expect(
      page.getByText('进度步骤条组件场景示例', { exact: true })
    ).toBeVisible()
    await expect(overlay).toHaveCount(0)
    await expect(page.locator('.route-wave')).toHaveCount(0)
    expect(errors).toEqual([])
  })
}

test('缓存页在正文中央播放一次心跳，页面可交互且表格加载时不叠加', async ({
  page,
}, info) => {
  await openWorkspace(page)
  await page.locator('#guide-menu').getByText('首页', { exact: true }).click()
  await expect(page.locator('.project-homepage')).toBeVisible()
  await expect(page.locator('.c-page-loading')).toHaveCount(0)
  // 停在波形中段，验证目标页的渲染和操作均不等待动画结束。
  await page.addStyleTag({
    content: `.route-wave {
      animation-duration: 30s !important;
      animation-delay: -9s !important;
      animation-play-state: paused !important;
    }`,
  })
  // 观测真实挂载次数，验证遮罩从未插入，而非恰好错过一帧。
  await page.evaluate(() => {
    let seen = false
    document.addEventListener('transitionrun', event => {
      if (
        event.target instanceof HTMLElement &&
        event.target.matches('.role-management') &&
        ['opacity', 'transform'].includes(event.propertyName)
      )
        event.target.dataset[event.propertyName] = 'started'
    })
    const observer = new MutationObserver(records => {
      if (
        records.some(record =>
          [...record.addedNodes].some(
            node =>
              node instanceof Element &&
              (node.matches('.c-page-loading, #nprogress') ||
                node.querySelector('.c-page-loading, #nprogress'))
          )
        )
      )
        seen = true
    })
    observer.observe(document.body, { childList: true, subtree: true })
    document.body.dataset.finishLoadingObservation = 'pending'
    window.addEventListener(
      'finish-loading-observation',
      () => {
        observer.disconnect()
        document.body.dataset.finishLoadingObservation = String(seen)
      },
      { once: true }
    )
  })
  await page
    .locator('[data-guide="tags"]')
    .getByText('角色管理', { exact: true })
    .click()
  await expect(page.locator('.role-management tbody')).toContainText(
    '超级管理员'
  )
  const wave = page.locator('.route-wave')
  await expect(wave).toHaveCSS('opacity', '1')
  await expect(wave).toHaveCSS('pointer-events', 'none')
  await expect(wave).toBeVisible()
  const content = await page
    .locator('.n-layout-content:is(.app-content, .main-content)')
    .boundingBox()
  const pulse = await wave.boundingBox()
  expect(pulse!.x + pulse!.width / 2).toBeCloseTo(
    content!.x + content!.width / 2,
    0
  )
  expect(pulse!.y + pulse!.height / 2).toBeCloseTo(
    content!.y + content!.height / 2,
    0
  )
  const target = page.locator('.role-management')
  await expect(target).toHaveAttribute('data-opacity', 'started')
  await expect(target).toHaveAttribute('data-transform', 'started')
  await page.screenshot({ path: info.outputPath('route-wave.png') })
  await page.clock.install()
  await page.clock.pauseAt(new Date(Date.now() + 100))
  await target.getByRole('button', { name: '刷新', exact: true }).click()
  await page.clock.runFor(32)
  await expect(target.locator('.c-table-wrapper')).toHaveAttribute(
    'aria-busy',
    'true'
  )
  await expect(wave).toHaveCSS('visibility', 'hidden')
  await wave.evaluate(el =>
    el.getAnimations().forEach(animation => animation.finish())
  )
  await expect(wave).toHaveCount(0)
  await page.evaluate(() =>
    window.dispatchEvent(new Event('finish-loading-observation'))
  )
  await expect(page.locator('body')).toHaveAttribute(
    'data-finish-loading-observation',
    'false'
  )
})

test('大动画淡出时连续换页，目标页立即打开且不补播心跳', async ({ page }) => {
  await openWorkspace(page)
  // 拉长离场窗口并冻结意外出现的心跳，避免短暂重叠被断言重试漏掉。
  await page.addStyleTag({
    content: `
      .c-page-loading-fade-leave-active { transition-duration: 3s !important }
      .route-wave { animation-play-state: paused !important }
    `,
  })
  const release = await holdModule(page, stepsModule)
  const overlay = page.locator('.c-page-loading')
  try {
    await navigate(page, '/demo/steps')
    await expect(overlay).toHaveCSS('opacity', '1')
  } finally {
    release()
  }
  await expect(overlay).toHaveClass(/fade-leave-active/)
  await page
    .locator('[data-guide="tags"]')
    .getByText('角色管理', { exact: true })
    .click()
  await expect(page.locator('.role-management')).toBeVisible()
  await expect(overlay).toBeVisible()
  await expect(page.locator('.route-wave')).toHaveCount(0)
  await overlay.evaluate(el =>
    el.getAnimations().forEach(animation => animation.finish())
  )
  await expect(overlay).toHaveCount(0)
  await expect(page.locator('.route-wave')).toHaveCount(0)
})

test('慢导航途中换页，旧模块迟到不会恢复遮罩或覆盖目标页', async ({ page }) => {
  await openWorkspace(page)
  const release = await holdModule(page, stepsModule)
  await navigate(page, '/demo/steps')
  try {
    await expect(page.locator('.c-page-loading')).toBeVisible()
    await navigate(page, '/home')
    await expect(page.locator('.project-homepage')).toBeVisible()
    await expect(page.locator('.c-page-loading')).toHaveCount(0)
  } finally {
    release()
  }
  await expect(page).toHaveURL(/#\/home$/)
  await expect(
    page.getByText('进度步骤条组件场景示例', { exact: true })
  ).toHaveCount(0)
  await expect(page.locator('.c-page-loading')).toHaveCount(0)
})

test('减少动态效果时保留清晰状态提示，轨道与波形停止动画', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openWorkspace(page)
  const release = await holdModule(page, stepsModule)
  await navigate(page, '/demo/steps')
  try {
    const status = page.locator('.c-page-loading').getByRole('status')
    await expect(status).toBeVisible()
    expect(
      await status
        .locator('svg [class]')
        .evaluateAll(elements =>
          elements.every(el => getComputedStyle(el).animationName === 'none')
        )
    ).toBe(true)
  } finally {
    release()
  }
  await expect(page.locator('.c-page-loading')).toHaveCount(0)
  await navigate(page, '/sys-manage/role-manage')
  await expect(page.locator('.role-management')).toBeVisible()
  await expect(page.locator('.route-wave')).toHaveCount(0)
})

test('首屏模块短暂失效自动恢复一次，持续失败可手动重试', async ({ page }) => {
  let failures = 0
  await page.route(/\/js\/401-[^/]+\.js$/, route => {
    if (failures < 2) {
      failures++
      return route.abort('failed')
    }
    return route.continue()
  })
  await page.goto('/#/401', { waitUntil: 'commit' })
  const retry = page.getByRole('button', { name: '重新加载' })
  await expect(retry).toBeVisible()
  expect(failures).toBe(2)
  await retry.click()
  await expect(page.locator('#app[data-v-app]')).toBeVisible()
  await expect(page.locator('.app-loading')).toHaveCount(0)
})

test('已打开工作区的目标模块失败不刷新原页面，路由遮罩结束', async ({
  page,
}) => {
  await openWorkspace(page)
  await page.route(stepsModule, route => route.abort('failed'))
  await navigate(page, '/demo/steps')
  await expect(page.getByText(/页面资源加载失败/)).toBeVisible()
  await expect(page.getByText('操作失败，请稍后重试')).toHaveCount(0)
  await expect(page.locator('.role-management tbody')).toContainText(
    '超级管理员'
  )
  await expect(page.locator('.c-page-loading')).toHaveCount(0)
})

test('图编辑器预取失败保留当前新增计划草稿和滚轮取消行为', async ({ page }) => {
  await installMockAdminSession(page)
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'connection', {
      value: { effectiveType: '4g' },
    })
    Object.defineProperty(navigator, 'deviceMemory', { value: 8 })
  })
  let release!: () => void
  const waitForDraft = new Promise<void>(resolve => {
    release = resolve
  })
  const editor = /\/js\/29-antv-x6-editor-[^/]+\.js$/
  await page.route(editor, async route => {
    await waitForDraft
    await route.abort('failed')
  })
  const failed = page.waitForEvent('requestfailed', request =>
    editor.test(request.url())
  )
  await page.goto('/#/production-sales/production-plan', {
    waitUntil: 'domcontentloaded',
  })
  await page.getByRole('button', { name: '新增计划', exact: true }).click()
  const customer = page
    .locator('.c-form-modal .n-form-item')
    .filter({ hasText: '客户' })
    .locator('input')
    .first()
  await customer.fill('华东新材')
  const nextPrefetch = page.waitForRequest(/\/js\/13-calendar-[^/]+\.js$/)
  release()
  await failed
  await nextPrefetch
  await expect(customer).toHaveValue('华东新材')
  await expect(customer).toBeFocused()
  expect(
    await page.evaluate(() => {
      const element = document.createElement('div')
      element.addEventListener('wheel', e => e.preventDefault())
      const event = new WheelEvent('wheel', { cancelable: true })
      element.dispatchEvent(event)
      return event.defaultPrevented
    })
  ).toBe(true)
  await page.unroute(editor)
  await page
    .locator('.c-form-modal')
    .getByRole('button', { name: '取消', exact: true })
    .click()
  await navigate(page, '/editor/antv-x6-editor')
  await expect(page.locator('.x6-node')).toHaveCount(6)
  expect(
    await page.evaluate(
      () => performance.getEntriesByType('navigation')[0].toJSON().type
    )
  ).toBe('navigate')
})
