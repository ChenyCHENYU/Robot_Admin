/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-11-30
 * @FilePath: \Robot_Admin\playwright.production-performance.config.ts
 * @Description: Chromium 生产预览性能实验，独立于常规浏览器回归
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import { defineConfig, devices } from '@playwright/test'

const baseURL = 'http://127.0.0.1:4192'

export default defineConfig({
  globalSetup: './e2e/runtime-browser-setup.ts',
  testDir: './e2e',
  testMatch: 'production-performance.perf.ts',
  workers: 1,
  retries: 0,
  timeout: 180_000,
  outputDir: 'node_modules/.cache/production-performance-results',
  reporter: [
    ['list'],
    ['json', { outputFile: 'node_modules/.cache/production-performance.json' }],
  ],
  use: {
    ...devices['Desktop Chrome'],
    viewport: { width: 1640, height: 1060 },
    baseURL,
    serviceWorkers: 'block',
  },
  webServer: {
    command:
      'bun run vite preview --config vite.production-performance.config.ts --configLoader native --mode staging --host 127.0.0.1 --port 4192 --strictPort',
    url: baseURL,
    reuseExistingServer: false,
    timeout: 30_000,
  },
})
