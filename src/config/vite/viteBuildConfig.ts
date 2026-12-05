import type { BuildOptions } from 'vite'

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
          // Vue 核心生态
          {
            name: 'vue-vendor',
            test: /[\\/]node_modules[\\/](vue|vue-router|pinia)[\\/]/,
          },
          // 编辑器由各自的动态路由独立拆分，避免 Markdown 与富文本编辑器互相捆绑加载。
          // ECharts 可视化
          {
            name: 'echarts-vendor',
            test: /[\\/]node_modules[\\/]echarts[\\/]/,
          },
          // Office 文档处理
          {
            name: 'office-vendor',
            test: /[\\/]node_modules[\\/](xlsx|mammoth)[\\/]/,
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
