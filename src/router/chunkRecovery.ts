/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-09-30
 * @FilePath: \Robot_Admin\src\router\chunkRecovery.ts
 * @Description: 部署后动态模块失效的一次性刷新保护
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */

interface RecoveryStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

const RECOVERY_KEY = 'robot-admin:chunk-recovery'
const RECOVERY_WINDOW_MS = 60_000

const isRecentClaim = (
  raw: string | null,
  url: string,
  now: number
): boolean => {
  if (!raw) return false
  try {
    const claim: unknown = JSON.parse(raw)
    return (
      typeof claim === 'object' &&
      claim !== null &&
      'url' in claim &&
      'at' in claim &&
      claim.url === url &&
      typeof claim.at === 'number' &&
      now >= claim.at &&
      now - claim.at < RECOVERY_WINDOW_MS
    )
  } catch {
    return false
  }
}

/** 同一地址在一分钟内最多自动刷新一次；存储不可用时交由用户手动重试。 */
export function claimChunkRecovery(
  storage: RecoveryStorage | undefined,
  url: string,
  now = Date.now()
): boolean {
  if (!storage) return false

  try {
    if (isRecentClaim(storage.getItem(RECOVERY_KEY), url, now)) return false

    storage.setItem(RECOVERY_KEY, JSON.stringify({ url, at: now }))
    return true
  } catch {
    return false
  }
}

/** 仅识别动态模块加载失败，业务异常不得触发自动刷新。 */
export function isChunkLoadError(error: unknown): boolean {
  return (
    error instanceof Error &&
    /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Unable to preload CSS|Loading chunk|ChunkLoadError/i.test(
      error.message
    )
  )
}
