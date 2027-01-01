/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-09-08 00:00:00
 * @FilePath: \Robot_Admin\public\startup.js
 * @Description: 首帧恢复主题，登录首屏与主应用并行加载
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */

;(() => {
  const root = document.documentElement
  const validModes = new Set(['light', 'dark', 'system'])
  const validStyles = new Set([
    'glass-morphism',
    'corporate-minimal',
    'dark-tech',
  ])
  const readStoredValue = key => {
    try {
      return window.localStorage.getItem(key)
    } catch {
      return null
    }
  }
  const matchesMedia = query => {
    try {
      return window.matchMedia(query).matches
    } catch {
      return false
    }
  }
  const saveMode = mode => {
    try {
      window.localStorage.setItem('theme-mode', mode)
    } catch {
      // 首屏主题正确呈现优先于持久化成功。
    }
  }
  const savedMode = readStoredValue('theme-mode')
  const savedStyle = readStoredValue('robot-admin-design-style')
  let mode = validModes.has(savedMode) ? savedMode : 'system'
  const designStyle = validStyles.has(savedStyle)
    ? savedStyle
    : 'glass-morphism'
  const systemIsDark = matchesMedia('(prefers-color-scheme: dark)')

  let isDark = mode === 'dark' || (mode === 'system' && systemIsDark)
  if (designStyle === 'dark-tech' && !isDark) {
    mode = 'dark'
    isDark = true
    saveMode(mode)
  }

  root.setAttribute('data-theme', isDark ? 'dark' : 'light')
  root.setAttribute('data-design-style', designStyle)

  /** 仅登录入口展示欢迎语并预加载，路由守卫仍负责认证和页面选择。 */
  function prepareLogin(files) {
    const { pathname, hash } = window.location
    const path = hash.startsWith('#/') ? hash.slice(1).split('?')[0] : pathname
    // 未登录直达业务链接同样会进入登录页，独立预览和错误页除外。
    if (/^\/(?:401$|404$|preview(?:\/|$))/.test(path)) return
    if (readStoredValue('token')) return
    const reduced = matchesMedia('(prefers-reduced-motion: reduce)')
    // 登录首访和刷新都从 HTML 首帧播放欢迎语，省流量仅关闭预载。
    if (!reduced) root.dataset.loginIntro = 'type'
    if (!files || window.navigator.connection?.saveData) return
    files.split(' ').forEach(href => {
      const link = document.createElement('link')
      link.rel = 'preload'
      if (/\.(splinecode|wasm)$|\/js\/spline\//.test(href)) {
        if (reduced) return
        // 并行准备 3D，优先把登录表单和首帧的带宽留足。
        link.fetchPriority = 'low'
        if (href.endsWith('.js')) link.rel = 'modulepreload'
        else link.as = 'fetch'
        link.crossOrigin = ''
      } else if (/\.(png|webp)$/.test(href)) {
        if (reduced && !href.includes('login-robot-')) return
        link.as = 'image'
        link.fetchPriority = 'high'
      } else {
        link.as = href.endsWith('.css') ? 'style' : 'script'
        link.crossOrigin = ''
      }
      link.href = href
      document.head.append(link)
    })
  }

  /** 首帧和脉冲随 HTML 显示。快开页面不下载视频，慢启动也不等待视频。 */
  function prepareMascot() {
    if (
      root.dataset.loginIntro ||
      matchesMedia('(prefers-reduced-motion: reduce)') ||
      window.navigator.connection?.saveData
    )
      return
    window.setTimeout(() => {
      const robot = document.querySelector(
        '#app-loading:not([data-leaving]) video'
      )
      robot?.play().catch(() => {
        // 禁止自动播放或无法解码时继续显示首帧。
      })
    }, 160)
  }
  if (!window.location) return
  prepareLogin(document.currentScript?.dataset.login)
  document.addEventListener('readystatechange', prepareMascot, { once: true })
})()
