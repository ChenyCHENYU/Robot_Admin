/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-02
 * @FilePath: \\Robot_Admin\\src\\plugins\\loading.ts
 * @Description: 应用挂载后释放 HTML 首屏加载层
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */

let waitingForScene = false

/** 仅登录页首挂时接管现有启动层。慢网有上限，跳过不会中止场景加载。 */
export function holdLoginWelcome() {
  const intro = document.documentElement.dataset.loginIntro
  const skip = document.querySelector<HTMLButtonElement>('.app-loading__skip')
  const app = document.getElementById('app')
  if (!intro || !skip || !app || document.hidden) return

  const finish = () => {
    if (!waitingForScene) return
    waitingForScene = false
    clearTimeout(timeout)
    document.removeEventListener('keydown', onKeydown)
    skip.hidden = true
    app.inert = false
    removeLoading()
  }
  const onKeydown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') finish()
  }
  waitingForScene = true
  app.inert = true
  skip.hidden = false
  skip.onclick = finish
  document.addEventListener('keydown', onKeydown)
  // 仅在场景长时间无响应时放行。正常刷新没有打字动画，首帧就绪即淡出。
  const timeout = window.setTimeout(finish, 4000)
  const typing = document
    .querySelector('.app-loading__welcome')
    ?.getAnimations()
    .find(
      animation =>
        animation instanceof CSSAnimation &&
        animation.animationName === 'welcome-type'
    )
  return {
    /** 场景先就绪时，让欢迎语完整显示后再退场。 */
    ready() {
      if (typing) void typing.finished.then(finish, finish)
      else finish()
    },
    skip: finish,
  }
}

/** 普通页面挂载即淡出，登录欢迎页就绪或跳过后沿用同一出口。 */
export function removeLoading(): void {
  const loading = document.getElementById('app-loading')
  if (waitingForScene || !loading || loading.hasAttribute('data-leaving'))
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
    duration: document.documentElement.dataset.loginIntro ? 300 : 140,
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
