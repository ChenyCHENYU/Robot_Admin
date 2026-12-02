/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-02
 * @FilePath: \Robot_Admin\e2e\config\paths.ts
 * @Description: 浏览器测试与预览服务使用的固定目录
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import { fileURLToPath } from 'node:url'

export const projectRoot = fileURLToPath(new URL('../../', import.meta.url))

export const browserPaths = {
  testDir: fileURLToPath(new URL('../', import.meta.url)),
  globalSetup: fileURLToPath(
    new URL('../runtime-browser-setup.ts', import.meta.url)
  ),
}
