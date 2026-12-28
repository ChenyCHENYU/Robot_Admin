/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-03 19:00:00
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2026-12-03 19:00:00
 * @FilePath: \Robot_Admin\tests\components\production-manufacturing-tracking.component.ts
 * @Description: 验证跨午夜的正常工序与作业摘要共享同一个时间区间
 * Copyright (c) 2026 by CHENY, All Rights Reserved.
 */
import { mount } from '@vue/test-utils'
import { NMessageProvider } from 'naive-ui'
import { expect, test } from 'vitest'
import { defineComponent, h, nextTick } from 'vue'
import { useTrackingDemo } from '@/views/production-sales/manufacturing/tracking/data'

test('跨午夜编辑保留选中炉次，区间与明细使用同一段正向时长', async () => {
  let tracking!: ReturnType<typeof useTrackingDemo>
  const probe = defineComponent({
    name: 'ManufacturingTrackingProbe',
    /** 使用正式的编辑器与消息上下文执行保存。 */
    setup() {
      tracking = useTrackingDemo()
      return () => h('div')
    },
  })
  const wrapper = mount(NMessageProvider, {
    slots: { default: () => h(probe) },
  })

  try {
    const { view, workEditor } = tracking
    const [, midnight] = view.timeline.range
    view.toolbar.find(action => action.key === 'edit-time')?.onClick?.()
    await nextTick()
    const draft = workEditor.model.value
    expect(draft?.id).toBe('L261202-41-电炉')
    if (!draft) throw new Error('应打开当前炉次的作业时间编辑器')

    expect(
      await workEditor.submit({ ...draft, start: '23:50', end: '00:30' })
    ).toBe(true)
    const booking = view.timeline.bookings.find(item => item.key === draft.id)
    expect(booking).toMatchObject({
      start: midnight - 10 * 60_000,
      end: midnight + 30 * 60_000,
      exception: false,
    })
    expect(view.timeline.active?.id).toBe(draft.id)
    expect(view.summary).toMatchObject({
      实际开始: '2026-12-02 23:50',
      实际结束: '2026-12-03 00:30',
      '花费时间(min)': 40,
    })
  } finally {
    wrapper.unmount()
  }
})
