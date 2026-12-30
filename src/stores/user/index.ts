import { robotBrand } from '@/robot-brand'
/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2025-05-23 15:09:59
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2026-03-10
 * @FilePath: \Robot_Admin\src\stores\user\index.ts
 * @Description: 用户状态管理 — 登录状态、用户信息、安全退出
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import { defineStore } from 'pinia'
import { TOKEN, TIME_STAMP, REFRESH_TOKEN, TOKEN_EXPIRES_IN } from '@/constant'
import router from '@/router'
import { notification } from '@/plugins/discrete'
import { s_permissionStore } from '@/stores/permission'
import type { AuthContext } from '@/api/auth.contract'
import { getSafeRequestDiagnostic } from '@/utils/d_request'
import { notifyLogout } from '@/utils/d_authNotification'

interface UserInfo {
  username?: string
  id?: string
  displayName?: string
  role?: string
  email?: string
  [key: string]: unknown
}

/** 读取持久化上下文时只接受完整的展示结构，损坏缓存直接失效。 */
const isAuthContext = (value: unknown): value is AuthContext => {
  if (!value || typeof value !== 'object') return false
  const context = value as Partial<AuthContext>
  return (
    typeof context.id === 'string' &&
    typeof context.tenantId === 'string' &&
    typeof context.tenantName === 'string' &&
    typeof context.companyId === 'string' &&
    typeof context.companyName === 'string' &&
    typeof context.isPrimary === 'boolean' &&
    Array.isArray(context.roles) &&
    context.roles.every(
      role =>
        role !== null &&
        typeof role === 'object' &&
        typeof role.id === 'string' &&
        typeof role.name === 'string'
    )
  )
}

const USER_INFO_KEY = 'userInfo'
const AUTH_CONTEXTS_KEY = 'authContexts'
const ACTIVE_AUTH_CONTEXT_KEY = 'activeAuthContext'
const AUTH_STORAGE_KEYS = [
  TOKEN,
  REFRESH_TOKEN,
  TOKEN_EXPIRES_IN,
  TIME_STAMP,
  USER_INFO_KEY,
  AUTH_CONTEXTS_KEY,
  ACTIVE_AUTH_CONTEXT_KEY,
] as const

/** 安全反序列化存储值 */
function parseStorageValue<T>(raw: string | null, fallback: T): T {
  if (raw === null) return fallback
  try {
    return JSON.parse(raw) as T
  } catch {
    return raw as unknown as T
  }
}

/**
 * 读取持久化凭据，并兼容迁移事故版本写入 sessionStorage 的认证信息。
 */
function readAuthStorage<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback
  const persistedValue = localStorage.getItem(key)
  const sessionValue = sessionStorage.getItem(key)
  if (persistedValue !== null) {
    if (sessionValue !== null) sessionStorage.removeItem(key)
    return parseStorageValue(persistedValue, fallback)
  }
  if (sessionValue === null) return fallback
  localStorage.setItem(key, sessionValue)
  sessionStorage.removeItem(key)
  return parseStorageValue(sessionValue, fallback)
}

/** 清除禁止持久化的密码字段 */
export function sanitizeUserInfo(userInfo: UserInfo): UserInfo {
  const sanitized = { ...userInfo }
  delete sanitized.password
  delete sanitized.confirmPassword
  return sanitized
}

/** 写入跨标签页和浏览器重启均可恢复的认证状态。 */
function writeAuthStorage(key: string, value: unknown): void {
  if (typeof window === 'undefined') return
  sessionStorage.removeItem(key)
  if (value === '' || value === 0 || value === undefined) {
    localStorage.removeItem(key)
    return
  }
  localStorage.setItem(key, JSON.stringify(value))
}

/** 读取并立即覆盖清洗后的用户信息，确保迁移数据中不残留密码。 */
function readSanitizedUserInfo(): UserInfo {
  const sanitized = sanitizeUserInfo(
    readAuthStorage<UserInfo>(USER_INFO_KEY, {})
  )
  writeAuthStorage(USER_INFO_KEY, sanitized)
  return sanitized
}

