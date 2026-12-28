/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-10-06
 * @FilePath: \Robot_Admin\e2e\render-integrity.pw.ts
 * @Description: 验证实际绘制的文字像素，捕获 DOM 可见但 Chrome 合成层丢失的异常
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import { expect, test, type Locator, type Page } from '@playwright/test'
import { PNG } from 'pngjs'
import { installMockAdminSession } from './auth-fixture'
import routeData from '../src/assets/data/dynamicRouter.json' with { type: 'json' }

/** 在文字外侧取底色；半透明字与渐变菜单不能按纯白背景判断。 */
function readTextBackground(
  image: PNG,
  bounds: { x: number; y: number; right: number; bottom: number }
): number[] | null {
  const { x, y, right, bottom } = bounds
  const frequencies = new Map<string, number>()
  for (
    let row = Math.max(0, y - 2);
    row < Math.min(image.height, bottom + 2);
    row++
  ) {
    for (
      let col = Math.max(0, x - 2);
      col < Math.min(image.width, right + 2);
      col++
    ) {
      if (row >= y && row < bottom && col >= x && col < right) continue
      const offset = (row * image.width + col) * 4
      const rgb = [...image.data.subarray(offset, offset + 3)].join(',')
      frequencies.set(rgb, (frequencies.get(rgb) ?? 0) + 1)
    }
  }
  if (!frequencies.size) return null
  return [...frequencies]
    .sort((a, b) => b[1] - a[1])[0][0]
    .split(',')
    .map(Number)
}

/** 从视口截图读取文字区域，而不是将 DOM 可见误当作实际绘制成功。 */
async function paintedTextPixels(page: Page, text: Locator): Promise<number> {
  const target = await text.evaluate(element => {
    const range = document.createRange()
    range.selectNodeContents(element)
    const r = range.getBoundingClientRect()
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 1
    const context = canvas.getContext('2d', { willReadFrequently: true })!
    let opacity = 1
    for (
      let parent: Element | null = element;
      parent;
      parent = parent.parentElement
    ) {
      opacity *= Number(getComputedStyle(parent).opacity)
    }
    // 单独读取文字 RGBA，实际背景在截图中取样，支持菜单渐变和半透明文字。
    context.fillStyle = getComputedStyle(element).color
    context.fillRect(0, 0, 1, 1)
    return {
      x: r.x,
      y: r.y,
      width: r.width,
      height: r.height,
      color: [...context.getImageData(0, 0, 1, 1).data],
      opacity,
    }
  })
  // 在测试进程读取 PNG，不向被测页面注入大画布或干预其合成层。
  const image = PNG.sync.read(await page.screenshot())
  const scale = image.width / page.viewportSize()!.width
  const x = Math.max(0, Math.floor(target.x * scale))
  const y = Math.max(0, Math.floor(target.y * scale))
  const right = Math.min(image.width, x + Math.ceil(target.width * scale))
  const bottom = Math.min(image.height, y + Math.ceil(target.height * scale))
  const background = readTextBackground(image, { x, y, right, bottom })
  if (!background) return 0
  const alpha = (target.color[3] / 255) * target.opacity
  const color = background.map(
    (value, index) => value + (target.color[index] - value) * alpha
  )
  const contrast = color.reduce(
    (sum, value, index) => sum + Math.abs(value - background[index]),
    0
  )
  const tolerance = Math.min(100, contrast * 0.4)
  let count = 0
  for (let row = y; row < bottom; row++) {
    for (let col = x; col < right; col++) {
      const offset = (row * image.width + col) * 4
      const distance = color.reduce(
        (sum, value, index) =>
          sum + Math.abs(value - image.data[offset + index]),
        0
      )
      if (distance < tolerance) count++
    }
  }
  return count
}

test('步骤条冷加载时正文、导航文字实际绘制完整', async ({ page }) => {
  await installMockAdminSession(page)
  await page.goto('/#/demo/steps')
  const title = page.locator('.c-steps .step-title').first()
  await expect(title).toBeVisible()
  // 等待首屏移除加载层及正常路由动画，保留浏览器真实合成行为。
  await page.waitForTimeout(1500)
  expect(
    await paintedTextPixels(page, title),
    '步骤文字必须有实际像素'
  ).toBeGreaterThan(8)
  const menu = page
    .locator('.menu-scroll-container .n-menu-item-content-header')
    .first()
  expect(
    await paintedTextPixels(page, menu),
    '导航文字必须有实际像素'
  ).toBeGreaterThan(8)
})

