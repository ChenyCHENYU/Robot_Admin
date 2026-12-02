/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-11-30
 * @FilePath: \Robot_Admin\e2e\config\playwright.production-performance.config.ts
 * @Description: Chromium 生产预览性能实验，独立于常规浏览器回归
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import { resolve } from 'node:path'
import { defineConfig, devices } from '@playwright/test'
import { browserPaths, projectRoot } from './paths'

const baseURL = 'http://127.0.0.1:4192'

export default defineConfig({
  ...browserPaths,
  testMatch: 'production-performance.perf.ts',
  workers: 1,
  retries: 0,
  timeout: 180_000,
  outputDir: resolve(
    projectRoot,
    'node_modules/.cache/production-performance-results'
  ),
  reporter: [
    ['list'],
    [
      'json',
      {
        outputFile: resolve(
          projectRoot,
          'node_modules/.cache/production-performance.json'
        ),
      },
    ],
  ],
  use: {
    ...devices['Desktop Chrome'],
    viewport: { width: 1640, height: 1060 },
    baseURL,
    serviceWorkers: 'block',
  },
  webServer: {
    cwd: projectRoot,
    command:
      'bun run vite preview --config vite.production-performance.config.ts --configLoader native --mode staging --host 127.0.0.1 --port 4192 --strictPort',
    url: baseURL,
    reuseExistingServer: false,
    timeout: 30_000,
  },
})
