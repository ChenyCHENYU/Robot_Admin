/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-09-30
 * @FilePath: \Robot_Admin\tests\chunk-recovery.test.ts
 * @Description: 失效模块的一次性刷新保护测试
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */

import { describe, expect, test } from 'bun:test'
import {
  claimChunkRecovery,
  isChunkLoadError,
} from '../src/router/chunkRecovery'

const createStorage = () => {
  const values = new Map<string, string>()
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
  }
}

describe('动态模块失效恢复', () => {
  test('同一路由在一分钟内只自动恢复一次', () => {
    const storage = createStorage()
    const url = 'https://admin.example.com/#/home'

    expect(claimChunkRecovery(storage, url, 1000)).toBe(true)
    expect(claimChunkRecovery(storage, url, 1100)).toBe(false)
    expect(claimChunkRecovery(storage, url, 61_000)).toBe(true)
    expect(claimChunkRecovery(storage, url, 61_100)).toBe(false)
  })

  test('只对动态模块加载异常应用启动恢复', () => {
    expect(
      isChunkLoadError(
        new TypeError('Failed to fetch dynamically imported module: /js/a.js')
      )
    ).toBe(true)
    expect(
      isChunkLoadError(new Error('Unable to preload CSS for /a.css'))
    ).toBe(true)
    expect(isChunkLoadError(new TypeError('Failed to fetch'))).toBe(false)
    expect(isChunkLoadError(null)).toBe(false)
  })

  test('存储不可用时不进入自动刷新循环', () => {
    expect(claimChunkRecovery(undefined, '/home')).toBe(false)
    expect(
      claimChunkRecovery(
        {
          getItem: () => {
            throw new Error('denied')
          },
          setItem: () => {},
        },
        '/home'
      )
    ).toBe(false)
  })
})
