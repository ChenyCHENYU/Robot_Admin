/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2025-07-31 08:18:52
 * @FilePath: \Robot_Admin\src\config\vite\viteBuildConfig.ts
 * @Description: 构建分包和路由预热资源清单
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import { readFileSync } from 'node:fs'
import type { BuildOptions, Plugin, Rolldown } from 'vite'

/** 只遍历入口的静态依赖。Set 在遍历中接收新依赖并去重，兼容循环引用。 */
function staticAssets(bundle: Rolldown.OutputBundle, ...entries: string[]) {
  const files = new Set(entries)
  for (const file of files) {
    const chunk = bundle[file]
    if (chunk?.type !== 'chunk') continue
    for (const imported of chunk.imports) {
      if (bundle[imported]?.type === 'chunk') files.add(imported)
    }
    for (const css of chunk.viteMetadata?.importedCss ?? []) files.add(css)
  }
  return files
}

// 仅允许组件首屏使用的异步模块。导出工具、弹窗、其他画布等继续按需加载。
const firstRenderModules = [
  /\/naive-ui-components\/dist\/(?:BPMN|html2?)\.js$/,
  /\/mammoth\/lib\/index\.js$/,
  /\/@wangeditor-next\/(?:editor|editor-for-vue)\//,
  /\/@visactor\/vtable(?:-editors|-gantt)?\//,
]

/** 沿当前视图的静态依赖找直接动态导入，菜单路径和视图目录不参与匹配。 */
function intentAssets(
  bundle: Rolldown.OutputBundle,
  assets: Set<string>,
  allowed: Set<string>
) {
  const entries = new Set<string>()
  for (const file of assets) {
    const chunk = bundle[file]
    if (chunk?.type !== 'chunk') continue
    for (const target of chunk.dynamicImports) {
      if (allowed.has(target)) entries.add(target)
    }
  }
  return staticAssets(bundle, ...entries)
}

/** 同步恢复主题，文件名放在属性中，脚本内容与 CSP 哈希不随构建产物变化。 */
function inlineStartup(html: string, login: string[]) {
  const script = readFileSync(
    new URL('../../../public/startup.js', import.meta.url),
    'utf8'
  ).replace(/\r\n?/g, '\n')
  return html.replace(
    /<script src="([^"]*)startup\.js"><\/script>/,
    (_, base: string) => {
      const urls = login.map(file => encodeURI(base + file)).join(' ')
      return `<script data-login="${urls}">${script}</script>`
    }
  )
}

/** 区分页面静态资源与意图预取资源，首屏依赖不计入页面预算。 */
function collectRouteAssets(bundle: Rolldown.OutputBundle) {
  const entry = Object.values(bundle).find(
    file =>
      file.type === 'chunk' &&
      file.isEntry &&
      file.facadeModuleId?.endsWith('/index.html')
  )
  const initial = entry
    ? staticAssets(bundle, entry.fileName)
    : new Set<string>()
  // 共享资源名只写一次。每个视图第一项是入口，其余为静态依赖。
  const files = new Map<string, number>()
  const views: Record<string, number[]> = {}
  const intent: Record<string, number[]> = {}
  const fileIndex = (file: string) => {
    const index = files.get(file) ?? files.size
    files.set(file, index)
    return index
  }
  const entries = Object.values(bundle).filter(
    (file): file is Rolldown.OutputChunk =>
      file.type === 'chunk' && file.isDynamicEntry
  )
  const allowed = new Set(
    entries
      .filter(chunk =>
        firstRenderModules.some(pattern =>
          pattern.test(chunk.facadeModuleId ?? '')
        )
      )
      .map(chunk => chunk.fileName)
  )
  for (const chunk of entries) {
    const path = chunk.facadeModuleId?.match(
      /\/src\/(?:views\/.+|components\/global\/C_Layout\/index)\.vue$/
    )?.[0]
    if (!path) continue
    const assets = staticAssets(bundle, chunk.fileName)
    for (const file of assets) {
      if (initial.has(file)) assets.delete(file)
    }
    views[path] = [...assets].map(fileIndex)
    const extra = [...intentAssets(bundle, assets, allowed)]
      .filter(file => !assets.has(file) && !initial.has(file))
      .map(fileIndex)
    if (extra.length) intent[path] = extra
  }
  const names = [...files.keys()]
  const sizes = names.map(name => {
    const file = bundle[name]
    const source = file?.type === 'chunk' ? file.code : file?.source
    return typeof source === 'string'
      ? Buffer.byteLength(source)
      : (source?.byteLength ?? 0)
  })
  return { files: names, sizes, views, intent }
}

