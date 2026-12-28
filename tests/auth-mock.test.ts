/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-08-09
 * @FilePath: \Robot_Admin\tests\auth-mock.test.ts
 * @Description: 认证模式与 Mock 闭环单元测试
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */

import { describe, expect, test } from 'bun:test'
import {
  activateMockAuthContext,
  createMockLoginResponse,
  createMockRefreshResponse,
  getMockAuthContexts,
  getLoginCompaniesMockApi,
  isMockRouteAllowed,
  switchMockAuthContext,
} from '../src/api/auth.mock'
import {
  getPrimaryAuthContext,
  resolveAuthMode,
  resolveLoginAuthContext,
} from '../src/api/auth.contract'
import { validateMockMemberships } from '../src/api/auth.mock-directory'

describe('认证模式', () => {
  test('非生产环境缺省回退到 mock', () => {
    expect(resolveAuthMode()).toBe('mock')
    expect(resolveAuthMode('staging')).toBe('mock')
    expect(resolveAuthMode('remote')).toBe('remote')
  })

  test('生产环境缺省走远端且拒绝 mock', () => {
    expect(resolveAuthMode(undefined, 'production')).toBe('remote')
    expect(() => resolveAuthMode('mock', 'production')).toThrow('禁止')
  })

  test('公开演示生产配置允许显式 Mock', () => {
    expect(resolveAuthMode('mock', 'production', 'demo')).toBe('mock')
    expect(resolveAuthMode(undefined, 'production', 'demo')).toBe('mock')
  })
})

describe('认证 Mock 闭环', () => {
  test('身份验证阶段仅返回选择凭据，不提前签发访问令牌', async () => {
    const response = await createMockLoginResponse({
      username: 'CHENY',
      password: 'robot-admin',
    })

    expect(response.code).toBe('0')
    expect(response.data.token).toBe('')
    expect(response.data.refreshToken).toBe('')
    expect(response.data.loginTicket).toStartWith('mock-ticket.')
    expect(response.data.user.username).toBe('CHENY')
    expect(response.data.token).not.toContain('robot-admin')
  })

  test('缺少登录凭据时返回明确错误', () => {
    expect(() =>
      createMockLoginResponse({ username: '', password: '' })
    ).toThrow('请输入用户名和密码')
  })

  test.each([
    null,
    { username: 123, password: 'demo' },
    { username: 'CHENY', password: 123 },
  ])('登录和公司查询对异常凭据返回业务错误 %#', async request => {
    // @ts-expect-error 模拟运行时收到不符合接口声明的请求
    expect(() => createMockLoginResponse(request)).toThrow('请输入用户名和密码')
    // @ts-expect-error 同样校验公司发现入口
    await expect(getLoginCompaniesMockApi(request)).rejects.toThrow(
      '账号或密码错误'
    )
  })

  test('公司激活和切换拒绝异常参数', () => {
    // @ts-expect-error 运行时可能收到空请求
    expect(() => activateMockAuthContext(null)).toThrow('登录验证已过期')
    const token = 'mock-refresh.demo-hq.test'
    // @ts-expect-error 账号必须是字符串
    expect(() => switchMockAuthContext(null, token, 'demo-ops')).toThrow(
      '当前会话无效'
    )
  })

  test('刷新和切换公司均拒绝可转换成令牌的数组', () => {
    const invalid = ['mock-refresh.demo-hq.test']
    // @ts-expect-error 数组不应隐式转换成合法令牌
    expect(() => createMockRefreshResponse(invalid)).toThrow(
      'Mock refresh token 无效或已过期'
    )
    // @ts-expect-error 模拟非字符串令牌
    expect(() => switchMockAuthContext('CHENY', invalid, 'demo-ops')).toThrow(
      '当前会话无效'
    )
  })

  test('缺少 randomUUID 时仍能在原公司刷新会话', () => {
    const original = Object.getOwnPropertyDescriptor(crypto, 'randomUUID')
    try {
      Object.defineProperty(crypto, 'randomUUID', {
        configurable: true,
        value: undefined,
      })
      const { data } = createMockLoginResponse({
        username: 'CHENY',
        password: 'demo',
        contextId: 'demo-hq',
      })
      const refreshed = createMockRefreshResponse(data.refreshToken ?? '')
      expect(refreshed.data.token).toStartWith('mock-access.demo-hq.')
      const switched = switchMockAuthContext(
        'CHENY',
        refreshed.data.refreshToken ?? '',
        'demo-ops'
      )
      expect(switched.data.token).toStartWith('mock-access.demo-ops.')
    } finally {
      if (original) Object.defineProperty(crypto, 'randomUUID', original)
      else Reflect.deleteProperty(crypto, 'randomUUID')
    }
  })

  test('刷新令牌可轮换且拒绝非法令牌', async () => {
    const login = await createMockLoginResponse({
      username: 'CHENY',
      password: 'robot-admin',
    })
    const session = activateMockAuthContext({
      loginTicket: login.data.loginTicket as string,
      contextId: 'demo-hq',
    })
    const refreshed = await createMockRefreshResponse(
      session.data.refreshToken as string
    )

    expect(refreshed.data.token).toStartWith('mock-access.')
    expect(refreshed.data.refreshToken).toStartWith('mock-refresh.')
    expect(refreshed.data.refreshToken).not.toBe(session.data.refreshToken)
    expect(() => createMockRefreshResponse('invalid')).toThrow(
      'Mock refresh token 无效或已过期'
    )
  })

  test('演示账号获得跨租户公司清单，只有激活后才得到上下文令牌', () => {
    const identity = createMockLoginResponse({
      username: 'CHENY',
      password: '123456',
    })
    expect(identity.data.availableContexts).toHaveLength(3)
    expect(
      getPrimaryAuthContext(identity.data.availableContexts ?? []).id
    ).toBe('demo-hq')
    expect(identity.data.activeContext).toBeUndefined()

    const session = activateMockAuthContext({
      loginTicket: identity.data.loginTicket as string,
      contextId: 'demo-ops',
    })
    expect(session.data.token).toStartWith('mock-access.demo-ops.')
    expect(session.data.activeContext?.roles[0].id).toBe('operations-manager')
    expect(() =>
      activateMockAuthContext({
        loginTicket: identity.data.loginTicket as string,
        contextId: 'demo-hq',
      })
    ).toThrow('已过期')
  })

  test('无成员关系与越权公司不能激活，切换只允许本人公司', () => {
    expect(getMockAuthContexts('NOACCESS')).toEqual([])
    const identity = createMockLoginResponse({
      username: 'STAFF',
      password: 'demo',
    })
    expect(identity.data.availableContexts).toHaveLength(1)
    expect(identity.data.activeContext?.id).toBe('demo-plant')
    expect(identity.data.loginTicket).toBeUndefined()
    const session = identity
    expect(() =>
      switchMockAuthContext(
        'STAFF',
        session.data.refreshToken as string,
        'demo-hq'
      )
    ).toThrow('无权进入')
  })

  test('主公司必须唯一，公司归属不可重复', () => {
    const contexts = getMockAuthContexts('CHENY')
    expect(() => getPrimaryAuthContext([])).toThrow('未关联公司')
    expect(() =>
      getPrimaryAuthContext(
        contexts.map(item => ({ ...item, isPrimary: false }))
      )
    ).toThrow('主公司配置异常')
    expect(() =>
      getPrimaryAuthContext(
        contexts.map(item => ({ ...item, isPrimary: true }))
      )
    ).toThrow('主公司配置异常')
    expect(() =>
      validateMockMemberships([
        {
          contextId: 'demo-hq',
          isPrimary: true,
          roleId: 'platform-admin',
        },
        { contextId: 'demo-hq', isPrimary: false, roleId: 'auditor' },
      ])
    ).toThrow('不可重复')
  })

  test('角色菜单与刷新令牌保持当前公司边界', () => {
    const contexts = getMockAuthContexts('CHENY')
    expect(isMockRouteAllowed(contexts[0], '/sys-manage')).toBe(true)
    expect(isMockRouteAllowed(contexts[1], '/sys-manage')).toBe(false)
    expect(isMockRouteAllowed(contexts[2], '/demo')).toBe(false)
    expect(isMockRouteAllowed(contexts[2], '/dashboard')).toBe(true)
    expect(isMockRouteAllowed(null, '/sys-manage')).toBe(false)

    const switched = switchMockAuthContext(
      'CHENY',
      'mock-refresh.demo-hq.test',
      'demo-plant'
    )
    const refreshed = createMockRefreshResponse(
      switched.data.refreshToken as string
    )
    expect(refreshed.data.token).toStartWith('mock-access.demo-plant.')
  })
})

