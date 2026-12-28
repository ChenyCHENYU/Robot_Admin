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

  /** 仅在登录入口提早请求静态资源。路由守卫仍负责认证和页面选择。 */
  function preloadLogin(files) {
    if (
      !files ||
      readStoredValue('token') ||
      window.navigator.connection?.saveData
    )
      return
    const { pathname, hash } = window.location
    const path = hash.startsWith('#/') ? hash.slice(1).split('?')[0] : pathname
    if (!['/', '/login'].includes(path)) return
    const reduced = matchesMedia('(prefers-reduced-motion: reduce)')
    files.split(' ').forEach(href => {
      const link = document.createElement('link')
      link.rel = 'preload'
      if (/\.(splinecode|wasm)$/.test(href)) {
        if (reduced) return
        link.as = 'fetch'
        link.crossOrigin = ''
        link.fetchPriority = 'low'
      } else if (/\.(png|webp)$/.test(href)) {
        link.as = 'image'
      } else {
        link.as = href.endsWith('.css') ? 'style' : 'script'
        link.crossOrigin = ''
      }
      link.href = href
      document.head.append(link)
    })
  }
  preloadLogin(document.currentScript?.dataset.login)
})()
