/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-10-08
 * @FilePath: \Robot_Admin\tests\documentation-versions.test.ts
 * @Description: 校验项目文档中的技术栈版本与依赖声明一致
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import { expect, test } from 'bun:test'
import packageJson from '../package.json'
import { readdirSync } from 'node:fs'
import { readProjectInfo } from '../src/config/vite/viteProjectInfoPlugin'

test('两版 README 的精确技术栈版本匹配实际安装，与依赖声明范围区分', async () => {
  const info = readProjectInfo(new URL('../', import.meta.url).pathname)
  const items = [...info.dependencies, ...info.devDependencies]
  const frameworks: Record<string, string> = {
    Vue: 'vue',
    Pinia: 'pinia',
    'Vue Router': 'vue-router',
    VueUse: '@vueuse/core',
    'Naive UI': 'naive-ui',
    UnoCSS: 'unocss',
    Vite: 'vite',
    MachTable: '@agile-team/mach-table-vue',
    MachReport: '@agile-team/mach-report',
  }
  const files = ['README.md', 'README_EN.md']
  const texts = await Promise.all(
    files.map(filename =>
      Bun.file(new URL(`../${filename}`, import.meta.url)).text()
    )
  )
  const lock = await Bun.file(new URL('../bun.lock', import.meta.url)).text()
  for (const [index, text] of texts.entries()) {
    const filename = files[index]
    for (const [label, name] of Object.entries(frameworks)) {
      const version = items.find(item => item.name === name)?.version
      expect(version, name).toBeDefined()
      expect(lock, name).toContain(`"${name}": ["${name}@${version}",`)
      expect(text, `${filename}: ${label}`).toContain(`**${label} ${version}**`)
    }
  }
})

test('接入文档的技术栈及生态包版本表匹配 package.json', async () => {
  const source = await Bun.file(
    new URL('../docs/README.md', import.meta.url)
  ).text()
  const dependencies: Record<string, string> = {
    ...packageJson.dependencies,
    ...packageJson.devDependencies,
  }
  const frameworks: Record<string, string> = {
    Vue: 'vue',
    TypeScript: 'typescript',
    Vite: 'vite',
    'Naive UI': 'naive-ui',
    Pinia: 'pinia',
    'Vue Router': 'vue-router',
    UnoCSS: 'unocss',
    Sass: 'sass',
  }
  for (const [label, name] of Object.entries(frameworks)) {
    const row = source.split('\n').find(line => line.startsWith(`| ${label} `))
    expect(row, label).toBeDefined()
    expect(row!.split('|')[2]!.trim().replace(/^[~^]/, '')).toBe(
      dependencies[name]!.replace(/^[~^]/, '')
    )
  }
  for (const [name, version] of Object.entries(dependencies).filter(([name]) =>
    name.startsWith('@robot-admin/')
  )) {
    const row = source
      .split('\n')
      .find(line => line.startsWith(`| \`${name}\``))
    expect(row, name).toBeDefined()
    expect(row!.split('|')[2]!.trim()).toBe(version)
  }
})

test('Bun 固定版本、最低要求和 CI 配置保持一致', async () => {
  const pinned = packageJson.packageManager.replace(/^bun@/, '')
  const minimum = packageJson.engines.bun.replace(/^>=/, '')
  const texts = await Promise.all(
    ['README.md', 'README_EN.md'].map(filename =>
      Bun.file(new URL(`../${filename}`, import.meta.url)).text()
    )
  )
  for (const text of texts) {
    expect(text).toContain(`badge/bun-${pinned}-`)
    expect(text).toContain(`**Bun ≥${minimum}**`)
    expect(text).not.toContain('\uFFFD')
    expect(text).not.toContain('<parameter')
  }
  const workflows = await Promise.all(
    ['ci.yml', 'table-regression.yml'].map(filename =>
      Bun.file(
        new URL(`../.github/workflows/${filename}`, import.meta.url)
      ).text()
    )
  )
  for (const workflow of workflows) {
    const versions = [...workflow.matchAll(/^\s*bun-version:\s*(\S+)/gm)].map(
      match => match[1]
    )
    expect(new Set(versions)).toEqual(new Set([pinned]))
  }
})

test('演示页计数区分顶层页面与内嵌布局，两版徽章和目录口径一致', async () => {
  const root = new URL('../src/views/demo/', import.meta.url)
  const pages = readdirSync(root, { withFileTypes: true }).filter(
    entry => entry.isDirectory() && /^\d+-/.test(entry.name)
  )
  const indexFiles = [...new Bun.Glob('**/index.vue').scanSync(root.pathname)]
  const pageCount = pages.filter(entry =>
    indexFiles.includes(`${entry.name}/index.vue`)
  ).length
  const nestedCount = indexFiles.filter(file =>
    /^07-form\/components\/[^/]+Layout\/index\.vue$/.test(file)
  ).length
  const embeddedCount = indexFiles.length - pageCount - nestedCount
  const names = ['README.md', 'README_EN.md']
  const texts = await Promise.all(
    names.map(name => Bun.file(new URL(`../${name}`, import.meta.url)).text())
  )
  for (const [index, text] of texts.entries()) {
    const name = names[index]
    expect(text).toContain(`badge/demos-${pageCount}-orange`)
    expect(text).toContain(
      name === 'README.md'
        ? `${pageCount} 个演示页面`
        : `${pageCount} demo pages`
    )
    expect(text).toContain(
      name === 'README.md'
        ? `${pageCount} 个演示页 + ${nestedCount} 个表单布局 + ${embeddedCount} 个页内组件（${indexFiles.length} 个 index.vue）`
        : `${pageCount} demo pages + ${nestedCount} form layouts + ${embeddedCount} embedded component${embeddedCount === 1 ? '' : 's'} (${indexFiles.length} index.vue files)`
    )
  }
})
