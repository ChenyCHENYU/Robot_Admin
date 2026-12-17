/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-09-01
 * @FilePath: \Robot_Admin\tests\production-contract.test.ts
 * @Description: 发布、生产环境与安全响应头契约测试
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */

import { describe, expect, test } from 'bun:test'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'

const readJson = async <T>(relativePath: string): Promise<T> =>
  Bun.file(new URL(relativePath, import.meta.url)).json()

type MenuRoute = {
  component?: string
  meta?: { link?: string }
  children?: MenuRoute[]
}

const iframeOrigins = (nodes: MenuRoute[]): string[] =>
  nodes.flatMap(node => {
    const origins = iframeOrigins(node.children ?? [])
    const link = node.meta?.link
    if (node.component === '/iframe/blank-docs' && link) {
      origins.unshift(new URL(link).origin)
    }
    return origins
  })

const directiveSources = (policy: string, directive: string): string[] => {
  const entry = policy
    .split(';')
    .map(value => value.trim().split(/\s+/))
    .find(([name]) => name === directive)
  return entry?.slice(1) ?? []
}

describe('production contracts', () => {
  test('发布清单版本与 package.json 保持一致', async () => {
    const packageJson = await readJson<{ version: string }>('../package.json')
    const manifest = await readJson<Record<string, string>>(
      '../.github/workflows/release-please-manifest.json'
    )
    expect(manifest['.']).toBe(packageJson.version)
  })

  test('生产安全头覆盖关键 CSP 指令', async () => {
    const vercelConfig = await readJson<{
      headers: Array<{
        headers: Array<{ key: string; value: string }>
      }>
    }>('../vercel.json')
    const headers = new Map(
      vercelConfig.headers[0]?.headers.map(({ key, value }) => [key, value])
    )
    const csp = headers.get('Content-Security-Policy') ?? ''

    expect(csp).toContain("default-src 'self'")
    expect(csp).toContain("object-src 'none'")
    expect(csp).toContain("base-uri 'self'")
    expect(csp).toContain('frame-ancestors')
    const theme = await Bun.file(
      new URL('../public/startup.js', import.meta.url)
    ).text()
    const digest = createHash('sha256')
      .update(theme.replace(/\r\n?/g, '\n'))
      .digest('base64')
    expect(directiveSources(csp, 'script-src')).toEqual([
      "'self'",
      "'wasm-unsafe-eval'",
      'https://webapi.amap.com',
      `'sha256-${digest}'`,
    ])
    expect(csp).toContain("media-src 'self' data: blob: https:;")
    expect(csp).not.toContain("script-src 'self' 'unsafe-inline'")
    expect(csp).not.toContain("'unsafe-eval'")
    const connectSources = directiveSources(csp, 'connect-src')
    expect(connectSources).toContain("'self'")
    expect(connectSources).toContain('https://api.github.com')
    expect(connectSources).not.toContain('https:')
    expect(connectSources).not.toContain('wss:')
    const frameSources = directiveSources(csp, 'frame-src')
    expect(frameSources).not.toContain('https:')
    const menus = await readJson<{ data: MenuRoute[] }>(
      '../src/assets/data/dynamicRouter.json'
    )
    const origins = new Set(iframeOrigins(menus.data))
    expect(origins.size).toBeGreaterThan(0)
    for (const origin of origins) {
      expect(frameSources, `内嵌菜单源 ${origin}`).toContain(origin)
    }
    expect(headers.has('X-Content-Type-Options')).toBe(true)
    expect(headers.get('Permissions-Policy')).toContain('geolocation=(self)')

    const indexHtml = await Bun.file(
      new URL('../index.html', import.meta.url)
    ).text()
    expect(indexHtml).not.toMatch(/<script(?![^>]*\bsrc=)[^>]*>/i)
    expect(indexHtml).not.toMatch(/\son\w+\s*=/i)
  })

  test('完整验证包含测试、双模式构建、体积预算和浏览器门禁', async () => {
    const packageJson = await readJson<{
      scripts: Record<string, string>
      devDependencies: Record<string, string>
    }>('../package.json')
    expect(packageJson.scripts.test).toBe('bun test --max-concurrency=1')
    expect(packageJson.scripts.verify).toContain(
      'bun run --sequential lint check:styles typecheck test test:components build build:application'
    )
    expect(packageJson.scripts.verify).toContain(
      '&& bun run check:bundle demo application'
    )
    expect(packageJson.scripts.typecheck).toContain('vue-tsc --build')
    expect(
      Object.keys(packageJson.scripts).filter(name =>
        name.startsWith('typecheck:')
      )
    ).toEqual(['typecheck:watch', 'typecheck:local'])
    expect(packageJson.scripts.deploy).toBe('bun run scripts/release-sync.ts')
    expect(packageJson.scripts['sync-deploy-branch']).toBe(
      'bun run scripts/release-version-sync.ts'
    )
    expect(packageJson.scripts['release:preflight']).toBe(
      'bun run scripts/release-preflight.ts'
    )
    expect(packageJson.scripts['test:e2e']).toBe('playwright test')
    const ci = await Bun.file(
      new URL('../.github/workflows/ci.yml', import.meta.url)
    ).text()
    expect(ci).toContain('bun run security:audit')
    expect(ci).toContain('bun run test:performance')
    expect(ci).toContain(
      'bunx --no-install vue-tsc --noEmit -p tsconfig/tsconfig.runtime.json'
    )
    expect(ci).toContain('bun run test:e2e')
    expect(packageJson.devDependencies['@inspira-ui/plugins']).toBeUndefined()
    expect(packageJson.devDependencies['@vue/runtime-core']).toBeUndefined()
  })

  test('所有包命令都有唯一的中文用途说明', async () => {
    const { scripts } = await readJson<{ scripts: Record<string, string> }>(
      '../package.json'
    )
    const guide = await Bun.file(
      new URL('../docs/commands.md', import.meta.url)
    ).text()
    const commands = [
      ...guide.matchAll(/^- `bun run ([\w:-]+)`\s+[^\r\n]*\p{Script=Han}/gmu),
    ].map(match => match[1])
    expect(commands.sort()).toEqual(Object.keys(scripts).sort())
  })

  test('组件库使用锁定的包产物且发布资源完整', async () => {
    const packageJson = await readJson<{
      dependencies: Record<string, string>
    }>('../package.json')
    const installedPackage = await readJson<{
      version: string
      dependencies: Record<string, string>
    }>('../node_modules/@robot-admin/naive-ui-components/package.json')
    expect(installedPackage.dependencies['@robot-admin/form-validate']).toBe(
      packageJson.dependencies['@robot-admin/form-validate']
    )
    const appRequire = createRequire(import.meta.url)
    const formRequire = createRequire(
      appRequire.resolve('@robot-admin/naive-ui-components/C_Form')
    )
    expect(formRequire.resolve('@robot-admin/form-validate')).toBe(
      appRequire.resolve('@robot-admin/form-validate')
    )

    const declaration =
      packageJson.dependencies['@robot-admin/naive-ui-components']
    const artifactMatch =
      /^\.\/vendor\/robot-admin-naive-ui-components-([\d.]+)-([a-f0-9]{12})\.tgz$/.exec(
        declaration
      )
    if (artifactMatch) {
      expect(artifactMatch[1]).toBe(installedPackage.version)
      const artifact = Bun.file(new URL(`../${declaration}`, import.meta.url))
      expect(await artifact.exists()).toBe(true)
      expect(artifact.size).toBeGreaterThan(100_000)
      const digest = createHash('sha256')
        .update(new Uint8Array(await artifact.arrayBuffer()))
        .digest('hex')
      expect(digest.slice(0, 12)).toBe(artifactMatch[2])
    } else expect(declaration).toBe(installedPackage.version)

    const mapDeclaration = await Bun.file(
      new URL(
        '../node_modules/@robot-admin/naive-ui-components/dist/C_Map.d.ts',
        import.meta.url
      )
    ).text()
    expect(mapDeclaration).toContain('AMapSecurityConfig')
    const assetFiles = [
      'layers-2x.png',
      'layers.png',
      'marker-icon-2x.png',
      'marker-icon.png',
      'marker-shadow.png',
    ]
    expect(
      await Promise.all(
        assetFiles.map(filename =>
          Bun.file(
            new URL(
              `../node_modules/@robot-admin/naive-ui-components/dist/images/${filename}`,
              import.meta.url
            )
          ).exists()
        )
      )
    ).toEqual(assetFiles.map(() => true))
  })

  test('主题集成使用锁定的 Naive 分层入口', async () => {
    const packageJson = await readJson<{
      dependencies: Record<string, string>
    }>('../package.json')
    const installedTheme = await readJson<{
      version: string
      exports: Record<string, unknown>
    }>('../node_modules/@robot-admin/theme/package.json')

    expect(packageJson.dependencies['@robot-admin/theme']).toBe(
      installedTheme.version
    )
    expect(installedTheme.exports['./core']).toBeDefined()
    expect(installedTheme.exports['./vue']).toBeDefined()
    expect(installedTheme.exports['./naive']).toBeDefined()
    expect(installedTheme.exports['./naive/styles']).toBeDefined()

    const mainSource = await Bun.file(
      new URL('../src/main.ts', import.meta.url)
    ).text()
    expect(mainSource).toContain("'@robot-admin/theme/naive/styles'")
    expect(mainSource).not.toMatch(
      /@robot-admin\/theme\/styles\/(glass-morphism|corporate-minimal|dark-tech)/
    )
  })
})
