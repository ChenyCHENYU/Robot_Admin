/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-11-14
 * @FilePath: \Robot_Admin\e2e\sidebar-navigation.pw.ts
 * @Description: 真实侧栏几何、选中语义、主题、收起宽度与布局隔离回归
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import { expect, test, type Locator, type Page } from '@playwright/test'
import { installMockAdminSession } from './auth-fixture'

/** 等待有限的展开/颜色过渡完成，截图不记录中间帧。 */
async function settleNavigation(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const finite = document
      .getAnimations()
      .filter(
        animation =>
          animation.effect?.getComputedTiming().iterations !== Infinity
      )
    await Promise.all(
      finite.map(animation => animation.finished.catch(() => undefined))
    )
  })
}

/** 只找本区域的真实行内容，不把相同标题的面包屑或标签页混入断言。 */
function menuItem(menu: Locator, title: string): Locator {
  return menu
    .locator('.n-menu-item-content')
    .filter({ hasText: new RegExp(`^${title}$`) })
}

/** 通过设置抽屉的公开导入功能改变布局，避免直接操作 Vue 私有实例。 */
async function importLayoutSettings(
  page: Page,
  settings: Record<string, unknown>
): Promise<void> {
  await page.getByRole('button', { name: '布局配置', exact: true }).click()
  await page
    .locator('.n-drawer .n-tabs-tab')
    .filter({ hasText: '功能' })
    .click()
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: '导入配置', exact: true }).click()
  await (
    await chooser
  ).setFiles({
    name: 'sidebar-regression.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ schemaVersion: 1, settings })),
  })
  await expect(
    page.getByText('配置已导入', { exact: true }).last()
  ).toBeVisible()
  await page.locator('.n-drawer-header__close').click()
  await expect(page.locator('.n-drawer')).toBeHidden()
}

test('首次空闲预热仪表盘和图表，菜单停留复用下载，点击前不挂载页面', async ({
  page,
}) => {
  await installMockAdminSession(page)
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'connection', {
      value: { effectiveType: '4g' },
    })
    Object.defineProperty(navigator, 'deviceMemory', { value: 8 })
  })
  const requests: string[] = []
  page.on('request', request => {
    if (request.resourceType() === 'fetch')
      requests.push(new URL(request.url()).pathname)
  })
  await page.goto('/#/home')
  await expect(page.locator('.project-homepage')).toBeVisible()
  await expect(
    page.locator('link[rel="preload"][href*="/login-"]')
  ).toHaveCount(0)
  await expect
    .poll(() => requests)
    .toEqual(
      expect.arrayContaining([
        expect.stringMatching(/\/js\/analysis-.*\.js$/),
        expect.stringMatching(/\/js\/statistics-.*\.js$/),
        expect.stringMatching(/\/assets\/analysis-.*\.css$/),
        expect.stringMatching(/\/js\/echarts-vendor-.*\.js$/),
      ])
    )
  const menu = page.locator('#guide-menu')
  const analysis = menuItem(menu, '分析页')
  if (!(await analysis.isVisible())) await menuItem(menu, '仪表盘').click()
  await analysis.hover()
  await expect(page).toHaveURL(/#\/home$/)
  await expect(page.locator('.project-analysis')).toHaveCount(0)
  await page.locator('.home-entry').filter({ hasText: '角色管理' }).focus()
  await expect
    .poll(() => requests.some(path => path.includes('/js/role-manage-')))
    .toBe(true)
  expect(
    requests.filter(path => path.includes('/js/echarts-vendor-'))
  ).toHaveLength(1)
  await analysis.click()
  await expect(
    page.locator('.project-analysis .obs-table-wrap tbody tr').first()
  ).toBeVisible()
})

