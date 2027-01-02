/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-10-07
 * @Description: 首屏交互接管、真实路由等待、快速跳转和失败恢复的加载反馈回归
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import brandConfig from '../src/brand.config.json' with { type: 'json' }
import { test, expect, type Locator, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { installMockAdminSession } from './auth-fixture'

const stepsModule =
  /(?:\/js\/31-steps-[^/]+\.js|\/src\/views\/demo\/31-steps\/index\.vue(?:\?.*)?)$/
const entryModule = /(?:\/js\/index-[^/]+\.js|\/src\/main\.ts)$/
const entryStyle = /\/assets\/index-[^/]+\.css$/
const icon = readFileSync('public/robot-admin.svg', 'base64')
const sceneFile = /\.splinecode(?:\?.*)?$/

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

/** 校验内置图案和自定义品牌图案不会同时加载。 */
async function expectBrandMark(splash: Locator, mark: Locator) {
  await expect(splash.locator('img, image')).toHaveCount(
    brandConfig.logo ? 1 : 0
  )
  if (brandConfig.logo) {
    await expect(mark.locator('video, .app-loading__patrol')).toHaveCount(0)
    const src = await mark.locator('img').getAttribute('src')
    expect(src?.endsWith('/' + brandConfig.logo)).toBe(true)
  } else {
    await expect(mark.locator('.visor')).toHaveCSS(
      'background-image',
      /data:image\/webp;base64,/
    )
  }
}

/** 视频到达前检查独立的转头、转身和展臂，整体浮动不能算巡视。 */
async function expectPatrol(mark: Locator) {
  const patrol = mark.locator('.app-loading__patrol')
  const visor = patrol.locator('.visor')
  await expect(patrol).toBeVisible()
  const initial = await visor.evaluate(el => getComputedStyle(el).transform)
  await expect(visor).not.toHaveCSS('transform', initial)
  const [right, left, spread] = await patrol.evaluate(el => {
    const animations = el.getAnimations({ subtree: true })
    const matrix = (selector: string) =>
      new DOMMatrixReadOnly(
        getComputedStyle(el.querySelector(selector)!).transform
      )
    return [750, 3250, 2500].map(time => {
      for (const animation of animations) {
        const timing = animation.effect!.getTiming()
        animation.currentTime =
          timing.iterations === 1 ? time / 5 : time + timing.delay
      }
      return {
        face: matrix('.visor').m41,
        chest: matrix('.chest').m41,
        arm: matrix('.arm').b,
        opposite: matrix('.arm.right').b,
      }
    })
  })
  expect(right.face).toBeGreaterThan(5)
  expect(left.face).toBeLessThan(-5)
  expect(right.chest).toBeGreaterThan(5)
  expect(left.chest).toBeLessThan(-5)
  expect(spread.arm).toBeGreaterThan(0.5)
  expect(spread.opposite).toBeLessThan(-0.5)
}

test('工作台热刷新完整播放一次短巡视，首轮播放期间应用已在挂载', async ({
  page,
}) => {
  test.skip(!!brandConfig.logo, '自定义品牌图案没有机甲巡视')
  await installMockAdminSession(page)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/#/home')
  await expect(page.locator('#app-loading')).toHaveCount(0)
  await page.addInitScript(() => {
    document.addEventListener('animationend', event => {
      if (event.animationName === 'patrol-lift')
        performance.mark('patrol-complete')
    })
    new MutationObserver(() => {
      if (
        document.querySelector('#app-loading[data-leaving]') &&
        !performance.getEntriesByName('leaving').length
      )
        performance.mark('leaving')
    }).observe(document, {
      subtree: true,
      attributes: true,
      attributeFilter: ['data-leaving'],
    })
  })
  await page.reload()
  await expect(page.locator('#app-loading')).toHaveCount(0)
  const timings = await page.evaluate(() => {
    const time = (name: string) =>
      performance.getEntriesByName(name)[0]?.startTime
    return {
      mounted: time('robot:mounted'),
      intro: time('patrol-complete'),
      fade: time('leaving'),
    }
  })
  expect(timings.intro).toBeGreaterThanOrEqual(950)
  expect(timings.fade).toBeGreaterThanOrEqual(timings.intro - 40)
  expect(timings.fade - Math.max(timings.mounted, timings.intro)).toBeLessThan(
    250
  )
  await expect(page.locator('#app')).toHaveJSProperty('inert', false)
})

for (const mode of ['light', 'dark']) {
  test(`工作台 ${mode} 主题启动时使用深蓝极光，机甲和脉冲在视频到达前已运动`, async ({
    page,
  }) => {
    await installMockAdminSession(page)
    await page.addInitScript(
      theme => localStorage.setItem('theme-mode', theme),
      mode
    )
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    const release = await holdModule(page, entryModule)
    const releaseVideo = await holdModule(page, /\/boot-robot[^/]*\.webm$/)
    const splash = page.locator('#app-loading')
    try {
      await page.goto('/#/home', { waitUntil: 'commit' })
      await expect(splash.getByRole('status', { name: '加载中' })).toBeVisible()
      await expect(page.locator('html')).toHaveAttribute('data-theme', mode)
      await expect(splash).toHaveCSS('background-image', /rgb\(21, 47, 83\)/)
      await expect(splash).toHaveCSS('color', 'rgb(238, 244, 255)')
      const mark = splash.locator('.app-loading__mark')
      await expectBrandMark(splash, mark)
      const caption = splash.locator('.app-loading__caption')
      await expect(caption).toHaveText(brandConfig.subtitle || '机器人管理系统')
      const pulse = caption.locator('.app-loading__pulse')
      await expect(pulse).toBeInViewport({ ratio: 1 })
      const animations = await pulse.evaluate(el =>
        el.getAnimations({ subtree: true }).map(animation => ({
          delay: animation.effect?.getTiming().delay,
          state: animation.playState,
        }))
      )
      expect(animations).toHaveLength(3)
      expect(new Set(animations.map(a => a.delay)).size).toBe(3)
      expect(animations.every(a => a.state === 'running')).toBe(true)
      if (!brandConfig.logo) {
        const video = mark.locator('video')
        await expect(video).toHaveJSProperty('readyState', 0)
        await expectPatrol(mark)
        releaseVideo()
        await expect(video).toHaveJSProperty('paused', false)
        await expect(video).toHaveCSS('opacity', '1')
        await expect(mark.locator('.app-loading__patrol')).toBeHidden()
        // 刚才停在展臂阶段，视频必须从同一进度接续。
        const offset = await mark.evaluate(el => {
          const video = el.querySelector('video')!
          const [motion] = el
            .querySelector('.app-loading__patrol')!
            .getAnimations()
          const elapsed =
            Number(motion.currentTime) - motion.effect!.getTiming().delay
          const phase = (elapsed / 1000) % video.duration
          const delta = Math.abs(phase - video.currentTime)
          return Math.min(delta, video.duration - delta)
        })
        expect(offset).toBeLessThan(0.4)
      }
    } finally {
      releaseVideo()
      release()
    }
    await expect(splash).toHaveCount(0)
    await expect(page.locator('html')).toHaveAttribute('data-theme', mode)
  })
}

for (const { mode, reduced } of [
  { mode: 'light', reduced: false },
  { mode: 'dark', reduced: false },
  { mode: 'dark', reduced: true },
]) {
  test(`登录首屏 ${mode}${reduced ? ' 减少动态效果时保留静态品牌' : ' 仅展示欢迎语和背景'}，挂载后交还交互`, async ({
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
    const releaseStyle = await holdModule(page, entryStyle)
    const releaseScene = await holdModule(page, sceneFile)
    const splash = page.locator('.app-loading')
    try {
      await page.goto('/#/login', { waitUntil: 'commit' })
      const status = splash.getByRole('status', { name: '加载中' })
      // 等待浏览器实际绘制，避免仅检查 DOM 存在时漏掉入口样式阻塞的白屏。
      await page.waitForFunction(
        () => performance.getEntriesByName('first-contentful-paint').length > 0,
        null,
        { timeout: 3000 }
      )
      expect(requests.some(path => entryStyle.test(path))).toBe(true)
      await expect(status).toHaveCSS('opacity', '1')
      // 入口仍被拦截时就应开始下载，不能等 Vue 挂载后再串行请求。
      const modules = page.locator(
        'link[rel="modulepreload"][href*="/js/spline/"]'
      )
      await expect(modules).toHaveCount(reduced ? 0 : 2)
      await expect(page.locator('link[rel="icon"]')).toHaveAttribute(
        'href',
        `data:image/svg+xml;base64,${icon}`
      )
      await expect(splash.getByRole('button')).toHaveCount(0)
      await expect(status).toHaveCSS('animation-name', 'none')
      const welcome = status.locator('.app-loading__welcome')
      const brand = status.locator('.app-loading__brand')
      const mark = status.locator('.app-loading__mark')
      const background =
        mode === 'dark' ? 'rgb(13, 20, 32)' : 'rgb(243, 246, 252)'
      if (reduced) {
        await expect(brand).toHaveText(brandConfig.title)
        await expect(brand).toBeVisible()
        await expect(mark).toBeVisible()
        await expect(welcome).toBeHidden()
        await expect(splash).toHaveCSS('background-color', background)
      } else {
        await expect(welcome).toHaveText('欢迎来到我的数字世界')
        await expect(welcome).toBeVisible()
        const layers = await splash.evaluate(
          el => getComputedStyle(el, '::before').backgroundImage
        )
        expect(layers).toContain('data:image/webp;base64,')
        expect(layers).toContain('login-horizon-')
        await expect(modules.first()).toHaveAttribute('fetchpriority', 'low')
        await expect(brand).toBeHidden()
        await expect(mark).toBeHidden()
        await expect(status.locator('.app-loading__caption')).toBeHidden()
        await expect(welcome).toBeInViewport({ ratio: 1 })
        await expect(splash).toHaveCSS('background-image', /radial-gradient/)
      }
      expect(
        requests.some(
          path =>
            path.includes('login-logo') &&
            !(brandConfig.logo && path.endsWith('/' + brandConfig.logo))
        )
      ).toBe(false)
      expect(requests.some(path => path.includes('login-horizon'))).toBe(
        !reduced
      )
      await expect(page.locator('html')).toHaveCSS(
        'background-color',
        background
      )
      await expectBrandMark(splash, mark)
      expect(requests.some(path => path.includes('/boot-robot'))).toBe(false)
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
              {
                name: 'welcome-type',
                state: expect.stringMatching(/running|finished/),
              },
            ])
      )
      await page.screenshot({ path: info.outputPath(`startup-${mode}.png`) })
    } finally {
      releaseStyle()
      release()
    }

    const username = page.getByPlaceholder('请输入用户名')
    if (!reduced) {
      await page.keyboard.press('Escape')
      await expect(page.getByText('正在启动 3D 互动')).toHaveCount(0)
      expect(requests.some(path => path.includes('/js/C_Layout-'))).toBe(false)
      await expect(splash).toHaveAttribute('data-leaving', '')
      await expect(page.locator('.spline-poster')).toHaveCSS('opacity', '1')
      await expect(page.locator('canvas.is-ready')).toHaveCount(0)
      await expect(splash).toHaveCSS('pointer-events', 'none')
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
    releaseScene()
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

test('背景与模型阻塞时欢迎语播完即可登录，等比例预览跟随指针并保留输入', async ({
  page,
}) => {
  await page.setViewportSize({ width: 2211, height: 1088 })
  const releaseHorizon = await holdModule(page, /login-horizon-.*\.webp$/)
  const release = await holdModule(page, sceneFile)
  try {
    await page.goto('/#/login', { waitUntil: 'domcontentloaded' })
    const welcome = page.locator('.app-loading__welcome')
    await expect(welcome).toHaveCSS('animation-name', 'welcome-type')
    // 即使高清背景未到，内嵌的首帧仍随欢迎语显示。
    await welcome.evaluate(async el => {
      await el.getAnimations()[0].finished
    })
    await expect(page.getByText('正在启动 3D 互动')).toHaveCount(0)
    await expect(page.locator('link[rel="icon"]')).toHaveAttribute(
      'href',
      `data:image/svg+xml;base64,${icon}`
    )
    await expect(page.locator('#app-loading')).toHaveCount(0, { timeout: 1500 })
    await expect(page.locator('#app')).toHaveJSProperty('inert', false)
    await page.getByPlaceholder('请输入用户名').fill('slow-scene')
    const poster = page.locator('.spline-poster')
    await expect(poster).toHaveCSS('aspect-ratio', '1 / 1')
    expect(
      await poster.evaluate(el => (el as HTMLImageElement).naturalHeight)
    ).toBeGreaterThanOrEqual(1088)
    const preview = page.locator('.spline-gaze')
    await expect(preview).toBeVisible()
    await expect(preview).toHaveCSS('animation-name', /robot-look/)
    await page.mouse.move(0, 180)
    await expect(preview).toHaveCSS('object-position', '0% 50%')
    await page.mouse.move(2210, 180)
    await expect(preview).toHaveCSS('object-position', '100% 50%')
  } finally {
    releaseHorizon()
    release()
  }
  const canvas = page.locator('canvas.is-ready')
  await expect(canvas).toBeVisible({ timeout: 20_000 })
  const frame = await canvas.evaluate(el => {
    const surface = el as HTMLCanvasElement
    return [surface.width, surface.height]
  })
  expect(frame[0]).toBeGreaterThanOrEqual(1740)
  expect(frame[1]).toBeGreaterThanOrEqual(1088)
  await expect(page.locator('.spline-poster')).toHaveCSS('opacity', '0')
  await expect(page.getByPlaceholder('请输入用户名')).toHaveValue('slow-scene')
})

test('登录页刷新时即使场景已缓存，也要播完整段欢迎语', async ({ page }) => {
  // 此用例不拦截请求，保留真实浏览器缓存。
  await page.goto('/#/login')
  await expect(page.locator('canvas.is-ready')).toBeVisible({ timeout: 15_000 })
  await expect(page.locator('#app-loading')).toHaveCount(0)
  await page.reload({ waitUntil: 'commit' })
  const welcome = page.locator('.app-loading__welcome')
  await expect(welcome).toHaveText('欢迎来到我的数字世界')
  await expect(welcome).toHaveCSS('animation-name', 'welcome-type')
  const played = await welcome.evaluate(async el => {
    const animations = el.getAnimations({ subtree: true })
    await Promise.all(animations.map(animation => animation.finished))
    return {
      duration: animations[0].currentTime,
      visible: el.isConnected && getComputedStyle(el).opacity === '1',
      words: [...el.querySelectorAll(':scope > span > span')].map(
        word => getComputedStyle(word).opacity
      ),
    }
  })
  expect(played.duration).toBeGreaterThan(2000)
  expect(played.visible).toBe(true)
  expect(played.words).toEqual(Array.from('欢迎来到我的数字世界', () => '1'))
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute(
    'href',
    `data:image/svg+xml;base64,${icon}`
  )
  await expect(page.locator('#app-loading')).toHaveCount(0, { timeout: 10_000 })
  await expect(page.locator('canvas.is-ready')).toHaveCSS('opacity', '1', {
    timeout: 15_000,
  })
})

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
      const workspace = page.locator(
        '.n-layout-content:is(.app-content, .main-content)'
      )
      expect(await overlay.boundingBox()).toEqual(await workspace.boundingBox())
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

test('直达子页优先预取同目录，卡住的预测请求不会占住后续队列', async ({
  page,
}) => {
  await installMockAdminSession(page)
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'connection', {
      value: { effectiveType: '4g' },
    })
    Object.defineProperty(navigator, 'deviceMemory', { value: 8 })
  })
  const release = await holdModule(page, /\/js\/0[79]-form[^/]+\.js$/)
  const entries: string[] = []
  page.on('request', request => {
    if (request.resourceType() !== 'fetch') return
    const match = request
      .url()
      .match(/\/js\/(07-form|09-form-search|analysis)-/)
    if (match) entries.push(match[1])
  })
  try {
    await page.goto('/#/demo/form-manage/form-modal')
    await expect(page.locator('.form-modal-demo')).toBeVisible()
    await expect.poll(() => entries, { timeout: 12_000 }).toHaveLength(2)
    expect(entries.sort()).toEqual(['07-form', '09-form-search'])
    await expect(page.locator('.c-page-loading')).toHaveCount(0)
  } finally {
    release()
  }
})

