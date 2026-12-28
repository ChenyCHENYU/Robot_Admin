/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-10-08
 * @FilePath: \Robot_Admin\vitest.config.ts
 * @Description: 独立组件挂载测试，复用应用自动导入且不启动构建插件
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'
import Components from 'unplugin-vue-components/vite'
import { NaiveUiResolver } from 'unplugin-vue-components/resolvers'
import { createAutoImportConfig } from './src/config/vite/viteAutoImportConfig.ts'
import {
  projectComponentGlobs,
  shellIcons,
} from './src/config/vite/viteComponentsConfig.ts'

export default defineConfig({
  define: shellIcons,
  plugins: [
    vue(),
    createAutoImportConfig(false),
    Components({
      dts: false,
      globs: projectComponentGlobs,
      resolvers: [NaiveUiResolver()],
    }),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      _views: fileURLToPath(new URL('./src/views', import.meta.url)),
    },
    dedupe: ['vue'],
  },
  test: {
    environment: 'happy-dom',
    // 在组件测试中交由 Vite 解析 vueuc 的导入，兼容 Node 22 的 CJS 行为。
    server: {
      deps: { inline: ['naive-ui', '@robot-admin/naive-ui-components'] },
    },
    include: ['tests/components/**/*.component.ts'],
    setupFiles: ['tests/components/setup.ts'],
    clearMocks: true,
    restoreMocks: true,
  },
})