interface MenuRoute {
  path: string
  component?: string
  meta?: { link?: string; external?: boolean }
  children?: MenuRoute[]
}

/** 直接从菜单数据获得页面，避免检查清单漏掉新的懒路由。 */
function collectPaths(items: MenuRoute[], parent = ''): string[] {
  return items.flatMap(item => {
    const path = item.path.startsWith('/')
      ? item.path
      : `${parent}/${item.path}`.replace(/\/{2,}/g, '/')
    if (item.children?.length) return collectPaths(item.children, path)
    // 外链会打开新标签并回到原页，单独由 embedded-docs 验证弹出行为。
    if (item.meta?.link && item.meta.external !== false) return []
    return /^https?:/.test(path) || !item.component ? [] : [path]
  })
}

test('全部菜单页连续进入后，公共导航与步骤内容保持完整', async ({
  page,
}, testInfo) => {
  test.setTimeout(480_000)
  await installMockAdminSession(page)
  await page.goto('/#/demo/steps')
  await expect(page.locator('.steps-demo')).toBeVisible()
  const paths = collectPaths(routeData.data)
  // 同一浏览器必须连续导航，才能暴露懒路由驻留样式和动画的相互影响。
  /* eslint-disable no-await-in-loop */
  for (const path of paths) {
    await page.evaluate(path => {
      location.hash = path
    }, path)
    await expect(page).toHaveURL(
      new RegExp(`#${path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`)
    )
    await page.waitForTimeout(900)
    await expect(
      page.locator('[class*="-enter-active"], [class*="-leave-active"]')
    ).toHaveCount(0)
    await page.screenshot({
      path: testInfo.outputPath(`${path.replace(/\//g, '_')}.png`),
    })
    const menu = page
      .locator('.menu-scroll-container .n-menu-item-content-header')
      .first()
    if (await menu.count()) {
      expect(
        await paintedTextPixels(page, menu),
        `${path}: 公共导航必须实际绘制`
      ).toBeGreaterThan(8)
    }
    // 懒加载页面的样式仍驻留：返回同一内容，检查累计污染及 KeepAlive/动画交互。
    await page.evaluate(() => {
      location.hash = '/demo/steps'
    })
    const title = page.locator('.c-steps .step-title').first()
    await expect(title).toBeVisible()
    await page.waitForTimeout(700)
    expect(
      await paintedTextPixels(page, title),
      `${path}: 返回步骤页必须实际绘制`
    ).toBeGreaterThan(8)
    console.log(`绘制检查通过 ${path}`)
  }
  /* eslint-enable no-await-in-loop */
})

test('按需加载编辑器和地图不改变宿主同名类的样式', async ({ page }) => {
  await installMockAdminSession(page)
  await page.goto('/#/demo/steps')
  await expect(page.locator('.steps-demo')).toBeVisible()
  // 放在组件树之外，验证真实安装包的 CSS 不影响宿主同名类。
  await page.evaluate(() => {
    const container = document.createElement('div')
    container.id = 'vendor-style-probe'
    container.style.cssText = 'position:fixed;left:-10000px;width:180px'
    for (const name of [
      'no-scroll',
      'animation',
      'zoom-in',
      'zoom-out',
      'lvml',
    ]) {
      const target = document.createElement('span')
      target.className = name
      target.style.display = 'inline-block'
      target.textContent = 'probe'
      container.append(target)
    }
    document.body.append(container)
  })
  const readProbe = () =>
    page.locator('#vendor-style-probe > span').evaluateAll(elements =>
      elements.map(element => {
        const style = getComputedStyle(element)
        return {
          name: element.className,
          width: style.width,
          position: style.position,
          animation: style.animationName,
          duration: style.animationDuration,
          fill: style.animationFillMode,
        }
      })
    )
  const baseline = await readProbe()
  /* eslint-disable no-await-in-loop */
  for (const [path, selector] of [
    ['/editor/markdown-editor', '.md-editor'],
    ['/editor/text-editor', '.w-e-text-container'],
    ['/plugins/map', '.leaflet-container'],
  ]) {
    await page.evaluate(path => {
      location.hash = path
    }, path)
    await expect(page.locator(selector).first()).toBeVisible()
    await page.waitForTimeout(400)
    expect(
      await readProbe(),
      `${path}: 第三方 CSS 必须留在自己的组件范围`
    ).toEqual(baseline)
    if (path === '/editor/markdown-editor') {
      // 当前工作台没有上传处理器，真实图片入口直接插入 Markdown 语法。
      await page
        .locator('.md-editor')
        .first()
        .getByRole('button', { name: '图片', exact: true })
        .click()
      await expect(
        page.locator('.md-editor-input-wrapper').getByRole('textbox')
      ).toContainText('![]()')
      expect(await readProbe()).toEqual(baseline)
    }
  }
  /* eslint-enable no-await-in-loop */
  // Portal 和文字绘制使用实际提供弹窗入口的裁剪工作台，保留真实 body 挂载覆盖。
  await page.evaluate(() => {
    location.hash = '/demo/image-cropper'
  })
  await expect(page.locator('.crop-workspace')).toBeVisible()
  await page.getByRole('button', { name: '弹窗编辑', exact: true }).click()
  const modal = page.locator('.n-modal').filter({ hasText: '放大编辑图片' })
  await expect(modal).toBeVisible()
  expect(
    await modal.evaluate(
      element =>
        element.closest('.n-modal-container')?.parentElement === document.body
    )
  ).toBe(true)
  await expect
    .poll(() =>
      paintedTextPixels(
        page,
        modal.getByRole('heading', { name: '放大编辑图片', exact: true })
      )
    )
    .toBeGreaterThan(8)
  await modal.getByRole('button', { name: '取消', exact: true }).click()
  await expect(modal).toHaveCount(0)
  expect(await readProbe()).toEqual(baseline)
  await page.evaluate(() => {
    document.querySelector('#vendor-style-probe')?.remove()
    location.hash = '/demo/steps'
  })
  await expect(page.locator('.steps-demo')).toBeVisible()
  await page.waitForTimeout(400)
  expect(
    await paintedTextPixels(page, page.locator('.c-steps .step-title').first())
  ).toBeGreaterThan(8)
})