/** 在 Vite 写入动态导入依赖后统计最终字节数，避免空闲预取超出预算。 */
function injectRouteAssets(
  this: void,
  _options: Rolldown.NormalizedOutputOptions,
  bundle: Rolldown.OutputBundle
) {
  const page = bundle['index.html']
  if (page?.type !== 'asset' || typeof page.source !== 'string') return
  const assets = collectRouteAssets(bundle)
  const login = assets.views['/src/views/login/index.vue'] ?? []
  // 登录专属资源不加入工作台预热清单。实际是否预加载 3D 依赖由首屏脚本决定。
  const loginAssets = Object.keys(bundle).filter(
    file =>
      /^(images\/login-(robot|gaze|horizon)-|assets\/(login-robot-|spline\/))/.test(
        file
      ) || /^js\/spline\/[^/]+\/(runtime|process)\.js$/.test(file)
  )
  const manifest = JSON.stringify(assets).replaceAll('<', '\\u003c')
  // 样式仍在应用容器之前加载，慢网时已解析的欢迎层可以先绘制。
  const html = page.source.replace(
    /((?:<link rel="stylesheet"[^>]*>\s*)+)(<\/head>[\s\S]*?)(<div id="app">)/,
    '$2$1$3'
  )
  page.source = inlineStartup(html, [
    ...login.map(index => assets.files[index]),
    ...loginAssets,
  ]).replace(
    '</body>',
    () =>
      `<script type="application/json" id="route-assets">${manifest}</script>\n</body>`
  )
}

export const routeAssetsPlugin = {
  name: 'robot-admin-route-assets',
  transformIndexHtml: {
    order: 'pre',
    /** 标签图标随 HTML 更新，避免沿用旧地址或等待图标请求。 */
    handler(html, context) {
      const icon = readFileSync(
        new URL('../../../public/robot-admin.svg', import.meta.url),
        'base64'
      )
      const page = html.replace(
        '/robot-admin.svg',
        `data:image/svg+xml;base64,${icon}`
      )
      return context.server ? inlineStartup(page, []) : page
    },
  },
  generateBundle: {
    order: 'post',
    handler: injectRouteAssets,
  },
} satisfies Plugin