test('搜索表单慢加载可从多模态表单取消，资源迟到不跳页，再点菜单可进入', async ({
  page,
}) => {
  await installMockAdminSession(page)
  const search = /\/js\/09-form-search-[^/]+\.js$/
  const release = await holdModule(page, search)
  const item = page
    .locator('#guide-menu')
    .getByText('搜索表单', { exact: true })
  const overlay = page.locator('.c-page-loading')
  const cancel = page.getByRole('button', { name: '取消跳转' })
  const loaded = page.waitForResponse(
    response =>
      search.test(response.url()) &&
      response.request().resourceType() === 'script'
  )
  try {
    await page.goto('/#/demo/form-manage/form-modal')
    await expect(page.locator('.form-modal-demo .demo-card')).toHaveCount(5)
    await expect(page.locator('#app-loading')).toHaveCount(0)
    await item.click()
    await expect(overlay).toContainText('搜索表单')
    await expect(page).toHaveTitle(/多模态表单/)
    await expect(cancel).toBeVisible({ timeout: 12_000 })
    await expect(overlay).toHaveCount(0)
    await cancel.click()
    await expect(cancel).toHaveCount(0)
  } finally {
    release()
  }
  await (await loaded).finished()
  await expect(page).toHaveURL(/#\/demo\/form-manage\/form-modal$/)
  await expect(page.locator('.form-modal-demo')).toBeVisible()
  await item.click()
  await expect(page.locator('.form-search-demo')).toBeVisible()
  await expect(page).toHaveTitle(/搜索表单/)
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
  const started = page.waitForRequest(editor)
  await page.goto('/#/production-sales/production-plan', {
    waitUntil: 'domcontentloaded',
  })
  const menu = page.locator('#guide-menu')
  const canvas = menu.getByText('图编辑引擎', { exact: true })
  if (!(await canvas.isVisible()))
    await menu.getByText('编辑器组件', { exact: true }).click()
  await canvas.hover()
  await started
  await page.getByRole('button', { name: '新增计划', exact: true }).click()
  const customer = page
    .locator('.c-form-modal .n-form-item')
    .filter({ hasText: '客户' })
    .locator('input')
    .first()
  await customer.fill('华东新材')
  release()
  await failed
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