test('主题、菜单配色、窗口大小和滚动后正文持续绘制', async ({ page }) => {
  await installMockAdminSession(page)
  await page.goto('/#/demo/steps')
  await expect(page.locator('.steps-demo')).toBeVisible()
  const appearances = [
    ['glass-morphism', 'light', 'signature'],
    ['glass-morphism', 'dark', 'signature'],
    ['corporate-minimal', 'light', 'standard'],
    ['corporate-minimal', 'dark', 'standard'],
    ['dark-tech', 'dark', 'signature'],
  ]
  // 状态变化必须在同一个页面依次发生，覆盖旧合成层的更新与销毁。
  /* eslint-disable no-await-in-loop */
  for (const [style, mode, menuTheme] of appearances) {
    await page.evaluate(
      async ({ style, mode, menuTheme }) => {
        const app = (
          document.querySelector('#app') as HTMLElement & {
            __vue_app__: import('vue').App
          }
        ).__vue_app__
        const pinia = app.config.globalProperties.$pinia as {
          _s: Map<
            string,
            {
              setDesignStyle: (style: string) => Promise<void>
              setMode: (mode: string) => Promise<void>
              setMenuTheme: (menu: string) => void
            }
          >
        }
        const theme = pinia._s.get('theme-extended')!
        await theme.setDesignStyle(style)
        await theme.setMode(mode)
        theme.setMenuTheme(menuTheme)
      },
      { style, mode, menuTheme }
    )
    await page.waitForTimeout(800)
    await page.setViewportSize({ width: 1720, height: 640 })
    expect(
      await paintedTextPixels(
        page,
        page.locator('.c-steps .step-title').first()
      ),
      `${style}/${mode}: 小窗口文字实际绘制`
    ).toBeGreaterThan(8)
    await page.setViewportSize({ width: 3437, height: 1190 })
    await page.waitForTimeout(250)
    expect(
      await paintedTextPixels(
        page,
        page.locator('.c-steps .step-title').first()
      ),
      `${style}/${mode}: 宽屏文字实际绘制`
    ).toBeGreaterThan(8)
    const detail = page.locator('.step-detail h4')
    await detail.scrollIntoViewIfNeeded()
    expect(
      await paintedTextPixels(page, detail),
      `${style}/${mode}: 滚动后文字实际绘制`
    ).toBeGreaterThan(8)
    await page.locator('.steps-demo').evaluate(element => {
      element.closest('.n-layout-scroll-container')!.scrollTop = 0
    })
  }
  /* eslint-enable no-await-in-loop */
})

