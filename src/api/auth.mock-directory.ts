/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-10-03
 * @FilePath: \Robot_Admin\src\api\auth.mock-directory.ts
 * @Description: 演示账号的公司归属目录，仅供前端 Mock 使用
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */

import type { AuthContext } from './auth.contract'

export type MockCompanyRole =
  'platform-admin' | 'operations-manager' | 'auditor'
export interface MockCompanyMembership {
  contextId: string
  isPrimary: boolean
  roleId: MockCompanyRole
  departmentId?: string | null
  enabled?: boolean
  revision?: number
}
export interface MockDirectoryUser {
  username: string
  enabled: boolean
  memberships: MockCompanyMembership[]
}

const STORAGE_KEY = 'robot-admin:mock-enterprise-directory:v2'
const LEGACY_STORAGE_KEY = 'robot-admin:mock-enterprise-directory:v1'
const LEGACY_CONTEXT_IDS: Record<string, string> = {
  'starlab-shanghai': 'demo-hq',
  'starlab-suzhou': 'demo-ops',
  'northstar-hangzhou': 'demo-plant',
}

// v2 曾使用机构名作标识。仅在迁移本地模拟数据时匹配长度和 FNV-1a 校验值，
// 避免把旧机构名继续带入发布产物。所属公司和角色仍由模拟目录独立核对。
const V2_CONTEXT_IDS = new Map([
  ['15:757510632', 'demo-hq'],
  ['12:2924767869', 'demo-ops'],
  ['12:3844543097', 'demo-plant'],
])

/** 将本地旧标识转换为当前公司 ID，未知标识交由目录校验拒绝。 */
export function resolveMockContextId(id: string): string {
  if (typeof id !== 'string' || id.startsWith('demo-')) return id
  if (Object.prototype.hasOwnProperty.call(LEGACY_CONTEXT_IDS, id))
    return LEGACY_CONTEXT_IDS[id]
  let hash = 2166136261
  for (const char of id) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619)
  return V2_CONTEXT_IDS.get(`${id.length}:${hash >>> 0}`) ?? id
}

const COMPANY_CATALOG = [
  {
    id: 'demo-hq',
    tenantId: 'demo-tech',
    tenantName: '小金科技',
    companyId: 'hq',
    companyName: '小金科技（总部）',
  },
  {
    id: 'demo-ops',
    tenantId: 'demo-tech',
    tenantName: '小金科技',
    companyId: 'ops',
    companyName: '小金科技（运营中心）',
  },
  {
    id: 'demo-plant',
    tenantId: 'demo-industry',
    tenantName: '小金智造',
    companyId: 'plant',
    companyName: '小金智造',
  },
] as const

const ROLE_NAMES: Record<MockCompanyRole, string> = {
  'platform-admin': '企业管理员',
  'operations-manager': '运营经理',
  auditor: '只读审计',
}

const seedUsers: MockDirectoryUser[] = [
  {
    username: 'CHENY',
    enabled: true,
    memberships: [
      {
        contextId: 'demo-hq',
        isPrimary: true,
        roleId: 'platform-admin',
      },
      {
        contextId: 'demo-ops',
        isPrimary: false,
        roleId: 'operations-manager',
      },
      { contextId: 'demo-plant', isPrimary: false, roleId: 'auditor' },
    ],
  },
  {
    username: 'STAFF',
    enabled: true,
    memberships: [
      { contextId: 'demo-plant', isPrimary: true, roleId: 'auditor' },
    ],
  },
  {
    username: 'admin',
    enabled: true,
    memberships: [
      {
        contextId: 'demo-hq',
        isPrimary: true,
        roleId: 'platform-admin',
      },
    ],
  },
  {
    username: 'zhangsan',
    enabled: true,
    memberships: [
      {
        contextId: 'demo-hq',
        isPrimary: true,
        roleId: 'operations-manager',
      },
      {
        contextId: 'demo-ops',
        isPrimary: false,
        roleId: 'operations-manager',
      },
    ],
  },
  {
    username: 'lisi',
    enabled: false,
    memberships: [
      {
        contextId: 'demo-hq',
        isPrimary: true,
        roleId: 'operations-manager',
      },
    ],
  },
  {
    username: 'wangwu',
    enabled: true,
    memberships: [
      { contextId: 'demo-plant', isPrimary: true, roleId: 'auditor' },
    ],
  },
  {
    username: 'customer001',
    enabled: true,
    memberships: [
      { contextId: 'demo-plant', isPrimary: true, roleId: 'auditor' },
    ],
  },
]

const cloneUser = (user: MockDirectoryUser): MockDirectoryUser => ({
  ...user,
  memberships: user.memberships.map(item => ({ ...item })),
})
const isRole = (value: unknown): value is MockCompanyRole =>
  typeof value === 'string' &&
  Object.prototype.hasOwnProperty.call(ROLE_NAMES, value)
