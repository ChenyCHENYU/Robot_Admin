/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-02
 * @FilePath: \\Robot_Admin\\src\\plugins\\loading.ts
 * @Description: 应用挂载后释放 HTML 首屏加载层
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */

/** 仅首挂登录页接管启动层，等待真实画面和欢迎语，慢网时交给可交互的预览。 */
export function holdLoginWelcome() {
  const app = document.getElementById('app')
  const welcome = document.querySelector('.app-loading__welcome')
  if (!app || !welcome || !document.documentElement.dataset.loginIntro) return

  app.inert = true
  const typing = welcome
    .getAnimations()
    .find(
      animation =>
        animation instanceof CSSAnimation &&
        animation.animationName === 'welcome-type'
    )
  const finish = () => {
    if (!app.inert) return
    clearTimeout(timeout)
    app.inert = false
    removeLoading()
  }
  const timeout = window.setTimeout(finish, 8000)
  onBeforeUnmount(finish)
  return () => {
    if (!app.inert) return
    if (typing) void typing.finished.then(finish, finish)
    else finish()
  }
}

/** 普通页面挂载即淡出，登录页等待交互就绪。 */
export function removeLoading(): void {
  const loading = document.getElementById('app-loading')
  if (
    !loading ||
    loading.hasAttribute('data-leaving') ||
    document.getElementById('app')?.inert
  )
    return

  const cleanUp = () => {
    loading.remove()
    delete document.documentElement.dataset.loginIntro
    document.getElementById('loading-style')?.remove()
  }

  if (
    document.hidden ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    cleanUp()
    return
  }

  loading.setAttribute('data-leaving', '')
  loading.setAttribute('aria-hidden', 'true')
  const fade = loading.animate([{ opacity: 1 }, { opacity: 0 }], {
    duration: document.documentElement.dataset.loginIntro ? 420 : 140,
    easing: 'ease-in-out',
    fill: 'forwards',
  })
  void fade.finished.then(cleanUp, cleanUp)
}

/** 启动失败时 Vue 尚未挂载，使用首屏容器直接提供重试入口。 */
export function showStartupError(): void {
  const status = document.querySelector('.app-loading__status')
  if (!status) return
  const title = document.createElement('p')
  title.textContent = '页面加载失败，请检查网络后重试'
  const retry = document.createElement('button')
  retry.type = 'button'
  retry.textContent = '重新加载'
  retry.onclick = () => location.reload()
  status.removeAttribute('aria-label')
  status.setAttribute('role', 'alert')
  status.replaceChildren(title, retry)
  retry.focus()
}
