/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-02
 * @FilePath: \\Robot_Admin\\src\\plugins\\loading.ts
 * @Description: 应用挂载后释放 HTML 首屏加载层
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */

/** 欢迎语从 HTML 首帧计时，登录页挂载后只等待剩余动画。 */
export function holdLoginWelcome() {
  const app = document.getElementById('app')
  const welcome = document.querySelector('.app-loading__welcome')
  if (!app || !welcome || !document.documentElement.dataset.loginIntro) return

  const typing = welcome
    .getAnimations()
    .find(
      animation =>
        animation instanceof CSSAnimation &&
        animation.animationName === 'welcome-type'
    )
  if (typing && typing.playState !== 'finished') {
    onBeforeUnmount(holdIntro(app, typing))
  }
}

/** 动画运行时应用已在后台挂载，交互只在首屏交接时启用。 */
function holdIntro(app: HTMLElement, animation: Animation) {
  app.inert = true
  const finish = () => {
    if (!app.inert) return
    app.inert = false
    removeLoading()
  }
  void animation.finished.then(finish, finish)
  return finish
}

const firstPatrol = (workspace?: boolean) =>
  workspace &&
  document
    .querySelector('.app-loading__patrol')
    ?.getAnimations()
    .find(animation => animation.effect?.getTiming().iterations === 1)

/** 工作台刷新只补齐尚未结束的首轮巡视，登录和嵌入预览各自独立。 */
export function removeLoading(workspace?: boolean): void {
  const loading = document.getElementById('app-loading')
  const app = document.getElementById('app')
  if (!loading || loading.hasAttribute('data-leaving') || app?.inert) return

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

  const intro = firstPatrol(workspace)
  if (intro && app) {
    holdIntro(app, intro)
    return
  }

  loading.setAttribute('data-leaving', '')
  loading.setAttribute('aria-hidden', 'true')
  const fade = loading.animate([{ opacity: 1 }, { opacity: 0 }], {
    duration: document.documentElement.dataset.loginIntro ? 420 : 180,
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
