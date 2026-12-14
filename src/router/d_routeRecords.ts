/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-07 16:26:19
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2026-12-07 16:26:19
 * @FilePath: \Robot_Admin\src\router\d_routeRecords.ts
 * @Description: 路由路径解析、身份校验、匹配记录比较与授权落地页
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import type { RouteLocationNormalized, RouteRecordRaw } from 'vue-router'
import type { DynamicRoute } from './dynamicRouter'

export interface RoutePathNode {
  path: string
  children?: RoutePathNode[]
}

/**
 * @description 将路径规范化为无重复斜杠的绝对路径。
 * @param path 原始路径
 * @returns 绝对路径
 */
export const normalizeAbsoluteRoutePath = (path: string): string => {
  const normalized = `/${path}`.replace(/\/{2,}/g, '/')
  return normalized.length > 1 ? normalized.replace(/\/$/, '') : normalized
}

/**
 * @description 基于父路径解析子路径；绝对子路径保持其绝对语义。
 * @param parentPath 父级绝对路径
 * @param path 当前路由路径
 * @returns 当前路由的完整绝对路径
 */
export const joinRoutePath = (parentPath: string, path: string): string =>
  path.startsWith('/')
    ? normalizeAbsoluteRoutePath(path)
    : normalizeAbsoluteRoutePath(`${parentPath}/${path}`)

/**
 * @description 生成 Vue Router 路由记录 path；相对子路由不得被提升为根路径。
 * @param path 原始路由 path
 * @param isChild 是否为子路由
 * @returns Vue Router 可用的 path
 */
export const toRouteRecordPath = (path: string, isChild: boolean): string => {
  if (!isChild || path.startsWith('/')) return normalizeAbsoluteRoutePath(path)
  return path.replace(/^\/+|\/+$/g, '')
}

/**
 * @description 递归收集完整路由路径，用于菜单与路由权限校验。
 * @param routes 路由树
 * @param parentPath 父级绝对路径
 * @returns 去重后的完整路径列表
 */
export const collectRoutePaths = (
  routes: RoutePathNode[],
  parentPath = ''
): string[] => {
  const paths = new Set<string>()

  const walk = (nodes: RoutePathNode[], parent: string): void => {
    for (const route of nodes) {
      const fullPath = joinRoutePath(parent, route.path)
      paths.add(fullPath)
      if (route.children?.length) walk(route.children, fullPath)
    }
  }

  walk(routes, parentPath)
  return [...paths]
}

/** 同一路径重新注册后，已有导航持有的旧记录也须重新解析。 */
export const hasRouteMatchChanged = (
  navigation: Pick<RouteLocationNormalized, 'matched'>,
  currentMatch: Pick<RouteLocationNormalized, 'matched'>
): boolean =>
  navigation.matched.length !== currentMatch.matched.length ||
  navigation.matched.some(
    (record, index) => record !== currentMatch.matched[index]
  )

/** 收集静态父子身份与路径，动态菜单不能覆盖公开页或账户基础页。 */
export const collectStaticRouteIdentities = (routes: RouteRecordRaw[]) => {
  const names = new Set<string>()
  const paths = new Set<string>()
  const walk = (nodes: RouteRecordRaw[], parent = '') => {
    for (const node of nodes) {
      const path = joinRoutePath(parent, node.path)
      if (typeof node.name === 'string') names.add(node.name)
      paths.add(path)
      if (node.children) walk(node.children, path)
    }
  }
  walk(routes)
  return { names, paths }
}

const isPage = (route: DynamicRoute): boolean =>
  Boolean(route.component) && route.component !== 'layout'

const claimRouteName = (node: DynamicRoute, names: Set<string>): void => {
  if (node.name && !names.has(node.name)) {
    names.add(node.name)
    return
  }
  // 未命名的布局容器可以分组，实际注册的页面必须有唯一名称。
  if (!node.name && node.component === 'layout' && node.children?.length) return
  throw new Error('菜单路由身份缺失或重复，请刷新并联系管理员')
}

/** 在注册前拒绝重复身份/页面路径，避免 Vue Router 静默移除已有页面。 */
export const validateDynamicRouteIdentities = (
  routes: DynamicRoute[],
  reservedNames: ReadonlySet<string> = new Set(),
  reservedPaths: ReadonlySet<string> = new Set()
): void => {
  const names = new Set(reservedNames)
  // 主路由采用 Vue Router 默认的大小写不敏感匹配；仅比较键折叠，保留显示路径。
  const paths = new Set(
    [...reservedPaths].map(path => joinRoutePath('', path).toLowerCase())
  )
  const walk = (nodes: DynamicRoute[], parent = ''): void => {
    for (const node of nodes) {
      claimRouteName(node, names)
      const path = joinRoutePath(parent, node.path)
      if (isPage(node)) {
        const identityPath = path.toLowerCase()
        if (paths.has(identityPath))
          throw new Error('菜单页面路径重复或与静态路由冲突')
        paths.add(identityPath)
      }
      if (node.children) walk(node.children, path)
    }
  }
  walk(routes)
}

/** 首页仅在获得授权时使用；无首页角色进入首个授权页面，无页面则进入无权限页。 */
export const getAuthorizedLandingPath = (routes: DynamicRoute[]): string => {
  const pages: Array<{ path: string; hidden: boolean }> = []
  const walk = (nodes: DynamicRoute[], parent = ''): void => {
    for (const node of nodes) {
      const path = joinRoutePath(parent, node.path)
      if (isPage(node)) {
        pages.push({ path, hidden: node.meta?.hidden === true })
      }
      if (node.children) walk(node.children, path)
    }
  }
  walk(routes)
  return (
    pages.find(page => page.path === '/home')?.path ??
    pages.find(page => !page.hidden)?.path ??
    pages[0]?.path ??
    '/401'
  )
}