test('菜单只在明确停留后预取 Word 解析器，点击前不读取文档', async ({
  page,
}) => {
  await installMockAdminSession(page)
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'connection', {
      value: { effectiveType: '4g' },
    })
    Object.defineProperty(navigator, 'deviceMemory', { value: 8 })
  })
  const requests: string[] = []
  page.on('request', request => {
    if (request.resourceType() === 'fetch')
      requests.push(new URL(request.url()).pathname)
  })
  await page.goto('/#/home')
  await expect(page.locator('#app-loading')).toHaveCount(0)
  const menu = page.locator('#guide-menu')
  const preview = menuItem(menu, '文件预览')
  if (!(await preview.isVisible()))
    await menu.getByText('插件组件', { exact: true }).click()
  const readers = () =>
    requests.filter(path => /\/js\/lib-[^/]+\.js$/.test(path))
  expect(readers()).toHaveLength(0)
  await preview.hover()
  await expect.poll(readers).toHaveLength(1)
  expect(requests).not.toContain('/demo-files/project-brief.docx')
  await expect(page.locator('.document-workspace')).toHaveCount(0)
  await preview.click()
  await expect(page.locator('.document-preview')).toContainText(
    '把需求、设计与交付'
  )
  expect(readers()).toHaveLength(1)
})

test('减少动效时只取静态品牌，头像不可用时仍可从键盘打开账户', async ({
  page,
}) => {
  await installMockAdminSession(page)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.route('**/robot-avatar.png', route => route.abort())
  const videoRequests: string[] = []
  page.on('request', request => {
    if (request.url().includes('menu-robot') && request.url().endsWith('.webm'))
      videoRequests.push(request.url())
  })
  await page.goto('/#/home')
  const poster = /menu-robot[^/]*\.webp$/
  const logo = page.locator('img.menu-top__logo')
  await expect(logo).toBeVisible()
  await expect(logo).toHaveAttribute('src', poster)
  await expect
    .poll(() => logo.evaluate(img => (img as HTMLImageElement).naturalWidth))
    .toBeGreaterThan(0)
  expect(videoRequests).toEqual([])
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const video = page.locator('video.menu-top__logo')
  await expect(video).toHaveAttribute('src', /menu-robot[^/]*\.webm$/)
  await expect(video).toHaveAttribute('poster', poster)
  await expect
    .poll(() => video.evaluate(el => (el as HTMLVideoElement).currentTime))
    .toBeGreaterThan(0)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(logo).toHaveAttribute('src', poster)
  await expect(video).toHaveCount(0)
  await expect(page.locator('.home-intro__heading img')).toHaveAttribute(
    'src',
    poster
  )
  const account = page.getByRole('button', { name: /CHENY.*账户菜单/ })
  await expect(account.locator('.user-avatar')).toHaveText('C')
  await account.press('Enter')
  await expect(account).toHaveAttribute('aria-expanded', 'true')
  await expect(page.locator('.user-panel__header .user-avatar')).toHaveText('C')
  await account.press('Space')
  await expect(account).toHaveAttribute('aria-expanded', 'false')
})

test('旧收藏保留查询参数，业务实战可从菜单和全局搜索进入', async ({ page }) => {
  await installMockAdminSession(page)
  await page.goto('/#/production-sales/replica-demo/dispatch?source=bookmark')
  await expect(page.locator('.dispatch-page')).toBeVisible()
  await expect(page).toHaveURL(/manufacturing\/dispatch\?source=bookmark$/)
  const menu = page.locator('#guide-menu')
  await expect(menuItem(menu, '仪表盘')).toBeVisible()
  await expect(menuItem(menu, '业务实战')).toBeVisible()
  await expect(menuItem(menu, '制造执行')).toBeVisible()
  await expect(menuItem(menu, '作业计划调度')).toBeVisible()
  await page.keyboard.press('Control+k')
  const search = page.locator('.robot-search-input')
  await search.fill('物流调度')
  await expect(
    page.getByRole('option', { name: /物流调度/ }).first()
  ).toBeVisible()
  await search.fill('查看待我审批')
  await expect(page.getByRole('option', { name: /查看待我审批/ })).toBeVisible()
})

