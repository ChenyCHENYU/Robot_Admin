/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2025-04-27 22:11:48
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2026-12-07 16:24:38
 * @FilePath: \Robot_Admin\src\router\staticRoutes.ts
 * @Description: 公开入口、账户静态路由及登录布局预热
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import type { RouteRecordRaw } from 'vue-router'
import type { DynamicRoute } from './dynamicRouter'
import { previewRoutes } from './previewRouter'
import { joinRoutePath, normalizeAbsoluteRoutePath } from './d_routeRecords'

const hiddenPageMeta = {
  icon: '',
  hidden: true,
  full: false,
  affix: false,
  keepAlive: false,
}

export const publicRoutes: RouteRecordRaw[] = [
  // 组件预览路由（免登录，文档站 iframe 嵌入用）
  previewRoutes,
  // 旧收藏仅重定向，目标页面仍经过登录和动态菜单权限校验。
  {
    path: '/production-sales/replica-demo/:rest(.*)*',
    redirect: to => to.path.replace('/replica-demo', '/manufacturing'),
  },
  {
    path: '/login',
    name: 'login',
    component: () => import('_views/login/index.vue'),
    meta: { ...hiddenPageMeta, title: '登录' },
  },
  {
    path: '/401',
    name: '401',
    component: () => import('_views/error-page/401.vue'),
    meta: { ...hiddenPageMeta, title: '无权限' },
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'NotFound',
    component: () => import('_views/error-page/404.vue'),
    meta: { ...hiddenPageMeta, title: '404' },
  },
]

/** 后台布局供账户、动态菜单的布局记录和认证预热共用。 */
export const loadAuthenticatedLayout = () =>
  import('@/components/global/C_Layout/index.vue')

const ACCOUNT_PATH = '/account'
const SELF_PAGES = [
  {
    path: 'messages',
    name: 'account-messages',
    title: '消息中心',
    component: () => import('@/views/account/messages/index.vue'),
  },
  {
    path: 'profile',
    name: 'account-profile',
    title: '个人中心',
    component: () => import('@/views/account/profile/index.vue'),
  },
  {
    path: 'security',
    name: 'account-security',
    title: '安全设置',
    component: () => import('@/views/account/security/index.vue'),
  },
  {
    path: 'activity-log',
    name: 'account-activity-log',
    title: '操作日志',
    component: () => import('@/views/account/activity-log/index.vue'),
  },
] as const

const findSelfPage = (path: string) => {
  const normalized = normalizeAbsoluteRoutePath(path).toLowerCase()
  return SELF_PAGES.find(page => `${ACCOUNT_PATH}/${page.path}` === normalized)
}

/** 仅识别明确的自助路径；认证仍由导航守卫先校验有效会话。 */
export const isAuthenticatedAccountPath = (path: string): boolean =>
  findSelfPage(path) !== undefined

/** 静态基础页不缓存个人数据，布局generation变化会销毁上一公司页面。 */
const accountRoute: RouteRecordRaw = {
  path: ACCOUNT_PATH,
  name: 'authenticated-account',
  redirect: `${ACCOUNT_PATH}/profile`,
  component: loadAuthenticatedLayout,
  meta: { title: '账户中心', hidden: true, keepAlive: false, isLayout: true },
  children: SELF_PAGES.map(({ title, ...page }) => ({
    ...page,
    meta: { title, hidden: true, keepAlive: false, isLayout: false },
  })),
}

/** 启动注册和动态菜单身份校验共用同一份静态路由。 */
export const staticRoutes: RouteRecordRaw[] = [...publicRoutes, accountRoute]

/** 完全匹配的旧自助节点才可去重；其他基础身份或组件覆盖不得吞掉。 */
const assertLegacySelfPage = (
  node: DynamicRoute,
  self: (typeof SELF_PAGES)[number]
) => {
  const component = node.component?.replace(/^\//, '')
  if (
    component !== `account/${self.path}/index` ||
    !(node.name === self.name || node.name?.startsWith('robot-menu:'))
  )
    throw new Error('账户基础路由与菜单身份或组件冲突')
}

/** 旧账户目录移除全部自助子页后没有业务内容，不再注册重复容器。 */
const isEmptyLegacyAccountGroup = (
  node: DynamicRoute,
  path: string,
  children?: DynamicRoute[]
) =>
  path.toLowerCase() === ACCOUNT_PATH &&
  node.component === 'layout' &&
  Boolean(node.children?.length) &&
  !children?.length

/** 兼容旧菜单中完全匹配的自助页；其他账户路径/组件覆盖明确拒绝。 */
export const withoutLegacyAccountMenus = (
  routes: DynamicRoute[],
  parent = ''
): DynamicRoute[] =>
  routes.flatMap(node => {
    const path = joinRoutePath(parent, node.path)
    const self = findSelfPage(path)
    if (self) {
      assertLegacySelfPage(node, self)
      return []
    }
    const children = node.children
      ? withoutLegacyAccountMenus(node.children, path)
      : undefined
    if (isEmptyLegacyAccountGroup(node, path, children)) return []
    return [{ ...node, ...(children ? { children } : {}) }]
  })