test('凭据公司发现不返回角色与令牌，登录后重新校验所选公司', async () => {
  const response = await getLoginCompaniesMockApi({
    username: ' CHENY ',
    password: 'demo',
  })
  expect(response.data.companies).toHaveLength(3)
  expect(Object.keys(response.data.companies[0]).sort()).toEqual([
    'companyName',
    'id',
    'isPrimary',
    'tenantName',
  ])
  expect(
    (await getLoginCompaniesMockApi({ username: 'NOACCESS', password: 'demo' }))
      .data.companies
  ).toEqual([])
  const contexts = getMockAuthContexts('CHENY')
  expect(resolveLoginAuthContext(contexts, 'demo-ops').roles[0].id).toBe(
    'operations-manager'
  )
  expect(resolveLoginAuthContext(contexts).id).toBe('demo-hq')
  expect(() => resolveLoginAuthContext(contexts, 'removed-company')).toThrow(
    '所选公司已不可用'
  )
  expect(() =>
    resolveLoginAuthContext(
      contexts.filter(item => item.id !== 'demo-ops'),
      'demo-ops'
    )
  ).toThrow('所选公司已不可用')
})

test('发现公司必须先具备账号密码，无公司正式登录拒绝供给会话', async () => {
  await expect(
    getLoginCompaniesMockApi({ username: 'CHENY', password: '' })
  ).rejects.toThrow('账号或密码错误')
  await expect(
    getLoginCompaniesMockApi({ username: '', password: 'demo' })
  ).rejects.toThrow('账号或密码错误')
  expect(() =>
    createMockLoginResponse({ username: 'NOACCESS', password: 'demo' })
  ).toThrow('未关联')
})