for (const variant of [
  { menu: 'signature', mode: 'light', primary: '#2080f0' },
  { menu: 'standard', mode: 'light', primary: '#a16207' },
  { menu: 'standard', mode: 'dark', primary: '#2080f0' },
] as const) {
  test(`${variant.menu}/${variant.mode} 菜单保持统一几何与唯一当前页强调`, async ({
    page,
  }, info) => {
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    await installMockAdminSession(page)
    await page.setViewportSize({ width: 1440, height: 1200 })
    await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' })
    await page.addInitScript(value => {
      localStorage.setItem('theme-mode', value.mode)
      localStorage.setItem('robot-admin-menu-theme', value.menu)
      localStorage.setItem('robot-admin-design-style', 'corporate-minimal')
      localStorage.setItem(
        'robot-admin-appearance-settings',
        JSON.stringify({ schemaVersion: 1, primaryColor: value.primary })
      )
    }, variant)
    await page.goto('/#/dashboard/analysis')
    await expect(page.locator('.app-loading')).toBeHidden()
    const navigation = page.getByRole('navigation', {
      name: '主导航',
      exact: true,
    })
    const selected = menuItem(navigation, '分析页')
    await expect(selected).toHaveClass(/--selected/)
    await expect(page.locator('.avatar-wrapper img')).toBeVisible()
    const sidebar = await navigation.evaluate(element => {
      const logo = document.querySelector('.menu-top')!
      const surface = element.parentElement!
      const navigationStyle = getComputedStyle(element)
      const logoStyle = getComputedStyle(logo)
      return {
        sharedSurface: logo.parentElement === surface,
        surface: getComputedStyle(surface).backgroundImage,
        logoBackground: logoStyle.backgroundColor,
        logoImage: logoStyle.backgroundImage,
        menuBackground: navigationStyle.backgroundColor,
        menuImage: navigationStyle.backgroundImage,
        scrollbars: [element, element.closest('.ra-sidebar-navigation')!].map(
          target => ({
            overflow: getComputedStyle(target).overflowY,
            hidden:
              getComputedStyle(target).scrollbarWidth === 'none' ||
              getComputedStyle(target, '::-webkit-scrollbar').display ===
                'none',
          })
        ),
      }
    })
    expect(sidebar.sharedSurface).toBe(true)
    expect(sidebar.logoBackground).toBe('rgba(0, 0, 0, 0)')
    await expect(page.locator('.menu-top__logo')).toHaveCSS(
      'background-color',
      'rgba(0, 0, 0, 0)'
    )
    expect(sidebar.menuBackground).toBe('rgba(0, 0, 0, 0)')
    expect(sidebar.logoImage).toBe('none')
    expect(sidebar.menuImage).toBe('none')
    expect(sidebar.surface).toBe('none')
    for (const scrollbar of sidebar.scrollbars) {
      expect(scrollbar.overflow).toBe('auto')
      expect(scrollbar.hidden).toBe(true)
    }
    const demos = menuItem(navigation, '示范组件')
    await demos.click()
    await expect(demos).not.toHaveClass(/--collapsed/)
    // 父级展开完成后再点击子级，避免 WebKit 在展开过渡中使用尚未稳定的点击坐标。
    await settleNavigation(page)
    const tables = menuItem(navigation, '表格模块')
    await tables.click()
    await expect(tables).not.toHaveClass(/--collapsed/)
    await expect(menuItem(navigation, '超级表格')).toBeVisible()
    await page.mouse.move(1000, 10)
    await settleNavigation(page)

    const titles = ['仪表盘', '统计页', '超级表格']
    const geometry = await Promise.all(
      titles.map(async title =>
        menuItem(navigation, title).evaluate(element => {
          const rect = element.getBoundingClientRect()
          const style = getComputedStyle(element)
          const surface = getComputedStyle(element, '::before')
          return {
            height: rect.height,
            outerHeight: element.parentElement!.getBoundingClientRect().height,
            left: rect.left,
            right: rect.right,
            padding: Number.parseFloat(style.paddingLeft),
            shadow: style.boxShadow,
            filter: style.backdropFilter,
            surface: surface.backgroundImage,
            surfaceLeft: Number.parseFloat(surface.left),
            surfaceRight: Number.parseFloat(surface.right),
          }
        })
      )
    )
    for (const row of geometry) {
      expect(row.height).toBe(36)
      expect(row.outerHeight).toBe(36)
      expect(row.left).toBeCloseTo(geometry[0]!.left, 1)
      expect(row.right).toBeCloseTo(geometry[0]!.right, 1)
      expect(row.shadow).toBe('none')
      expect(row.filter).toBe('none')
      expect(row.surfaceLeft).toBe(variant.menu === 'signature' ? 14 : 8)
      expect(row.surfaceRight).toBe(variant.menu === 'signature' ? 14 : 8)
      expect(row.surface).toBe('none')
    }
    expect(geometry.map(row => row.padding)).toEqual([20, 36, 52])
    const groups = navigation.locator(
      '[data-ra-sidebar-menu] .n-submenu-children'
    )
    await expect(groups.first()).toBeVisible()
    await Promise.all(
      (await groups.all()).map(group =>
        expect(group).toHaveCSS('background-image', 'none')
      )
    )
    await expect(selected.locator('svg').first()).toBeVisible()
    expect((await selected.locator('svg').first().boundingBox())!.width).toBe(
      18
    )
    const states = await selected.evaluate(element => {
      const parent = element
        .closest('.n-submenu')!
        .querySelector('.n-menu-item-content')!
      return {
        active: getComputedStyle(element, '::before').backgroundColor,
        parent: getComputedStyle(parent, '::before').backgroundColor,
        marker: getComputedStyle(element, '::after').width,
        markerColor: getComputedStyle(element, '::after').backgroundColor,
        surface: getComputedStyle(element, '::before').backgroundImage,
        shadow: getComputedStyle(element, '::before').boxShadow,
        parentShadow: getComputedStyle(parent, '::before').boxShadow,
        parentSurface: getComputedStyle(parent, '::before').backgroundImage,
        duration: getComputedStyle(element, '::before').transitionDuration,
      }
    })
    expect(states.active).not.toBe('rgba(0, 0, 0, 0)')
    expect(states.parent).toBe('rgba(0, 0, 0, 0)')
    expect(states.marker).toBe('2px')
    expect(states.markerColor).not.toBe('rgba(0, 0, 0, 0)')
    expect(states.duration).toBe('0s')
    expect(states.surface).toBe('none')
    expect(states.shadow).toBe('none')
    expect(states.parentShadow).toBe('none')
    expect(states.parentSurface).toBe('none')
    await expect(page.locator('html')).toHaveCSS(
      '--app-primary',
      variant.primary
    )
    const ordinary = menuItem(navigation, '统计页')
    await ordinary.hover()
    await expect(ordinary).toHaveCSS('transform', 'none')
    const hoverColor = await ordinary.evaluate(
      element => getComputedStyle(element, '::before').backgroundColor
    )
    expect(hoverColor).not.toBe('rgba(0, 0, 0, 0)')
    expect(hoverColor).not.toBe(states.active)
    await selected.hover()
    await expect(selected).toHaveCSS('transform', 'none')
    expect(
      await selected.evaluate(
        element => getComputedStyle(element, '::before').backgroundImage
      )
    ).toBe(states.surface)
    await page.mouse.move(1000, 10)
    await settleNavigation(page)
    const logoTop = (await page.locator('.menu-top').boundingBox())!.y
    await navigation.evaluate(element => {
      element.scrollTop = 0
    })
    await navigation.hover()
    await page.mouse.wheel(0, 600)
    await expect
      .poll(() => navigation.evaluate(element => element.scrollTop))
      .toBeGreaterThan(0)
    await menuItem(navigation, '关于').scrollIntoViewIfNeeded()
    expect((await page.locator('.menu-top').boundingBox())!.y).toBe(logoTop)
    await navigation.evaluate(element => {
      element.scrollTop = 0
      let parent = element.parentElement
      while (parent) {
        parent.scrollTop = 0
        parent = parent.parentElement
      }
    })
    await page.mouse.move(1000, 10)
    await settleNavigation(page)
    await page.locator('.layout-sider').screenshot({
      path: info.outputPath(`sidebar-${variant.menu}-${variant.mode}.png`),
    })
    if (variant.menu === 'signature')
      await page.screenshot({ path: info.outputPath('desktop-sidebar.png') })
    expect(errors).toEqual([])
  })
}

