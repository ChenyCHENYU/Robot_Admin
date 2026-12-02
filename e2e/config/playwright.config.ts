/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-09-30
 * @FilePath: \Robot_Admin\e2e\config\playwright.config.ts
 * @Description: 生产预览浏览器回归测试配置
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */

import { defineConfig, devices } from '@playwright/test'
import { browserPaths, projectRoot } from './paths'

const baseURL = 'http://127.0.0.1:4173'

export default defineConfig({
  ...browserPaths,
  testMatch: '**/*.pw.ts',
  testIgnore: ['**/*.local.pw.ts', '**/runtime-*.pw.ts'],
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  use: {
    ...devices['Desktop Chrome'],
    baseURL,
    // Headless 默认隐藏原生滚动轨；几何与拖动验收必须保留桌面真实轨道。
    launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] },
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      cwd: projectRoot,
      command:
        'vite preview --configLoader native --host 127.0.0.1 --port 4173 --strictPort',
      url: baseURL,
      reuseExistingServer: !process.env.CI,
      timeout: 30_000,
    },
    {
      cwd: projectRoot,
      command:
        'vite preview --configLoader native --mode staging --outDir dist/application --host 127.0.0.1 --port 4174 --strictPort',
      url: 'http://127.0.0.1:4174',
      reuseExistingServer: !process.env.CI,
      timeout: 30_000,
    },
  ],
})