const isValidUser = (value: unknown): value is MockDirectoryUser => {
  if (!value || typeof value !== 'object') return false
  const user = value as Partial<MockDirectoryUser>
  return (
    typeof user.username === 'string' &&
    typeof user.enabled === 'boolean' &&
    Array.isArray(user.memberships) &&
    user.memberships.every(
      item =>
        typeof item?.contextId === 'string' &&
        COMPANY_CATALOG.some(company => company.id === item.contextId) &&
        typeof item.isPrimary === 'boolean' &&
        isRole(item.roleId)
    )
  )
}

/** 旧版演示目录只迁移公司 ID，保留用户的主/兼任及角色选择。 */
const parseStoredUsers = (raw: string | null): MockDirectoryUser[] | null => {
  if (!raw) return null
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return null
  }
  if (!Array.isArray(parsed)) return null
  const migrated = parsed.map(value => {
    if (!value || typeof value !== 'object') return value
    const user = value as Partial<MockDirectoryUser>
    return {
      ...user,
      memberships: Array.isArray(user.memberships)
        ? user.memberships.map(item => ({
            ...item,
            contextId: resolveMockContextId(item?.contextId),
          }))
        : user.memberships,
    }
  })
  return migrated.every(isValidUser) ? migrated.map(cloneUser) : null
}

/** 仅此模块读写演示目录；真实权限与用户归属必须来自服务端。 */
const readDirectory = (): MockDirectoryUser[] => {
  if (typeof localStorage === 'undefined') return seedUsers.map(cloneUser)
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const users =
      parseStoredUsers(raw) ??
      parseStoredUsers(localStorage.getItem(LEGACY_STORAGE_KEY))
    if (!users) return seedUsers.map(cloneUser)
    const updated = JSON.stringify(users)
    if (updated !== raw) {
      try {
        localStorage.setItem(STORAGE_KEY, updated)
      } catch {
        // 私密浏览等场景可能禁止写入，仍保留本次读取到的旧目录。
      }
    }
    return users
  } catch {
    return seedUsers.map(cloneUser)
  }
}

const writeDirectory = (users: MockDirectoryUser[]) => {
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(users))
  }
}

export const getMockCompanies = () =>
  COMPANY_CATALOG.map(company => ({ ...company }))
export const getMockCompanyRoles = () =>
  Object.entries(ROLE_NAMES).map(([id, name]) => ({
    id: id as MockCompanyRole,
    name,
  }))
export const getMockDirectoryUser = (
  username: string
): MockDirectoryUser | null =>
  readDirectory().find(
    user => user.username.toLowerCase() === username.trim().toLowerCase()
  ) ?? null

export const validateMockMemberships = (
  memberships: MockCompanyMembership[]
): void => {
  if (!memberships.length) throw new Error('请至少关联一个公司')
  if (memberships.filter(item => item.isPrimary).length !== 1)
    throw new Error('必须且只能设置一个主公司')
  if (
    new Set(memberships.map(item => item.contextId)).size !== memberships.length
  )
    throw new Error('同一公司不可重复关联')
  if (
    memberships.some(
      item =>
        !COMPANY_CATALOG.some(company => company.id === item.contextId) ||
        !isRole(item.roleId)
    )
  )
    throw new Error('公司或公司内角色无效')
}

export const upsertMockDirectoryUser = (user: MockDirectoryUser): void => {
  validateMockMemberships(user.memberships)
  const users = readDirectory()
  const index = users.findIndex(
    item => item.username.toLowerCase() === user.username.toLowerCase()
  )
  if (index >= 0) users[index] = cloneUser(user)
  else users.push(cloneUser(user))
  writeDirectory(users)
}

export const removeMockDirectoryUser = (username: string): void => {
  writeDirectory(
    readDirectory().filter(
      user => user.username.toLowerCase() !== username.toLowerCase()
    )
  )
}

const buildContexts = (user?: MockDirectoryUser | null): AuthContext[] => {
  if (!user?.enabled) return []
  const contexts = user.memberships
    .filter(membership => membership.enabled !== false)
    .flatMap(membership => {
      const company = COMPANY_CATALOG.find(
        item => item.id === membership.contextId
      )
      if (!company) return []
      return [
        {
          ...company,
          isPrimary: membership.isPrimary,
          roles: [
            { id: membership.roleId, name: ROLE_NAMES[membership.roleId] },
          ],
        },
      ]
    })
  // 默认只由有效清单派生，不改存储主公司；显式选择和已认证上下文仍按 ID 校验。
  if (contexts.length && !contexts.some(context => context.isPrimary)) {
    const fallback = [...contexts].sort((left, right) =>
      left.id.localeCompare(right.id)
    )[0]
    return contexts.map(context => ({
      ...context,
      isPrimary: context.id === fallback.id,
    }))
  }
  return contexts
}

export const getMockAuthContexts = (username: string) =>
  buildContexts(getMockDirectoryUser(username))

/** 登录前的演示卡片只取公开样例，避免读取本机修改过的成员关系。 */
export const getMockAdminExample = () =>
  buildContexts(seedUsers.find(user => user.username === 'CHENY'))