const buildConfig: BuildOptions = {
  chunkSizeWarningLimit: 800,
  reportCompressedSize: false,

  // Vite 8: rollupOptions → rolldownOptions（Rolldown 替代 Rollup）
  rolldownOptions: {
    output: {
      /**
       * Vite 8 手动分包配置
       * 使用 Rolldown codeSplitting 替代已移除的对象形式 manualChunks
       * @see https://rolldown.rs/in-depth/manual-code-splitting
       */
      codeSplitting: {
        groups: [
          // 仅聚合无依赖的纯辅助函数与组件色板计算，避免细小共享块各发一次请求。
          // 不移动业务初始化或主题适配器；theme.js 是已审查的无供应商依赖纯模块。
          {
            name: 'shared-helpers',
            test: id =>
              id.endsWith('plugin-vue:export-helper') ||
              /[\\/]naive-ui[\\/]es[\\/]_utils[\\/]vue[\\/](?:omit|keep|keysOf|merge-handlers|get-slot)\.mjs$/.test(
                id
              ) ||
              /[\\/]src[\\/]utils[\\/]d_tablePreferences\.ts$/.test(id) ||
              /[\\/]src[\\/]config[\\/]table-pagination\.ts$/.test(id) ||
              /[\\/]@robot-admin[\\/]naive-ui-components[\\/]dist[\\/](?:export-helper|theme)\.js$/.test(
                id
              ),
            includeDependenciesRecursively: false,
          },
          // 合并 Naive UI 的细小主题模块，避免语言初始化后出现过多首屏请求。
          {
            name: 'naive-ui-themes',
            test: /[\\/]node_modules[\\/]naive-ui[\\/]es[\\/].*[\\/]styles[\\/]light\.mjs$/,
            includeDependenciesRecursively: true,
          },
          // 将首屏已有的控件及其细小依赖按加载阶段合并，保持工作区和业务页面按需加载。
          {
            name: 'naive-ui-core',
            test: /[\\/]naive-ui[\\/]es[\\/](?:discrete|alert|input|space|config-provider)[\\/]src[\\/]/,
            includeDependenciesRecursively: true,
          },
          {
            name: 'naive-ui-shell',
            test: /[\\/]naive-ui[\\/]es[\\/](?:layout|menu|dropdown|avatar|color-picker|radio|slider|tabs|switch|drawer|spin|empty|tag|divider|tooltip|icon)[\\/]src[\\/]/,
            includeDependenciesRecursively: true,
          },
          // Vue 核心生态
          {
            name: 'vue-vendor',
            test: /[\\/]node_modules[\\/](vue|vue-router|pinia)[\\/]/,
          },
          // 只合并入口本就依赖的小模块，保留路由、语言和主题的初始化顺序。
          {
            name: 'app-basics',
            test: /[\\/]src[\\/](?:constant[\\/]index|config[\\/](?:dataMode|enums|prefetch|observability)|api[\\/](?:auth\.contract|management-revision)|utils[\\/](?:abort|d_telemetry(?:Store)?))\.ts$/,
            includeDependenciesRecursively: false,
          },
          {
            name: 'component-context',
            test: /[\\/]@robot-admin[\\/]naive-ui-components[\\/]dist[\\/](?:context|locale|useComponentLocale|observer|createPageLoading)\.js$/,
            includeDependenciesRecursively: false,
          },
          // 表单与登录组件的共享依赖单独聚合，已登录刷新不预载登录页。
          {
            name: 'form-controls',
            test: /[\\/]naive-ui[\\/]es[\\/](?:checkbox|form)[\\/]src[\\/]/,
            includeDependenciesRecursively: true,
          },
          // 列表与预览共用选择、分页控件，按使用阶段合并，登录不加载。
          {
            name: 'data-controls',
            test: /[\\/]naive-ui[\\/]es[\\/](?:select|pagination|ellipsis|input-number|button-group)[\\/]src[\\/]/,
            includeDependenciesRecursively: true,
          },
          {
            name: 'file-helpers',
            test: /[\\/]@robot-admin[\\/]naive-ui-components[\\/]dist[\\/](?:constants|fileUrl|useLocalFileUrl|previewLimits)\.js$/,
            includeDependenciesRecursively: false,
          },
          {
            name: 'component-helpers',
            test: /[\\/]@robot-admin[\\/]naive-ui-components[\\/]dist[\\/](?:useComponentTheme|useScopedComponentLocale|messageFeedback|feedback|storage|rolldown-runtime|actionIcon|html2|useActionTask|density|useComponentDensity)\.js$/,
            includeDependenciesRecursively: false,
          },
          // 编辑器由各自的动态路由独立拆分，避免 Markdown 与富文本编辑器互相捆绑加载。
          // ECharts 可视化
          {
            name: 'echarts-vendor',
            test: /[\\/]node_modules[\\/]echarts[\\/]/,
          },
          // 日历组件
          {
            name: 'calendar-vendor',
            test: /[\\/]node_modules[\\/]@fullcalendar[\\/]/,
          },
          // VisActor 的依赖层优先捕获其工具模块，避免表格块反向持有渲染器初始化所需的代码。
          {
            name: 'visactor-render-core',
            test: /[\\/]node_modules[\\/]@visactor[\\/]vrender-core[\\/]/,
            priority: 30,
          },
          {
            name: 'visactor-render-components',
            test: /[\\/]node_modules[\\/]@visactor[\\/]vrender(?:-kits|-animate|-components)?[\\/]/,
            priority: 20,
          },
          {
            name: 'visactor-table-scene',
            test: /[\\/]node_modules[\\/]@visactor[\\/]vtable[\\/]es[\\/]scenegraph[\\/]/,
            // 场景图和它依赖的表格基础模块一起拆出，避免两个表格块相互初始化。
            priority: 10,
          },
          {
            name: 'visactor-table',
            test: /[\\/]node_modules[\\/]@visactor[\\/]vtable[\\/]/,
            includeDependenciesRecursively: false,
          },
          // 只收拢剩余的首屏同步模块，懒加载页面及其专属依赖保持独立。
          {
            name: 'initial-vendor',
            tags: ['$initial'],
            test: /[\\/]node_modules[\\/].*\.[cm]?js$/,
            includeDependenciesRecursively: false,
          },
          // 首屏分配后，按入口复用次数收拢小工具。组件和会带入整套校验库的适配器保持按需加载。
          {
            name: 'component-common',
            test: /[\\/]@robot-admin[\\/]naive-ui-components[\\/]dist[\\/](?!C_|formValidation)[^\\/]+\.js$/,
            minShareCount: 16,
            maxModuleSize: 4 * 1024,
            includeDependenciesRecursively: false,
          },
        ],
      },

      /**
       * Vite 8: esbuild.drop 迁移到 Rolldown/Oxc 压缩选项
       * 生产构建时移除 console 和 debugger 语句
       * @see https://oxc.rs/docs/guide/usage/minifier/dead-code-elimination
       */
      minify: {
        compress: {
          dropConsole: true,
          dropDebugger: true,
        },
      },

      // 优化文件组织结构
      chunkFileNames: 'js/[name]-[hash].js',
      entryFileNames: 'js/[name]-[hash].js',
      assetFileNames: (assetInfo: { name?: string }) => {
        const name = assetInfo.name || ''

        // Spline 按名称请求 WASM，将内容哈希放在目录上。
        if (name === 'process.wasm') return 'assets/spline/[hash]/[name].[ext]'

        // 按文件类型分目录
        if (/\.(png|jpe?g|gif|svg|webp|avif)$/i.test(name)) {
          return 'images/[name]-[hash].[ext]'
        }
        if (/\.(woff2?|eot|ttf|otf)$/i.test(name)) {
          return 'fonts/[name]-[hash].[ext]'
        }
        if (/\.(mp4|webm|ogg|mp3|wav|flac|aac)$/i.test(name)) {
          return 'media/[name]-[hash].[ext]'
        }

        return 'assets/[name]-[hash].[ext]'
      },
    },
  },
}

export default buildConfig
