import { describe, expect, test } from 'bun:test'
import type { DynamicRoute } from '../src/router/dynamicRouter'
import { collectRoutePaths } from '../src/router/d_routeRecords'
import { getShowMenuList } from '../src/utils/d_route'

interface RouteWithRedirect extends DynamicRoute {
  redirect?: string
  children?: RouteWithRedirect[]
}

const routeData = (await Bun.file(
  new URL('../src/assets/data/dynamicRouter.json', import.meta.url)
).json()) as { data: RouteWithRedirect[] }

/** Collect every configured redirect recursively. */
function collectRedirects(routes: RouteWithRedirect[]): string[] {
  return routes.flatMap(route => [
    ...(route.redirect ? [route.redirect] : []),
    ...collectRedirects(route.children ?? []),
  ])
}

describe('dynamic route data', () => {
  test('业务实战展示六个工作台和制造执行目录', () => {
    const menu = getShowMenuList(routeData.data)
    const business = menu.find(item => item.path === '/production-sales')
    expect(business?.children).toHaveLength(7)
    expect(menu.some(item => item.path === '/dashboard')).toBe(true)
    const paths = collectRoutePaths(routeData.data)
    expect(paths).toContain('/production-sales/production-plan')
    expect(paths).toContain('/production-sales/manufacturing/dispatch')
  })

  test('every redirect points to an existing route', () => {
    const routePaths = new Set(collectRoutePaths(routeData.data))
    const invalidRedirects = collectRedirects(routeData.data).filter(
      redirect => !routePaths.has(redirect)
    )

    expect(invalidRedirects).toEqual([])
  })
})
