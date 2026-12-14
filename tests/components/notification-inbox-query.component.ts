/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-11-24
 * @FilePath: \Robot_Admin\tests\components\notification-inbox-query.component.ts
 * @Description: 收件分类查询迟到与组织切换隔离测试
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import { expect, test, vi } from 'vitest'
import { defineComponent, h, KeepAlive, nextTick, reactive, ref } from 'vue'
import { mount } from '@vue/test-utils'
import {
  NDialogProvider,
  NMessageProvider,
  useDialogReactiveList,
} from 'naive-ui'
import type { NotificationQuery } from '@/api/notifications.contract'
import { useMessageInbox } from '@/views/account/messages/composables/useMessageInbox'
import { deferred } from './d_deferred'

const createStore = () =>
  reactive({
    scopeKey: 'company-a',
    query: {
      status: 'all',
      keyword: '',
      page: 1,
      pageSize: 20,
    } as NotificationQuery,
    revision: 1,
    search: vi.fn<(query: Partial<NotificationQuery>) => Promise<void>>(),
    markAllRead: vi.fn(),
    mutate: vi.fn(),
  })
let store: ReturnType<typeof createStore>
vi.mock('@/stores/notification', () => ({ s_notificationStore: () => store }))

/** 使用真实缓存页和对话框回调复核身份变化及迟到提交。 */
function setup() {
  store = createStore()
  const active = ref(true)
  let dialogs!: ReturnType<typeof useDialogReactiveList>
  let inbox!: ReturnType<typeof useMessageInbox>
  const child = defineComponent({
    /** 在真实消息和弹层 Provider 下运行收件箱。 */
    setup() {
      dialogs = useDialogReactiveList()
      inbox = useMessageInbox(() => undefined)
      return () => h('div')
    },
  })
  const wrapper = mount(
    defineComponent({
      /** 模拟页面所需的两个展示上下文。 */
      setup: () => () =>
        h(NMessageProvider, null, () =>
          h(NDialogProvider, null, () =>
            h(KeepAlive, null, () => (active.value ? h(child) : null))
          )
        ),
    })
  )
  return { wrapper, inbox, active, dialogs }
}

test('全部已读只提交打开弹窗时的分类、主题与收件版本', async () => {
  const { inbox, dialogs } = setup()
  store.query.category = 'system'
  store.query.topic = 'general'
  inbox.list.markAllRead()
  store.revision++
  store.query.category = 'business'
  await dialogs.value.at(-1)!.onPositiveClick?.(new MouseEvent('click'))
  expect(store.markAllRead).toHaveBeenCalledExactlyOnceWith(
    'system',
    1,
    'general'
  )
})

test('跨公司、停用或卸载收件页后，旧确认不能提交命令', async () => {
  const { inbox, active, dialogs, wrapper } = setup()
  inbox.list.selectionChange(['same-id'])
  inbox.list.actions.find(action => action.key === 'delete')!.onClick?.()
  const deletion = dialogs.value.at(-1)!
  store.scopeKey = 'company-b'
  await deletion.onPositiveClick?.(new MouseEvent('click'))
  expect(store.mutate).not.toHaveBeenCalled()

  inbox.list.markAllRead()
  const mark = dialogs.value.at(-1)!
  active.value = false
  await nextTick()
  active.value = true
  await nextTick()
  await mark.onPositiveClick?.(new MouseEvent('click'))
  inbox.list.markAllRead()
  const last = dialogs.value.at(-1)!
  wrapper.unmount()
  await last.onPositiveClick?.(new MouseEvent('click'))
  expect(store.markAllRead).not.toHaveBeenCalled()
})

test('旧分类、旧公司请求不能改写新收件筛选', async () => {
  const { wrapper, inbox } = setup()
  const first = deferred<void>()
  const second = deferred<void>()
  const staleScope = deferred<void>()
  store.search
    .mockReturnValueOnce(first.promise)
    .mockReturnValueOnce(second.promise)
    .mockReturnValueOnce(staleScope.promise)
  try {
    const old = inbox.changeView({ category: 'system', keyword: '旧分类' })
    const latest = inbox.changeView({ topic: 'workflow', keyword: '新分类' })
    second.resolve()
    expect(await latest).toBe(true)
    first.resolve()
    expect(await old).toBe(false)
    expect(inbox.list.filters.keyword).toBe('新分类')

    const pending = inbox.changeView({ keyword: '旧公司' })
    store.scopeKey = 'company-b'
    await nextTick()
    staleScope.resolve()
    expect(await pending).toBe(false)
    expect(inbox.list.filters.keyword).not.toBe('旧公司')
  } finally {
    wrapper.unmount()
  }
})
