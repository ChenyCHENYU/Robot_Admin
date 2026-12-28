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
    if (!['/', '/login'].includes(path)) return
    if (readStoredValue('token') || window.navigator.connection?.saveData)
      return
    const reduced = matchesMedia('(prefers-reduced-motion: reduce)')
    if (!reduced) {
      // 从 HTML 首帧开始打字，刷新时直接显示完整欢迎语。
      const navigation = performance.getEntriesByType('navigation')[0]
      root.dataset.loginIntro =
        navigation?.type === 'reload' ? 'resume' : 'type'
    }
    if (!files) return
    files.split(' ').forEach(href => {
      const link = document.createElement('link')
      link.rel = 'preload'
      if (/\.(splinecode|wasm)$|\/js\/spline\//.test(href)) {
        if (reduced) return
        // 与场景并行下载运行时和建模模块，等登录页挂载后才执行。
        if (href.endsWith('.js')) link.rel = 'modulepreload'
        else link.as = 'fetch'
        link.crossOrigin = ''
        link.fetchPriority = 'low'
      } else if (/\.(png|webp)$/.test(href)) {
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
  if (window.location) prepareLogin(document.currentScript?.dataset.login)
})()
