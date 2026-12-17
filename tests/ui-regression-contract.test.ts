/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-09-08
 * @FilePath: \Robot_Admin\tests\ui-regression-contract.test.ts
 * @Description: UI capability and stylesheet regression contracts
 * Copyright (c) 2026 by CHENY, All Rights Reserved.
 */

import { describe, expect, test } from 'bun:test'
import { RobotNaiveUiResolver } from '@robot-admin/naive-ui-components/resolver'
import { iconSafelist } from '../src/utils/unocss/icon-safelist'
import { LOGIN_FEATURES, resolveLoginDefaults } from '../src/views/login/data'

const readText = (relativePath: string): Promise<string> =>
  Bun.file(new URL(relativePath, import.meta.url)).text()

describe('UI regression contracts', () => {
  test('enterprise login only exposes connected entries and keeps demo credential', async () => {
    expect(LOGIN_FEATURES).toEqual({
      passwordLogin: true,
      rememberMe: false,
      forgotPassword: false,
      captchaVerify: true,
      captchaLogin: false,
      qrcodeLogin: false,
      socialLogin: false,
      register: false,
    })

    const loginSource = await readText('../src/views/login/index.vue')
    expect(resolveLoginDefaults('mock')).toEqual({
      username: 'CHENY',
      password: '123456',
    })
    expect(resolveLoginDefaults('remote')).toEqual({
      username: '',
      password: '',
    })
    expect(loginSource).toContain(':features="LOGIN_FEATURES"')
    expect(loginSource).toContain(
      ':default-username="page.username || loginDefaults.username"'
    )
    expect(loginSource).toContain(':default-password="loginDefaults.password"')
    expect(loginSource).toContain('class="login-container"')
    expect(loginSource).toContain(':captcha-provider="LOGIN_CAPTCHA_PROVIDER"')
    expect(loginSource).toContain(':captcha-verifier="LOGIN_CAPTCHA_VERIFIER"')
    expect(loginSource).not.toContain('<c_contextPicker')
    expect(loginSource).not.toContain('SOCIAL_PROVIDERS')

    const loginStyles = await readText('../src/views/login/index.scss')
    expect(loginStyles).toContain('background-color: #11151d')
    expect(loginStyles).toContain('$panel-min-width: 354px')
    expect(loginStyles).toContain('$panel-max-width: 396px')

    const captchaConfig = await readText('../src/views/login/captcha.ts')
    expect(captchaConfig).toContain("provider === 'altcha'")
    expect(captchaConfig).toContain("credentials: 'same-origin'")
    expect(captchaConfig).toContain("cache: 'no-store'")
  })

  test('navbar components load their styles through the resolver', async () => {
    const resolver = RobotNaiveUiResolver({ importStyle: 'base' })
    const componentNames = [
      'C_GlobalSearch',
      'C_NotificationCenter',
      'C_Language',
      'C_Theme',
      'C_Guide',
    ]

    for (const componentName of componentNames) {
      const resolved = resolver.resolve(componentName)
      expect(resolved).toBeDefined()
      expect(resolved?.from).toBe(
        `@robot-admin/naive-ui-components/${componentName}`
      )
      expect(resolved?.sideEffects).toBe(
        `@robot-admin/naive-ui-components/${componentName}/style.css`
      )
    }

    const navbarSource = await readText(
      '../src/components/global/C_NavbarRight/index.vue'
    )
    for (const componentName of componentNames) {
      expect(navbarSource).not.toMatch(
        new RegExp(`import\\s+${componentName}\\s+from`)
      )
    }
  })

  test('manually imported components explicitly load their styles', async () => {
    const contracts = [
      ['../src/composables/useLayoutBridge.ts', 'C_Icon', 'style.css'],
      ['../src/views/demo/11-table-expand/index.vue', 'C_Table', 'base.css'],
    ] as const

    await Promise.all(
      contracts.map(async ([relativePath, componentName, stylesheet]) => {
        const source = await readText(relativePath)
        const entry = `@robot-admin/naive-ui-components/${componentName}`
        expect(source).toContain(`from '${entry}'`)
        expect(source).toContain(`import '${entry}/${stylesheet}'`)
      })
    )
  })

  test('runtime component icons are covered by the UnoCSS safelist', () => {
    expect([...iconSafelist].sort()).toEqual(
      [
        'i-mdi:align-horizontal-left',
        'i-mdi:align-horizontal-right',
        'i-mdi:arrow-left-right-bold',
        'i-mdi:check',
        'i-mdi:chevron-down',
        'i-mdi:chevron-up',
        'i-mdi:clock-time-four-outline',
        'i-mdi:close',
        'i-mdi:delete-outline',
        'i-mdi:drag-vertical',
        'i-mdi:file-document-outline',
        'i-mdi:inbox-outline',
        'i-mdi:magnify',
        'i-mdi:menu',
        'i-mdi:refresh',
        'i-mdi:search',
        'i-mdi:tally-mark-5',
      ].sort()
    )
  })

  test('highlighting stays enabled and navigation does not wait for auxiliary permissions', async () => {
    const mainSource = await readText('../src/main.ts')
    expect(mainSource).toContain(
      "import { setupHighlight } from '@/plugins/highlight'"
    )
    expect(mainSource).toContain('setupHighlight(app)')

    const dynamicRouterSource = await readText('../src/router/dynamicRouter.ts')
    expect(dynamicRouterSource).not.toContain(
      'await permissionStore.initializeAuxiliaryPermissions()'
    )
  })

  test('development startup uses one bounded native warmup path', async () => {
    const packageJson = await Bun.file(
      new URL('../package.json', import.meta.url)
    ).json()
    const viteConfig = await readText('../vite.config.ts')
    const serverConfig = await readText(
      '../src/config/vite/viteServerConfig.ts'
    )
    const componentsConfig = await readText(
      '../src/config/vite/viteComponentsConfig.ts'
    )
    const developmentEnv = await readText('../envs/.env.development')

    expect(packageJson.devDependencies['vite-plugin-preloader']).toBeUndefined()
    expect(packageJson.scripts.dev).not.toContain('VITE_CONSOLE_BANNER=')
    expect(viteConfig).toContain("env.VITE_CONSOLE_BANNER === 'false'")
    expect(viteConfig).not.toContain('vite-plugin-preloader')
    expect(serverConfig).toContain('warmup:')
    expect(serverConfig).toContain('clientFiles: DEV_WARMUP_FILES')
    expect(serverConfig).not.toContain('HEAVY_PAGE_ROUTES')
    expect(viteConfig).toContain("'@robot-admin/naive-ui-components'")
    expect(viteConfig).toContain("'@antv/x6'")
    expect(viteConfig).toContain("'@visactor/vtable'")
    expect(viteConfig).toContain("'@visactor/vtable-gantt'")
    expect(viteConfig).toContain("'leaflet'")
    expect(viteConfig).toContain("'@robot-admin/naive-ui-components > leaflet'")
    expect(viteConfig).toContain("'qrcode'")
    expect(viteConfig).toContain("'@robot-admin/naive-ui-components > qrcode'")
    expect(viteConfig).toContain(
      "'@robot-admin/naive-ui-components > spark-md5'"
    )
    expect(viteConfig).toContain(
      "'@robot-admin/naive-ui-components > html2canvas'"
    )
    expect(viteConfig).toContain(
      "'@robot-admin/naive-ui-components > jsbarcode'"
    )
    expect(viteConfig).toContain("'@robot-admin/naive-ui-components > mammoth'")
    expect(viteConfig).toContain(
      "'@robot-admin/naive-ui-components > xgplayer'"
    )
    expect(viteConfig).toContain(
      "'@robot-admin/naive-ui-components > xgplayer-hls'"
    )
    expect(viteConfig).toContain("'@visactor/vutils > eventemitter3'")
    expect(viteConfig).toContain("'@visactor/vtable > gifuct-js'")
    expect(viteConfig).toContain("'@visactor/vrender-kits > gifuct-js'")
    expect(viteConfig).toContain("'@visactor/vrender-kits > lottie-web'")
    expect(viteConfig).toContain("'@visactor/vtable > cssfontparser'")
    expect(viteConfig).toContain("'@visactor/vtable > lodash/get'")
    expect(viteConfig).toContain("'@visactor/vtable > @visactor/vdataset'")
    expect(viteConfig).toContain("'altcha/i18n/zh-cn'")
    expect(viteConfig).toContain("'vue3-puzzle-vcode'")
    expect(viteConfig).toContain("'driver.js'")
    expect(componentsConfig).toContain("componentName === 'Icon'")
    expect(componentsConfig).toContain("from: '@iconify/vue'")
    expect(componentsConfig).toContain("name === 'C_Map'")
    expect(componentsConfig).toContain('`${PKG}/C_Map/style.css`')
    expect(developmentEnv).toContain('VITE_ROUTE_IDLE_PREFETCH=true')
  })

  test('local package modes isolate caches and never enter release builds', async () => {
    const { scripts } = await Bun.file(
      new URL('../package.json', import.meta.url)
    ).json()
    const viteConfig = await readText('../vite.config.ts')
    const aliasConfig = await readText(
      '../src/config/vite/localPackagesAlias.ts'
    )
    const serverConfig = await readText(
      '../src/config/vite/viteServerConfig.ts'
    )

    expect(scripts['dev:components']).toContain('USE_LOCAL_COMPONENTS=true')
    expect(scripts['dev:table']).toContain(
      'USE_LOCAL_COMPONENTS=true USE_LOCAL_MACH_TABLE=true'
    )
    expect(scripts['dev:table']).toContain(
      'USE_LOCAL_PACKAGE_NAMES=request-core'
    )
    expect(scripts['dev:local']).toContain('USE_LOCAL_PACKAGES=true')
    expect(viteConfig).toContain('node_modules/.vite/${localCacheScope}')
    expect(viteConfig).toContain('assertPublishableDependencies')
    expect(viteConfig).toContain('生产构建禁止启用本地包 alias')
    expect(viteConfig).toContain('noDiscovery: true')
    expect(viteConfig).toContain("'naive-ui/es'")
    expect(viteConfig).toContain("'date-fns'")
    expect(viteConfig).toContain("'md-editor-v3'")
    expect(viteConfig).toContain("'@visactor/vtable-editors'")
    expect(viteConfig).toContain("'@/plugins/highlight'")
    expect(viteConfig).toContain("'highlight.js/lib/core'")
    expect(viteConfig).toContain("'highlight.js/lib/languages/python'")
    expect(viteConfig).toContain("'jszip'")
    expect(serverConfig).toContain("host: 'localhost'")
    expect(serverConfig).toContain('strictPort: true')
    expect(serverConfig).toContain('hmr: { overlay: true }')
    expect(aliasConfig).toContain('collectSourceSubpathAliases')
    expect(aliasConfig).toContain('SELECTED_LOCAL_PACKAGES')
    expect(aliasConfig).toContain('selectedPackages.has(pkgName)')
    expect(aliasConfig).toContain('addMachTableAliases')
    expect(aliasConfig).toContain('local-package-style-noop.css')
  })

  test('MachTable demo keeps CRUD, form and validation concerns data-driven', async () => {
    const viewSource = await readText(
      '../src/views/demo/57-mach-table/index.vue'
    )
    const demoPath = '../src/views/demo/57-mach-table/'
    const [
      fixtures,
      orderSource,
      columnSource,
      features,
      featureController,
      scenes,
    ] = await Promise.all(
      [
        'data.ts',
        'useOrderTable.ts',
        'columns.ts',
        'features.ts',
        'useMachTableFeatures.ts',
        'scenes.ts',
      ].map(file => readText(demoPath + file))
    )

    expect(viewSource).toContain('v-bind="tableProps"')
    expect(viewSource).toContain(
      'config: useScopedMachTableConfig(ORDER_TABLE_CONFIG)'
    )
    expect(viewSource).toContain('bindings: tableBindings')
    expect(viewSource).not.toContain('const machTableConfig = computed')
    expect(viewSource).toContain('<C_Form')
    expect(viewSource).toContain('<C_ActionBar')
    expect(viewSource).toContain('<C_Tabs')
    expect(viewSource).toContain(':items="TABLE_SCENARIO_TABS"')
    expect(viewSource).toContain('tabs-only')
    expect(viewSource).not.toContain('<NTabs')
    expect(viewSource).not.toContain('<NTabPane')
    expect(viewSource).toContain('MACH_FEATURE_GROUPS')
    expect(featureController).toContain('toMachFeatureOptions(')
    expect(featureController).toContain('JSON.stringify(options.value')
    expect(viewSource).toContain('...feature.options')
    expect(featureController).not.toContain('updateOptions(')
    expect(viewSource).not.toContain(
      'mach-demo-toolbar__actions">\n          <NButton'
    )
    expect(viewSource).toContain('<c_detail')
    expect(viewSource).not.toContain('<NFormItem')
    expect(viewSource).not.toContain('<NDescriptions')
    expect(orderSource).toContain('useAppTableCrud({')
    expect(orderSource).toContain('PRESET_RULES.required')
    expect(orderSource).toContain('createMemoryTableSource(createOrderRows)')
    expect(orderSource).toContain('source:')
    expect(orderSource).not.toContain('UseTableCrudConfig')
    expect(orderSource).not.toContain('Promise.resolve')
    expect(columnSource).not.toContain('interface OrderTableActions')
    expect(columnSource).toContain('selectionColumn<OrderRow>()')
    expect(columnSource).toContain('indexColumn<OrderRow>(')
    expect(columnSource.indexOf('selectionColumn<OrderRow>()')).toBeLessThan(
      columnSource.indexOf('indexColumn<OrderRow>(')
    )
    expect(columnSource).toContain("align: 'center'")
    expect(columnSource).toContain("headerAlign: 'center'")
    expect(columnSource).toContain(
      'toMachFeatureOptions(DEFAULT_MACH_FEATURE_SETTINGS)'
    )
    expect(features).toContain('watermark: settings.watermark')
    expect(features).toContain('suppressClipboard: !settings.clipboard')
    expect(scenes).toContain("state: '需要数据源'")
    expect(scenes).toContain("label: '树形表格'")
    expect(scenes).toContain('defineTabs(')
    expect(fixtures).toContain('createOrderTreeRows')
    expect(viewSource).toContain('treeData: data.tree')
    expect(viewSource).toContain('TABLE_PREVIEW_OPTIONS')
    expect(viewSource).not.toContain('<template #empty>')
  })

  test('first authenticated frame and route intent have stable loading contracts', async () => {
    const unoConfig = await readText('../unocss.config.ts')
    const loginSource = await readText('../src/views/login/index.vue')
    const layoutSource = await readText(
      '../src/components/global/C_Layout/index.vue'
    )
    const groupedMenuSource = await readText(
      '../src/components/global/C_MenuGrouped/index.vue'
    )
    const dynamicRouterSource = await readText('../src/router/dynamicRouter.ts')

    // 完整项目扫描涵盖布局、首页、异常页以及未访问过的懒路由。
    expect(unoConfig).toContain("'src/**/*.{vue,ts,tsx}'")
    expect(loginSource).toContain('preloadAuthenticatedShell()')
    expect(loginSource).toContain('requestIdleCallback')
    expect(loginSource).toContain(':paused="')
    expect(loginSource).toContain('loading || captchaVisible')
    expect(loginSource).toContain(
      '@captcha-visible-change="captchaVisible = $event"'
    )
    expect(layoutSource).toContain('@intent="prefetchRoute"')
    expect(groupedMenuSource).toContain('prefetchRoute(fullPath(menu))')
    expect(groupedMenuSource).not.toContain('router.push(path)')
    expect(dynamicRouterSource).toContain('views.set(fullPath, view)')
    expect(dynamicRouterSource).toContain('export const getRegisteredView')
  })

  test('menu navigation errors stay in the router boundary', async () => {
    const layout = await readText('../src/components/global/C_Layout/index.vue')
    const header = await readText('../src/components/global/C_Header/index.vue')
    const permission = await readText('../src/router/permission.ts')

    expect(layout).not.toContain('@select="router.push"')
    expect(header).not.toContain('@select="router.push"')
    expect(layout).toContain('@select="navigateTo"')
    expect(header).toContain('@select="navigateTo"')
    expect(permission).toContain('isChunkLoadError(error)')
    expect(permission).not.toContain('location.reload(')
    expect(permission).not.toContain('vite:preloadError')
  })

  test('composed package styles remain self-contained', async () => {
    const packageRoot = new URL(
      '../node_modules/@robot-admin/naive-ui-components/dist/',
      import.meta.url
    )
    const loginCss = await Bun.file(new URL('C_Login.css', packageRoot)).text()
    const guideCss = await Bun.file(new URL('C_Guide.css', packageRoot)).text()

    expect(loginCss).toContain('.c-captcha-modern[')
    expect(loginCss).toContain('.c-icon[')
    expect(loginCss).toContain('.vue-puzzle-vcode')
    expect(guideCss).toContain('.c-icon[')
  })

  test('component package runtime imports stay on deep on-demand entries', async () => {
    const sourceGlob = new Bun.Glob('src/**/*.{ts,vue}')
    const rootRuntimeImports: string[] = []

    for await (const file of sourceGlob.scan({
      cwd: import.meta.dir + '/..',
    })) {
      const source = await Bun.file(
        new URL(`../${file.replaceAll('\\', '/')}`, import.meta.url)
      ).text()

      const lines = source.split('\n')
      for (const [index, line] of lines.entries()) {
        if (!line.includes("from '@robot-admin/naive-ui-components'")) continue

        let importStart = index
        while (importStart >= 0 && !/^\s*import\b/.test(lines[importStart])) {
          importStart -= 1
        }
        if (
          importStart < 0 ||
          !/^\s*import\s+type\b/.test(lines[importStart])
        ) {
          rootRuntimeImports.push(file)
        }
      }
    }

    expect(rootRuntimeImports).toEqual([])
  })
})
