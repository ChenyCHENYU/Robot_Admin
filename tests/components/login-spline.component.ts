/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-01
 * @FilePath: \Robot_Admin\tests\components\login-spline.component.ts
 * @Description: 登录场景在浏览器切签时复用画布，保留显式暂停
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, expect, test, vi } from 'vitest'

let Spline: typeof import('@/views/login/components/Spline.vue').default

beforeEach(async () => {
  vi.resetModules()
  vi.clearAllMocks()
  Spline = (await import('@/views/login/components/Spline.vue')).default
})

const runtime = vi.hoisted(() => ({
  findObjectByName: vi.fn(),
  load: vi.fn().mockResolvedValue(undefined),
  stop: vi.fn(),
  play: vi.fn(),
  dispose: vi.fn(),
}))

vi.mock('@splinetool/runtime', () => ({
  Application: class {
    findObjectByName = runtime.findObjectByName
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
    // 加载完成还没有画面时不能撤走首帧。
    expect(onLoad).not.toHaveBeenCalled()
    expect(canvas.classList.contains('is-ready')).toBe(false)
    await wrapper.get('canvas').trigger('rendered')
    expect(onLoad).toHaveBeenCalledTimes(1)
    expect(canvas.classList.contains('is-ready')).toBe(true)
    await wrapper.get('canvas').trigger('webglcontextlost')
    expect(canvas.classList.contains('is-ready')).toBe(false)
    await wrapper.get('canvas').trigger('webglcontextrestored')
    await wrapper.get('canvas').trigger('rendered')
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

test('真实场景的特写帧不抢占等比例预览，镜头拉远后才接管一次', async () => {
  const camera = { position: { z: 360 } }
  runtime.findObjectByName.mockReturnValueOnce(camera)
  const wrapper = mount(Spline, { props: { scene: '/login.splinecode' } })
  await flushPromises()
  const canvas = wrapper.get('canvas')
  Object.defineProperty(canvas.element, 'clientWidth', { value: 1200 })
  canvas.element.width = 150
  await canvas.trigger('rendered')
  expect(wrapper.classes()).toContain('is-warming')
  expect(canvas.classes()).not.toContain('is-ready')
  expect(wrapper.emitted('load')).toBeUndefined()
  camera.position.z = 1000
  await canvas.trigger('rendered')
  expect(wrapper.classes()).not.toContain('is-warming')
  await canvas.trigger('rendered')
  expect(canvas.classes()).not.toContain('is-ready')
  canvas.element.width = 1200
  await canvas.trigger('rendered')
  await canvas.trigger('rendered')
  expect(canvas.classes()).toContain('is-ready')
  expect(wrapper.emitted('load')).toHaveLength(1)
  wrapper.unmount()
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

test('首次验证期间推迟初始化，结束后只启动一次，离开时取消待启动场景', async () => {
  const props = { scene: '/login.splinecode', paused: true }
  const pending = mount(Spline, { props })
  await flushPromises()
  pending.unmount()
  const wrapper = mount(Spline, { props })
  await flushPromises()
  expect(runtime.load).not.toHaveBeenCalled()
  runtime.load.mockImplementationOnce(async () => {
    await wrapper.get('canvas').trigger('rendered')
    expect(wrapper.emitted('load')).toBeUndefined()
  })
  await wrapper.setProps({ paused: false })
  await flushPromises()
  expect(runtime.load).toHaveBeenCalledTimes(1)
  await wrapper.get('canvas').trigger('rendered')
  expect(wrapper.emitted('load')).toHaveLength(1)
  expect(wrapper.get('canvas').classes()).toContain('is-ready')
  wrapper.unmount()
})

test('WebGL 上下文创建失败时不重复下载场景', async () => {
  runtime.load.mockImplementationOnce(async () => {
    await wrapper.get('canvas').trigger('webglcontextcreationerror')
    throw new Error('WebGL unavailable')
  })
  const wrapper = mount(Spline, { props: { scene: '/login.splinecode' } })
  await flushPromises()
  expect(runtime.load).toHaveBeenCalledTimes(1)
  expect(wrapper.emitted('error')).toHaveLength(1)
  expect(wrapper.emitted('load')).toBeUndefined()
  wrapper.unmount()
})
