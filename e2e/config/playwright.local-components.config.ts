/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-02
 * @FilePath: \Robot_Admin\e2e\config\playwright.local-components.config.ts
 * @Description: 使用组件库源码运行浏览器回归
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import { defineConfig } from '@playwright/test'
import productionConfig from './playwright.config'
import { projectRoot } from './paths'

const baseURL = 'http://127.0.0.1:4175'

/** 用相邻仓库的组件库源码复跑现有浏览器用例。 */
export default defineConfig(productionConfig, {
  testIgnore: ['**/runtime-*.pw.ts'],
  use: { baseURL },
  webServer: {
    cwd: projectRoot,
    command: 'bun run dev:components --host 127.0.0.1 --port 4175 --strictPort',
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
})
