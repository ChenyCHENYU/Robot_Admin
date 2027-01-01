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

  /** 仅在完整一轮可播放时，按首屏关节动画的进度接入 3D。 */
  function playPatrol() {
    const mascot = document.querySelector(
      '#app-loading:not([data-leaving]) .app-loading__mascot'
    )
    const video = mascot?.querySelector('video')
    if (!video) return
    const start = async () => {
      if (
        !Number.isFinite(video.duration) ||
        !video.buffered.length ||
        video.buffered.start(0) > 0.05 ||
        video.buffered.end(0) < video.duration - 0.05
      )
        return
      video.onprogress = video.oncanplaythrough = null
      if (!video.isConnected) return
      const patrol = mascot
        .querySelector('.app-loading__patrol')
        .getAnimations()
        .find(animation => animation.effect.getTiming().iterations === Infinity)
      if (!patrol) return
      try {
        const elapsed = patrol.currentTime - patrol.effect.getTiming().delay
        video.currentTime = (Math.max(0, elapsed) / 1000) % video.duration
        await video.play()
        mascot.dataset.playing = ''
      } catch {
        // 浏览器阻止自动播放时，保留完整的关节动画。
      }
    }
    video.onprogress = video.oncanplaythrough = start
    video.preload = 'auto'
  }

  /** 首屏直接巡视，快开页面和省流量模式不下载增强视频。 */
  function prepareMascot() {
    if (
      root.dataset.loginIntro ||
      matchesMedia('(prefers-reduced-motion: reduce)') ||
      window.navigator.connection?.saveData
    )
      return
    window.setTimeout(playPatrol, 1400)
  }
  if (!window.location) return
  prepareLogin(document.currentScript?.dataset.login)
  document.addEventListener('readystatechange', prepareMascot, { once: true })
})()
