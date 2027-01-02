/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-10-07
 * @Description: 路由加载反馈适配；组件库负责动画与延迟，项目只关联导航生命周期
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import { createPageLoading } from '@robot-admin/naive-ui-components/C_PageLoading'
import type { RouteLocationNormalized } from 'vue-router'
import { notification } from '@/plugins/discrete'
import { translateRouteTitle } from '@/utils/plugins/i18n-route'
import router from './index'

export const pageLoading = createPageLoading({ delay: 160 })
export const loadingTitle = ref('')
let target: RouteLocationNormalized | undefined
let id = 0
let timer: ReturnType<typeof setTimeout> | undefined
let notice: ReturnType<typeof notification.warning> | undefined

/** 落后的模块即使失败也不能结束新导航或弹出错误。 */
export function finishPageLoading(to?: RouteLocationNormalized) {
  if (!target || (to && target !== to)) return false
  target = undefined
  clearTimeout(timer)
  notice?.destroy()
  notice = undefined
  const current = id
  void nextTick(() => pageLoading.finish(current))
  return true
}

/** 首次启动由 HTML 负责。只允许工作区内部的慢跳转退回原页面。 */
export function startPageLoading(
  to: RouteLocationNormalized,
  from: RouteLocationNormalized
) {
  finishPageLoading()
  if (!from.matched.length || to.fullPath === from.fullPath) return
  target = to
  id = pageLoading.start()
  loadingTitle.value =
    typeof to.meta.title === 'string' ? translateRouteTitle(to.meta.title) : ''
  if (
    !from.matched.some(record => record.meta.isLayout) ||
    !to.matched.some(record => record.meta.isLayout)
  )
    return

  // 原生 import 无法中断，由路由器废弃迟到的导航。前进/后退时地址栏可能已改变。
  const cancel = () => {
    if (to !== target) return
    void router
      .replace({
        path: from.path,
        query: from.query,
        hash: from.hash,
        force: router.options.history.location !== from.fullPath,
      })
      .catch(() => undefined)
  }
  timer = setTimeout(() => {
    pageLoading.finish(id)
    notice = notification.warning({
      title: (loadingTitle.value || '页面') + '加载较慢',
      content: '仍在等待页面资源。可以继续等待，或取消后从菜单重试。',
      closable: false,
      action: () =>
        h(NButton, { size: 'small', onClick: cancel }, () => '取消跳转'),
    })
  }, 8000)
}

if (import.meta.hot)
  import.meta.hot.dispose(() => {
    finishPageLoading()
  })
