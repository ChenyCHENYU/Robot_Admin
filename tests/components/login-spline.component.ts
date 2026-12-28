/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-01
 * @FilePath: \Robot_Admin\tests\components\login-spline.component.ts
 * @Description: 登录场景在浏览器切签时复用画布，保留显式暂停
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import { flushPromises, mount } from '@vue/test-utils'
import { expect, test, vi } from 'vitest'
import Spline from '@/views/login/components/Spline.vue'

const runtime = vi.hoisted(() => ({
  load: vi.fn().mockResolvedValue(undefined),
  stop: vi.fn(),
  play: vi.fn(),
  dispose: vi.fn(),
}))

vi.mock('@splinetool/runtime', () => ({
  Application: class {
    isStopped = false
    load = runtime.load
    dispose = runtime.dispose

    /** 模拟运行时暂停。 */
    stop() {
      this.isStopped = true
      runtime.stop()
    }

    /** 模拟运行时恢复。 */
    play() {
      this.isStopped = false
      runtime.play()
    }
  },
}))

test('快速切回浏览器标签时复用画布和场景，显式暂停不会被切签打断', async () => {
  const hidden = vi.spyOn(document, 'hidden', 'get')
  const onLoad = vi.fn()
  const wrapper = mount(Spline, {
    props: { scene: '/login.splinecode', onLoad },
  })
  const canvas = wrapper.get('canvas').element
  const switchTab = (background: boolean) => {
    hidden.mockReturnValue(background)
    document.dispatchEvent(new Event('visibilitychange'))
  }

  try {
    await flushPromises()
    expect(runtime.load).toHaveBeenCalledExactlyOnceWith(
      '/login.splinecode',
      undefined,
      { signal: expect.any(AbortSignal) }
    )
    expect(onLoad).toHaveBeenCalledTimes(1)
    expect(canvas.classList.contains('is-ready')).toBe(true)
    await wrapper.get('canvas').trigger('webglcontextlost')
    expect(canvas.classList.contains('is-ready')).toBe(false)
    await wrapper.get('canvas').trigger('webglcontextrestored')
    expect(canvas.classList.contains('is-ready')).toBe(true)

    switchTab(true)
    switchTab(false)
    expect(runtime.stop).not.toHaveBeenCalled()
    expect(runtime.play).not.toHaveBeenCalled()
    expect(wrapper.get('canvas').element).toBe(canvas)

    await wrapper.setProps({ paused: true })
    expect(runtime.stop).toHaveBeenCalledTimes(1)
    switchTab(true)
    switchTab(false)
    expect(runtime.stop).toHaveBeenCalledTimes(1)
    expect(runtime.play).not.toHaveBeenCalled()

    await wrapper.setProps({ paused: false })
    expect(runtime.play).toHaveBeenCalledTimes(1)
    expect(runtime.load).toHaveBeenCalledTimes(1)
    expect(onLoad).toHaveBeenCalledTimes(1)
    expect(runtime.dispose).not.toHaveBeenCalled()
  } finally {
    wrapper.unmount()
  }
  expect(runtime.dispose).toHaveBeenCalledTimes(1)
})

test('场景下载失败时保留本地首帧，不通知页面切换到画布', async () => {
  runtime.load
    .mockRejectedValueOnce(new Error('failed'))
    .mockRejectedValueOnce(new Error('retry failed'))
  const wrapper = mount(Spline, { props: { scene: '/login.splinecode' } })
  await flushPromises()
  expect(wrapper.emitted('error')).toHaveLength(1)
  expect(wrapper.emitted('load')).toBeUndefined()
  expect(wrapper.get('canvas').classes()).not.toContain('is-ready')
  wrapper.unmount()
})
