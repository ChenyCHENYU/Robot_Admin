/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-10-15
 * @Description: 认证基础页面、旧目录兼容及静态覆盖拒绝的真实VueRouter合同
 * Copyright (c) 2026 by CHENY, All Rights Reserved.
 */
import { expect, test } from 'bun:test'
import { createMemoryHistory, createRouter } from 'vue-router'
import {
  collectStaticRouteIdentities,
  getAuthorizedLandingPath,
  validateDynamicRouteIdentities,
} from '../src/router/d_routeRecords'
import {
  isAuthenticatedAccountPath,
  publicRoutes,
  staticRoutes,
  withoutLegacyAccountMenus,
} from '../src/router/staticRoutes'

test('静态自助页真实匹配嵌套Layout，保留Navbar名称且不加入公共免登集合', () => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: staticRoutes,
  })
  for (const [path, name, title] of [
    ['/account/messages', 'account-messages', '消息中心'],
    ['/account/profile', 'account-profile', '个人中心'],
    ['/account/security', 'account-security', '安全设置'],
    ['/account/activity-log', 'account-activity-log', '操作日志'],
  ]) {
    const route = router.resolve(path)
    expect(route.name).toBe(name)
    expect(router.resolve({ name }).path).toBe(path)
    expect(route.matched).toHaveLength(2)
    expect(route.meta).toEqual({
      title,
      hidden: true,
      keepAlive: false,
      isLayout: false,
    })
    expect(typeof route.matched[1].components?.default).toBe('function')
    expect(isAuthenticatedAccountPath(path)).toBe(true)
    expect(
      publicRoutes.some(record => record.name === name || record.path === path)
    ).toBe(false)
  }
  expect(isAuthenticatedAccountPath('/Account/Profile/')).toBe(true)
  expect(isAuthenticatedAccountPath('/account/profile/other')).toBe(false)
  expect(isAuthenticatedAccountPath('/sys-manage/permission-manage')).toBe(
    false
  )
  expect(getAuthorizedLandingPath([])).toBe('/401')
})
test('只适配完全匹配的旧自助页，输入快照不修改且错误组件/身份拒绝', () => {
  const legacy = [
    {
      path: '/account',
      name: 'account',
      component: 'layout',
      children: [
        {
          path: '/Account/Messages',
          name: 'account-messages',
          component: '/account/messages/index',
        },
        {
          path: 'profile',
          name: 'account-profile',
          component: '/account/profile/index',
        },
        {
          path: 'security',
          name: 'robot-menu:legacy-security',
          component: 'account/security/index',
        },
        {
          path: 'activity-log',
          name: 'account-activity-log',
          component: '/account/activity-log/index',
        },
      ],
    },
  ]
  expect(withoutLegacyAccountMenus(legacy)).toEqual([])
  expect(legacy[0].children).toHaveLength(4)
  expect(() =>
    withoutLegacyAccountMenus([
      {
        path: '/account/profile',
        name: 'robot-menu:forged',
        component: '/sys-manage/user-manage/index',
      },
    ])
  ).toThrow('组件冲突')
  expect(() =>
    withoutLegacyAccountMenus([
      {
        path: '/account/profile',
        name: 'login',
        component: '/account/profile/index',
      },
    ])
  ).toThrow('身份')
})
test('静态父子身份均保留，动态移除不会删除自助页或授予业务权限', () => {
  const reserved = collectStaticRouteIdentities(staticRoutes)
  const router = createRouter({
    history: createMemoryHistory(),
    routes: staticRoutes,
  })
  const remove = router.addRoute({
    path: '/business',
    name: 'robot-menu:business',
    component: {},
  })
  expect(router.hasRoute('robot-menu:business')).toBe(true)
  remove()
  expect(router.hasRoute('robot-menu:business')).toBe(false)
  expect(router.resolve('/account/profile').name).toBe('account-profile')
  expect(() =>
    validateDynamicRouteIdentities(
      [{ path: '/other', name: 'account-security', component: '/home/index' }],
      reserved.names,
      reserved.paths
    )
  ).toThrow('身份')
  expect(() =>
    validateDynamicRouteIdentities(
      [
        {
          path: '/Account/Profile',
          name: 'robot-menu:override',
          component: '/home/index',
        },
      ],
      reserved.names,
      reserved.paths
    )
  ).toThrow('静态路由')
})