/** 卡片必须逐张检查，避免顶部正常、下方合成层被裁切时仍然通过。 */
async function expectWorkspacePainted(page: Page): Promise<void> {
  const bodies = page.locator('.steps-demo .demo-card')
  /* eslint-disable no-await-in-loop */
  for (const card of await bodies.all()) {
    const title = card.locator('.step-title').first()
    await title.scrollIntoViewIfNeeded()
    expect(
      await paintedTextPixels(page, title),
      `卡片正文「${await title.innerText()}」必须实际绘制`
    ).toBeGreaterThan(8)
  }
  const labels = page.locator(
    '.menu-scroll-container .n-menu-item-content-header, .mg__label'
  )
  const viewportHeight = page.viewportSize()!.height
  const visible: Locator[] = []
  for (const label of await labels.all()) {
    const box = await label.boundingBox()
    if (box && box.y >= 0 && box.y + box.height <= viewportHeight) {
      visible.push(label)
    }
  }
  // 覆盖侧栏下方，而不是只断言顶部的「首页」。
  for (const label of [visible[0], visible.at(-1)]) {
    if (!label) continue
    expect(
      await paintedTextPixels(page, label),
      `导航「${await label.innerText()}」必须实际绘制`
    ).toBeGreaterThan(8)
  }
  /* eslint-enable no-await-in-loop */
}

const layoutModes = [
  'side',
  'top',
  'mix',
  'mix-top',
  'reverse-horizontal-mix',
  'card-layout',
]

for (const layoutMode of layoutModes) {
  test(`${layoutMode} 布局在浮层、引导和菜单交互后保持完整绘制`, async ({
    page,
  }) => {
    await installMockAdminSession(page)
    await page.goto('/#/demo/steps')
    await expect(page.locator('.steps-demo')).toBeVisible()
    await page.evaluate(async layoutMode => {
      const app = (
        document.querySelector('#app') as HTMLElement & {
          __vue_app__: import('vue').App
        }
      ).__vue_app__
      const stores = (
        app.config.globalProperties.$pinia as {
          _s: Map<
            string,
            {
              layoutMode: string
              menuExpandMode: string
              setDesignStyle: (style: string) => Promise<void>
              setMode: (mode: string) => Promise<void>
              setMenuTheme: (theme: string) => void
            }
          >
        }
      )._s
      const theme = stores.get('theme-extended')!
      await theme.setDesignStyle('glass-morphism')
      await theme.setMode('light')
      theme.setMenuTheme('signature')
      stores.get('settings')!.layoutMode = layoutMode
    }, layoutMode)
    await expect(page.locator('html')).toHaveAttribute(
      'data-design-style',
      'glass-morphism'
    )
    await page.waitForTimeout(900)
    // 混合布局的二级导航覆盖内容，检查正文前先通过真实入口收起它。
    if (layoutMode === 'mix') {
      await page.locator('.first-menu-item.active').click()
      await expect(page.locator('.second-level-menu-popup')).toHaveCount(0)
    }
    await expectWorkspacePainted(page)

    await page.locator('.robot-search-trigger').click()
    await page.locator('.robot-search-input').fill('步骤')
    await page.keyboard.press('Escape')
    await expect(page.locator('.robot-dialog-overlay')).toHaveCount(0)
    await expectWorkspacePainted(page)

    await page.getByRole('button', { name: '功能引导', exact: true }).click()
    await expect(page.locator('.driver-popover')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.locator('.driver-overlay')).toHaveCount(0)
    await expectWorkspacePainted(page)

    if (layoutMode === 'side') {
      const parent = page
        .locator('.menu-scroll-container .n-submenu')
        .filter({ hasText: '示范组件' })
        .first()
      await parent.locator('.n-menu-item-content').first().click()
      await parent.locator('.n-menu-item-content').first().click()
      await page.waitForTimeout(400)
      await page.locator('.n-menu-item-content--selected').first().hover()
      await expectWorkspacePainted(page)

      await page.evaluate(() => {
        const app = (
          document.querySelector('#app') as HTMLElement & {
            __vue_app__: import('vue').App
          }
        ).__vue_app__
        const pinia = app.config.globalProperties.$pinia as {
          _s: Map<string, { menuExpandMode: string }>
        }
        pinia._s.get('settings')!.menuExpandMode = 'panel'
      })
      await page.locator('.mg__item').filter({ hasText: '示范组件' }).click()
      await expect(page.locator('.mg-panel')).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(page.locator('.mg-panel')).toHaveCount(0)
      await expectWorkspacePainted(page)
    }
  })
}