export const s_userStore = defineStore('user', {
  state: () => {
    const storedContexts = readAuthStorage<unknown>(AUTH_CONTEXTS_KEY, [])
    const availableContexts = Array.isArray(storedContexts)
      ? storedContexts.filter(isAuthContext)
      : []
    const storedActiveContext = readAuthStorage<unknown>(
      ACTIVE_AUTH_CONTEXT_KEY,
      null
    )
    const activeContext =
      availableContexts.find(
        item =>
          isAuthContext(storedActiveContext) &&
          item.id === storedActiveContext.id
      ) ?? null

    return {
      /** 只在会话作废时递增，正常续期不改变当前身份。 */
      sessionGeneration: 0,
      token: readAuthStorage<string>(TOKEN, ''),
      refreshToken: readAuthStorage<string>(REFRESH_TOKEN, ''),
      tokenExpiresAt: readAuthStorage<number>(TOKEN_EXPIRES_IN, 0),
      userInfo: readSanitizedUserInfo(),
      availableContexts,
      activeContext,
    }
  },

  getters: {
    hasUserInfo: state => Object.keys(state.userInfo).length > 0,
  },

  actions: {
    /** 导航等延迟操作按登录会话、账号和公司判定归属，允许同一会话轮换凭据。 */
    captureSession() {
      const { sessionGeneration, userInfo, activeContext } = this
      const account = userInfo.id ?? userInfo.username
      const contextId = activeContext?.id
      return () =>
        !!this.token &&
        sessionGeneration === this.sessionGeneration &&
        account === (this.userInfo.id ?? this.userInfo.username) &&
        contextId === this.activeContext?.id
    },

    setToken(token: string) {
      this.token = token
      writeAuthStorage(TOKEN, token)
    },

    setRefreshToken(refreshToken: string) {
      this.refreshToken = refreshToken
      writeAuthStorage(REFRESH_TOKEN, refreshToken)
    },

    setTokenExpiresAt(expiresIn: number) {
      const expiresAt = Date.now() + expiresIn * 1000
      this.tokenExpiresAt = expiresAt
      writeAuthStorage(TOKEN_EXPIRES_IN, expiresAt)
    },

    /** 判断 token 是否即将过期（提前 5 分钟） */
    isTokenExpiringSoon(): boolean {
      if (!this.tokenExpiresAt) return false
      return Date.now() > this.tokenExpiresAt - 5 * 60 * 1000
    },

    setUserInfo(userInfo: UserInfo) {
      const sanitized = sanitizeUserInfo(userInfo)
      this.userInfo = sanitized
      writeAuthStorage(USER_INFO_KEY, sanitized)
    },

    /** 同步已授权公司清单与当前工作上下文；不在清单中的上下文拒绝激活。 */
    setAuthContexts(contexts: AuthContext[], activeContext: AuthContext) {
      const selected = contexts.find(item => item.id === activeContext.id)
      if (!selected) throw new Error('当前公司不在授权范围内')
      this.availableContexts = contexts
      this.activeContext = selected
      writeAuthStorage(AUTH_CONTEXTS_KEY, contexts)
      writeAuthStorage(ACTIVE_AUTH_CONTEXT_KEY, selected)
    },

    /** 同步清除内存、会话存储和历史本地存储中的认证数据 */
    clearSession() {
      this.sessionGeneration++
      this.token = ''
      this.refreshToken = ''
      this.tokenExpiresAt = 0
      this.userInfo = {}
      this.availableContexts = []
      this.activeContext = null
      s_permissionStore().resetPermissions()

      if (typeof window === 'undefined') return
      for (const key of AUTH_STORAGE_KEYS) {
        sessionStorage.removeItem(key)
        localStorage.removeItem(key)
      }
      localStorage.removeItem('__tags_view_list__')
    },

    async logout(isExpired = false) {
      const displayName =
        this.userInfo.displayName || this.userInfo.username || ''
      try {
        // 1. 清除用户状态
        this.clearSession()

        // 2. 重置页面标题
        document.title = robotBrand.title

        // 3. 清理动态路由和权限快照（保留主题、语言等用户偏好）
        const { clearExistingRoutes } = await import('@/router/dynamicRouter')
        if (this.token) return
        clearExistingRoutes()

        // 4. 跳转登录页
        await router.replace('/login')
        if (this.token) return

        // 5. 根据退出原因显示不同提示
        notifyLogout(displayName, isExpired)
      } catch (error) {
        console.error('退出登录请求未完成:', getSafeRequestDiagnostic(error))
        if (!this.token) router.replace('/login')
      }
    },

    handleLoginSuccess(
      token: string,
      refreshToken?: string,
      expiresIn?: number
    ) {
      this.setToken(token)
      this.setRefreshToken(refreshToken || '')
      if (expiresIn && expiresIn > 0) this.setTokenExpiresAt(expiresIn)
      else {
        this.tokenExpiresAt = 0
        writeAuthStorage(TOKEN_EXPIRES_IN, 0)
      }
    },

    handleLoginError(error: unknown) {
      notification.error({
        content: `登录失败: ${error instanceof Error ? error.message : String(error) || '检查错误'}`,
        duration: 3000,
      })
    },
  },
})
