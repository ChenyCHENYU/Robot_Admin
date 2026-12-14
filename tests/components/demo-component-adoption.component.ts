/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-11-16
 * @FilePath: \Robot_Admin\tests\components\demo-component-adoption.component.ts
 * @Description: 组件升级后的键盘事件接入、业务草稿与缓存页模拟生命周期
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import { expect, test, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, h, KeepAlive, nextTick, ref } from 'vue'
import IconDemo from '@/views/demo/01-icon/index.vue'
import ProgressDemo from '@/views/demo/03-progress/index.vue'
import { CODE_FILES } from '@/views/demo/14-code-editor/data'
import CodeEditorDemo from '@/views/demo/14-code-editor/index.vue'

const message = vi.hoisted(() => ({
  info: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
}))
vi.mock('naive-ui', async importOriginal => {
  const actual = await importOriginal<typeof import('naive-ui')>()
  return { ...actual, useMessage: () => message }
})
const IconStub = defineComponent({
  name: 'C_Icon',
  props: ['name', 'clickable', 'loading'],
  emits: ['click'],
  /** 保留组件事件边界，不用 DOM 冒泡伪装组件 emit。 */
  setup: () => () => h('span'),
})

test('图标直接消费组件的键盘 click 事件，一次激活只反馈一次', async () => {
  const wrapper = mount(IconDemo, {
    global: {
      stubs: { C_Icon: IconStub, C_Code: true, c_vTitle: true, Icon: true },
    },
  })
  const clickable = wrapper
    .findAllComponents(IconStub)
    .find(icon => icon.props('name') === 'lucide:star')!
  const event = new KeyboardEvent('keydown', {
    key: 'Enter',
    bubbles: true,
    cancelable: true,
  })
  clickable.vm.$emit('click', event)
  await nextTick()
  expect(message.info).toHaveBeenCalledExactlyOnceWith('图标被点击')
})

test('缓存进度页只启动两组模拟，离开暂停、回来续接，卸载清理', async () => {
  vi.useFakeTimers()
  vi.spyOn(Math, 'random').mockReturnValue(0)
  const visible = ref(true)
  const progress = defineComponent({
    props: ['percentage'],
    setup: () => () => h('span'),
  })
  const Other = defineComponent({
    name: 'OtherAdoptionHarness',
    setup: () => () => h('div'),
  })
  const wrapper = mount(
    defineComponent({
      /** 模拟真实标签页往返，状态由 KeepAlive 保留。 */
      setup: () => () =>
        h(KeepAlive, null, {
          default: () => (visible.value ? h(ProgressDemo) : h(Other)),
        }),
    }),
    {
      global: {
        stubs: {
          c_vTitle: true,
          C_Progress: progress,
          NCard: { template: '<div><slot /></div>' },
          NTag: true,
        },
      },
    }
  )
  const race = wrapper.findAllComponents(progress)[2]
  expect(vi.getTimerCount()).toBe(2)
  await vi.advanceTimersByTimeAsync(100)
  expect(race.props('percentage')).toEqual([1, 1, 1])
  visible.value = false
  await nextTick()
  expect(vi.getTimerCount()).toBe(0)
  await vi.advanceTimersByTimeAsync(5000)
  expect(race.props('percentage')).toEqual([1, 1, 1])
  visible.value = true
  await nextTick()
  expect(vi.getTimerCount()).toBe(2)
  await vi.advanceTimersByTimeAsync(100)
  expect(race.props('percentage')).toEqual([2, 2, 2])
  wrapper.unmount()
  expect(vi.getTimerCount()).toBe(0)
})

test('代码页各文件草稿独立保留，恢复示例只影响当前文件', async () => {
  const wrapper = mount(CodeEditorDemo, {
    global: {
      stubs: {
        C_Code: true,
        C_SplitPane: {
          template: '<div><slot name="first" /><slot name="second" /></div>',
        },
      },
    },
  })
  const input = wrapper.get<HTMLTextAreaElement>('[aria-label="代码文本"]')
  const original = CODE_FILES[0]
  const json = CODE_FILES.find(file => file.language === 'json')!
  const selectFile = (name: string) =>
    wrapper
      .findAll('.workspace-choice')
      .find(button => button.get('strong').text() === name)!
      .trigger('click')

  await input.setValue('changed javascript')
  await selectFile(json.name)
  await input.setValue('{"business":true}')
  await selectFile(original.name)
  expect(input.element.value).toBe('changed javascript')
  await wrapper
    .findAll('button')
    .find(button => button.text() === '恢复当前示例')!
    .trigger('click')
  expect(input.element.value).toBe(original.content)
  await selectFile(json.name)
  expect(input.element.value).toBe('{"business":true}')
  wrapper.unmount()
})