test('自定义收起宽度保持图标和品牌同心，展开后可正常导航', async ({
  page,
}, info) => {
  await installMockAdminSession(page)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/#/dashboard/analysis')
  await expect(page.locator('.app-loading')).toBeHidden()
  await importLayoutSettings(page, {
    sidebarCollapsedWidth: 96,
    sidebarWidth: 220,
  })
  await page.getByRole('button', { name: '收起菜单', exact: true }).click()
  const sider = page.locator('.layout-sider')
  const menu = page.locator('[data-ra-sidebar-menu]').first()
  await expect(menu).toHaveClass(/n-menu--collapsed/)
  await expect(
    page.locator('[data-ra-sidebar-menu] .n-submenu-children')
  ).toHaveCount(0)
  await settleNavigation(page)
  const centers = await sider.evaluate(element => {
    const rect = element.getBoundingClientRect()
    const logo = element
      .querySelector('.menu-top__logo')!
      .getBoundingClientRect()
    const icon = element
      .querySelector('[data-ra-sidebar-menu] .n-menu-item-content__icon')!
      .getBoundingClientRect()
    return {
      width: rect.width,
      center: rect.left + rect.width / 2,
      logo: logo.left + logo.width / 2,
      icon: icon.left + icon.width / 2,
    }
  })
  expect(centers.width).toBe(96)
  expect(Math.abs(centers.logo - centers.center)).toBeLessThanOrEqual(1)
  expect(Math.abs(centers.icon - centers.center)).toBeLessThanOrEqual(1)
  await expect(sider.locator('.menu-top__copy')).toHaveCount(0)
  await sider.screenshot({ path: info.outputPath('sidebar-collapsed-96.png') })
  await menuItem(page.locator('#guide-menu'), '仪表盘').hover()
  const flyout = page.locator('.n-dropdown-menu').filter({ hasText: '统计页' })
  await expect(flyout).toBeVisible()
  const popupBox = (await flyout.boundingBox())!
  const siderBox = (await sider.boundingBox())!
  expect(popupBox.x).toBeGreaterThanOrEqual(siderBox.x + siderBox.width)
  await flyout.getByText('统计页', { exact: true }).click()
  await expect(page).toHaveURL(/#\/dashboard\/statistics$/)
  await expect(menu).toHaveClass(/n-menu--collapsed/)
  await page.getByRole('button', { name: '展开菜单', exact: true }).click()
  await expect(sider.locator('.menu-top__title')).toHaveText('Robot Admin')
  await menuItem(page.locator('#guide-menu'), '统计页').click()
  await expect(page).toHaveURL(/#\/dashboard\/statistics$/)
  await expect(menuItem(page.locator('#guide-menu'), '统计页')).toHaveClass(
    /--selected/
  )
})

test('横向更多菜单缩放后仍可逐级选择四级页面和报表', async ({ page }) => {
  await installMockAdminSession(page)
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/#/production-sales/shipping')
  await expect(page.locator('.app-loading')).toBeHidden()
  await importLayoutSettings(page, { layoutMode: 'top' })
  const more = page.getByRole('button', { name: '更多菜单' })
  const menu = page.locator('.n-dropdown-menu:visible')
  await more.hover()
  await menu.getByText('业务实战', { exact: true }).hover()
  await menu.getByText('制造执行', { exact: true }).hover()
  await menu.getByText('基础数据', { exact: true }).hover()
  await menu.getByText('物料档案', { exact: true }).click()
  await expect(page).toHaveURL(/manufacturing\/base-data\/base-master$/)
  await expect(menu).toHaveCount(0)
  await page.setViewportSize({ width: 1200, height: 800 })
  await page.mouse.move(0, 0)
  await more.press('ArrowDown')
  await expect(more).toHaveAttribute('aria-expanded', 'true')
  const pending = page
    .locator('.n-dropdown-option-body--pending:visible')
    .last()
  const moveTo = async (label: string) => {
    await expect(menu.getByText(label, { exact: true })).toBeVisible()
    const count = await page.locator('.n-dropdown-option-body:visible').count()
    // 键盘按实际菜单顺序前进，目录增减不影响目标定位。
    for (let i = 0; i < count; i++) {
      // eslint-disable-next-line no-await-in-loop -- 每个按键都根据当前焦点决定是否继续。
      if ((await pending.textContent())?.trim() === label) return
      // eslint-disable-next-line no-await-in-loop -- 模拟逐次方向键操作。
      await page.keyboard.press('ArrowDown')
    }
    await expect(pending).toHaveText(label)
  }
  await moveTo('示范组件')
  await page.keyboard.press('ArrowRight')
  await moveTo('表格模块')
  await page.keyboard.press('ArrowRight')
  await moveTo('MachReport')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/mach-report$/)
  await expect(more).toHaveAttribute('aria-expanded', 'false')
})

for (const mode of ['light', 'dark'] as const) {
  test(`${mode} 横向布局与右侧面板保留标准菜单行为`, async ({ page }) => {
    await installMockAdminSession(page)
    await page.addInitScript(value => {
      localStorage.setItem('theme-mode', value)
      localStorage.setItem('robot-admin-menu-theme', 'standard')
      localStorage.setItem('robot-admin-design-style', 'corporate-minimal')
    }, mode)
    await page.goto('/#/production-sales/shipping')
    await expect(page.locator('.app-loading')).toBeHidden()
    await importLayoutSettings(page, { layoutMode: 'top' })
    await expect(
      page.locator('.responsive-menu .n-menu--horizontal')
    ).toBeVisible()
    // 默认桌面宽度下，第三个一级目录收在“更多”弹层内。
    await page.locator('.responsive-menu__more-btn').hover()
    const business = page
      .locator('.n-dropdown-menu:visible')
      .getByText('业务实战', { exact: true })
    await business.hover()
    await expect(
      page
        .locator('.n-dropdown-menu:visible')
        .getByText('物流调度', { exact: true })
    ).toBeVisible()
    await expect(page.locator('[data-ra-sidebar-menu]')).toHaveCount(0)
    const topItem = page
      .locator('.responsive-menu .n-menu-item-content')
      .first()
    await topItem.hover()
    await expect(topItem).toHaveCSS('backdrop-filter', 'none')
    await expect(
      page.locator('.responsive-menu .n-menu-item').first()
    ).toHaveCSS('transform', 'none')
    await importLayoutSettings(page, {
      layoutMode: 'side',
      menuExpandMode: 'panel',
    })
    await expect(page.locator('#guide-menu .mg')).toBeVisible()
    await expect(page.locator('#guide-menu .mg')).toContainText('业务实战')
    await expect(page.locator('[data-ra-sidebar-menu]')).toHaveCount(0)
    await page
      .locator('#guide-menu')
      .getByRole('button', { name: '仪表盘', exact: true })
      .click()
    await expect(
      page.getByRole('region', { name: '仪表盘 子菜单', exact: true })
    ).toBeVisible()
    await page.getByRole('button', { name: '关闭子菜单', exact: true }).click()
    await expect(page.locator('.mg-panel')).toHaveCount(0)
  })
}
