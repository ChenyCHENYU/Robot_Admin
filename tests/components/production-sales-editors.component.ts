/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-10-30
 * @FilePath: \Robot_Admin\tests\components\production-sales-editors.component.ts
 * @Description: 用真实 Provider 与正式编辑器验证页面启动、草稿隔离和迟到提交约束
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import { expect, test, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { defineComponent, h, ref, type VNode } from 'vue'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import {
  createGrid,
  MachTable,
  type GridReadyEvent,
} from '@agile-team/mach-table-vue'
import { C_ActionBar } from '@robot-admin/naive-ui-components/C_ActionBar'
import { C_DataPicker } from '@robot-admin/naive-ui-components/C_DataPicker'
import { C_Density } from '@robot-admin/naive-ui-components/C_Density'
import {
  C_Descriptions,
  type DescriptionField,
} from '@robot-admin/naive-ui-components/C_Descriptions'
import { C_Form } from '@robot-admin/naive-ui-components/C_Form'
import { C_FormModal } from '@robot-admin/naive-ui-components/C_FormModal'
import { C_FormSearch } from '@robot-admin/naive-ui-components/C_FormSearch'
import { C_Icon } from '@robot-admin/naive-ui-components/C_Icon'
import { C_Tree } from '@robot-admin/naive-ui-components/C_Tree'
import {
  NDatePicker,
  NForm,
  NMessageProvider,
  NDialogProvider,
  useDialogReactiveList,
} from 'naive-ui'
import {
  createHeatSchedule,
  createPlanPickerQuery,
  createPlanPickerSource,
  createProductionPlans,
  HEAT_COLUMNS,
  PLAN_EDIT_FIELDS,
  type ProductionPlan,
} from '@/views/production-sales/production-plan/data'
import ProductionPlanPage from '@/views/production-sales/production-plan/index.vue'
import { usePlanOperations } from '@/views/production-sales/production-plan/usePlanOperations'
import { useProductionActual } from '@/views/production-sales/production-actual/useProductionActual'
import { useBusinessWorkbench } from '@/views/production-sales/sales-orders/useBusinessWorkbench'
import type { OrderHeader } from '@/views/production-sales/sales-orders/data'
import { useShippingWorkbench } from '@/views/production-sales/shipping/useShippingWorkbench'
import {
  VEHICLE_FIELDS,
  type VehicleForm,
} from '@/views/production-sales/shipping/data'
import { createDictionaryPlugin } from '@robot-admin/dictionary/vue'
import dictionaryConfig from '@/config/dictionary'
import { setupMachTable } from '@/plugins/mach-table'

// 保留图标集合注册，将外部图标请求隔离在浏览器验收中。
vi.mock('@iconify/vue', async importOriginal => ({
  ...(await importOriginal<typeof import('@iconify/vue')>()),
  Icon: { render: () => null },
  loadIcons: () => () => {},
}))

/** 使用真实编辑器验证页面草稿与提交行为。 */
function mountController<T>(
  create: () => T,
  render?: (controller: T) => VNode
) {
  let controller!: T
  let dialogs!: ReturnType<typeof useDialogReactiveList>
  const Child = defineComponent({
    name: 'ProductionSalesEditorHarness',
    /** 在真实 Vue 作用域内创建页面控制器。 */
    setup() {
      dialogs = useDialogReactiveList()
      controller = create()
      return () => render?.(controller) ?? h('div')
    },
  })
  const wrapper = mount(
    defineComponent({
      name: 'ProductionSalesProviderHarness',
      /** 消息和确认服务与应用保持一致。 */
      setup: () => () =>
        h(NMessageProvider, null, () =>
          h(NDialogProvider, null, () => h(Child))
        ),
    }),
    // 确认框依赖离场钩子释放会话；保留真实 Transition，避免默认 stub 吞掉 afterLeave。
    {
      global: {
        stubs: { transition: false },
        plugins: [createDictionaryPlugin(dictionaryConfig)],
      },
    }
  )
  return { controller, wrapper, dialogs }
}

/** 给编制流程提供与页面一致的独立台账和选中项。 */
function mountPlanOperations() {
  const rows = ref(createProductionPlans())
  const currentId = ref(rows.value[0].id)
  const selectedPlans = ref<ProductionPlan[]>([])
  const notice = ref('')
  return {
    ...mountController(() =>
      usePlanOperations({
        rows,
        currentId,
        line: ref('all'),
        selectedPlans,
        notice,
      })
    ),
    rows,
    currentId,
    selectedPlans,
    notice,
  }
}

/** 正常操作走真实确认按钮，异步离场后的回调另由公开 DialogReactive 协议验证。 */
async function clickDialog(
  title: string,
  text: string,
  clicks = 1
): Promise<void> {
  await flushPromises()
  const dialog = [...document.body.querySelectorAll('.n-dialog')]
    .filter(element => element.textContent?.includes(title))
    .at(-1)
  expect(dialog, `应显示 ${title} 确认弹窗`).toBeDefined()
  const button = [...dialog!.querySelectorAll('button')].find(
    element => element.textContent?.trim() === text
  )
  expect(button, `应提供 ${text} 按钮`).toBeDefined()
  for (let index = 0; index < clicks; index++) button!.click()
  await flushPromises()
}

/** 销售页面已有本地异步明细加载，按真实定时协议等待而不替换资源组件。 */
async function settleSales(): Promise<void> {
  await vi.advanceTimersByTimeAsync(150)
  await flushPromises()
}

test('四类页面使用真实已发布编辑器可启动，无需配置远端请求', () => {
  const plan = mountPlanOperations()
  const actual = mountController(useProductionActual)
  const sales = mountController(useBusinessWorkbench)
  const shipping = mountController(useShippingWorkbench)
  expect(plan.controller.editor.visible.value).toBe(false)
  expect(actual.controller.review.reviewEditor.visible.value).toBe(false)
  expect(sales.controller.ledger.editor.visible.value).toBe(false)
  expect(sales.controller.lines.editor.visible.value).toBe(false)
  expect(shipping.controller.tasks.editor.visible.value).toBe(false)
  for (const instance of [plan, actual, sales, shipping])
    instance.wrapper.unmount()
})

test.each([
  { title: '炉数下限', fields: { heats: 1 }, error: '' },
  { title: '炉数上限', fields: { heats: 20 }, error: '' },
  { title: '零炉', fields: { heats: 0 }, error: '请填写 1—20 炉' },
  { title: '小数炉数', fields: { heats: 1.5 }, error: '请填写 1—20 炉' },
  { title: '炉数超限', fields: { heats: 21 }, error: '请填写 1—20 炉' },
  { title: '客户仅填写空格', fields: { customer: '  ' }, error: '请填写客户' },
  { title: '交期留空', fields: { delivery: '' }, error: '交付日期不能为空' },
  { title: '闰日交期', fields: { delivery: '2028-02-29' }, error: '' },
])('计划编制校验 $title', async ({ fields, error }) => {
  const wrapper = mount(C_Form<ProductionPlan>, {
    props: {
      modelValue: {
        ...createProductionPlans()[0],
        ...fields,
      },
      options: PLAN_EDIT_FIELDS,
    },
  })

  try {
    if (fields.delivery) {
      await vi.waitFor(() =>
        expect(
          wrapper.getComponent(NDatePicker).get('input').element.value
        ).toBe(fields.delivery)
      )
    }
    const validation = wrapper.getComponent(NForm).vm.validate()
    if (error) {
      await expect(validation).rejects.toBeDefined()
      expect(wrapper.text()).toContain(error)
    } else {
      await expect(validation).resolves.toBeDefined()
    }
  } finally {
    wrapper.unmount()
  }
})

test('装车窗口校验失败保留草稿，重复提交只新增一个任务', async () => {
  const { controller: shipping, wrapper } =
    mountController(useShippingWorkbench)
  const { editor } = shipping.tasks
  const original = shipping.tasks.allRows[0]
  const taskCount = shipping.tasks.allRows.length

  try {
    shipping.tasks.actions[0].onClick?.()
    const draft = editor.model.value!
    const newTask = { ...draft, customer: '华东港务', window: '下午提货' }
    editor.setModel(newTask)
    expect(await editor.submit()).toBe(false)
    expect(shipping.tasks.allRows).toHaveLength(taskCount)
    expect(editor.visible.value).toBe(true)
    expect(editor.model.value).toEqual(newTask)
    editor.setModel({ ...newTask, window: '15:00 — 16:00' })
    expect(await Promise.all([editor.submit(), editor.submit()])).toEqual([
      true,
      false,
    ])
    expect(shipping.tasks.allRows).toHaveLength(taskCount + 1)
    expect(
      shipping.schedule.bookings.some(booking => booking.key === draft.id)
    ).toBe(true)

    shipping.tasks.config.actions.inline[0].onClick(original)
    expect(await editor.submit({ ...original, window: '10:00 — 09:00' })).toBe(
      false
    )
    expect(shipping.tasks.allRows[0].window).toBe(original.window)
    expect(
      shipping.schedule.bookings.some(booking => booking.key === original.id)
    ).toBe(true)
  } finally {
    wrapper.unmount()
  }
})

test('保存实际配载批次与车辆后，切任务和确认出厂均保留原装车快照', async () => {
  const { controller: shipping, wrapper } = mountController(
    useShippingWorkbench,
    view =>
      h('div', [
        h(C_Form<VehicleForm>, {
          ref: view.form,
          modelValue: view.vehicle.data,
          options: VEHICLE_FIELDS,
          config: view.vehicle.config,
        }),
        h(MachTable, {
          ref: view.inventory.grid.ref,
          rowData: view.inventory.rows,
          columnDefs: view.inventory.columns,
          rowKey: 'id',
          rowSelection:
            view.tasks.current?.status === 'waiting' ? 'multiple' : 'none',
        }),
      ])
  )
  try {
    await flushPromises()
    await shipping.inventory.grid.api.value?.whenReady()
    expect(shipping.schedule.conflictingOrders).toEqual(['DN-261029-002'])
    shipping.vehicle.data.gate = 'B-01'
    expect(shipping.schedule.conflictingOrders).toEqual([])
    const available = shipping.inventory.rows
    available[0].batch = '实际放行批次'
    available[0].weightKg -= 1
    available[1].weightKg += 1
    const snapshot = available.map(lot => ({ ...lot }))
    shipping.inventory.recommend()
    expect(shipping.inventory.matchedCount).toBe(3)
    expect(shipping.inventory.matchedKg).toBe(22800)
    shipping.vehicle.data.phone = ''
    await shipping.vehicle.assign()
    expect(wrapper.text()).toContain('请填写联系电话')
    shipping.vehicle.data.phone = '10000000001'
    await shipping.vehicle.assign()
    expect(shipping.tasks.current?.status).toBe('waiting')
    expect(wrapper.text()).toContain('请填写 11 位手机号')
    shipping.vehicle.data.phone = '123'
    await shipping.vehicle.assign()
    expect(shipping.tasks.current?.status).toBe('waiting')
    expect(wrapper.text()).toContain('请填写 11 位手机号')

    shipping.vehicle.data.phone = '13900001234'
    await shipping.vehicle.assign()
    expect(shipping.tasks.current).toMatchObject({
      status: 'loading',
      vehicle: { gate: 'B-01', phone: '13900001234' },
      cargoLots: snapshot,
    })
    expect(shipping.inventory.rows[0]).not.toBe(available[0])

    shipping.tasks.choose('SHIP-2')
    await flushPromises()
    expect(shipping.inventory.matchedCount).toBe(0)
    shipping.tasks.choose('SHIP-1')
    await flushPromises()
    expect(shipping.inventory.rows).toEqual(snapshot)

    shipping.depart()
    await clickDialog('确认车辆出厂', '确认出厂')
    expect(shipping.tasks.current?.status).toBe('departed')
    expect(shipping.inventory.rows).toEqual(snapshot)
    expect(shipping.inventory.matchedKg).toBe(22800)
  } finally {
    wrapper.unmount()
  }
})

test('详情字段绑定随查看记录切换自动翻译，保留原始订单编码', async () => {
  const { controller: sales, wrapper } = mountController(useBusinessWorkbench)
  const statusField: DescriptionField<OrderHeader> =
    sales.inspection.descriptions.find(field => field.key === 'status')!
  const formattedStatus = () => {
    const { order } = sales.inspection
    return order ? statusField.format?.(order.header) : undefined
  }
  expect(sales.inspection.order).toBeNull()
  const pending = sales.ledger.rows.find(row => row.status === 0)!
  const running = sales.ledger.rows.find(row => row.status === 1)!
  await sales.ledger.openDetail(pending)
  expect(formattedStatus()).toBe('待下达')
  await sales.ledger.openDetail(running)
  expect(formattedStatus()).toBe('执行中')
  expect(sales.inspection.order?.header.status).toBe(1)
  expect(pending.status).toBe(0)
  expect(running.status).toBe(1)
  wrapper.unmount()
})

test('炉次详情跨日可按开炉时刻排序、按显示文本筛选', async () => {
  const heats = createHeatSchedule({ ...createProductionPlans()[0], heats: 20 })
  const api = createGrid(document.createElement('div'), {
    rowData: heats.slice(15, 17).reverse(),
    columnDefs: HEAT_COLUMNS,
    rowKey: 'id',
    pagination: false,
  })
  try {
    await api.whenReady()
    api.sorting.setModel([{ colId: 'start', direction: 'asc' }])
    expect(api.rows.getAt(0)?.data?.start).toBe('23:30')
    expect(api.rows.getAt(1)?.data?.start).toBe('次日 00:30')
    api.filtering.setModel({
      start: {
        type: 'text',
        conditions: [{ match: 'contains', value: '00:30' }],
      },
    })
    expect(api.rows.getCount()).toBe(1)
    expect(api.rows.getAt(0)?.data?.start).toBe('次日 00:30')
  } finally {
    api.destroy()
  }
})

test('计划定位复用公开数据源分页，快捷关键字覆盖草稿但保留产线和浇次', async () => {
  const rows = createProductionPlans()
  const initialValues = createPlanPickerQuery('all')
  const source = createPlanPickerSource(rows, initialValues)
  const [first, second] = rows
  const { signal } = new AbortController()

  const secondPage = await source.request({
    page: 2,
    pageSize: 1,
    search: '',
    signal,
  })
  expect(secondPage.rows.map(row => row.id)).toEqual([second.id])
  expect(secondPage.total).toBe(rows.length)

  const filters = {
    ...initialValues,
    keyword: '无匹配条件',
    line: first.line,
    cast: ` ${first.cast} `,
  }
  const query = {
    page: 1,
    pageSize: 6,
    search: first.planNo,
    filters,
    signal,
  }
  const matching = await source.request(query)
  expect(matching.rows.map(row => row.id)).toEqual([first.id])
  const unmatched = await source.request({
    ...query,
    filters: { ...filters, cast: '无匹配浇次' },
  })
  expect(unmatched.total).toBe(0)
})

test('计划编辑副本取消不污染源记录，状态在弹窗打开后变化仍拒绝提交', async () => {
  const { controller: plan, rows } = mountPlanOperations()
  const source = { ...rows.value[0] }
  plan.editPlan(rows.value[0])
  plan.editor.setModel({ ...source, customer: '尚未提交' })
  plan.editor.close()
  expect(rows.value[0]).toEqual(source)
  plan.editPlan(rows.value[0])
  rows.value[0] = { ...rows.value[0], status: 'running' }
  expect(await plan.editor.submit({ ...source, customer: '迟到的修改' })).toBe(
    false
  )
  expect(rows.value[0].customer).toBe(source.customer)
  expect(plan.editor.visible.value).toBe(true)
})

test('明细弹窗绑定原订单，切换上下文后的提交不写另一个订单', async () => {
  vi.useFakeTimers()
  const { controller: sales } = mountController(useBusinessWorkbench)
  await vi.advanceTimersByTimeAsync(120)
  await flushPromises()
  await sales.lines.actions[0].onClick?.()
  const draft = { ...sales.lines.editor.model.value!, product: '迟到明细' }
  await sales.draft.chooseOrder('ORDER-2')
  expect(await sales.lines.editor.submit(draft)).toBe(false)
  await vi.advanceTimersByTimeAsync(120)
  await flushPromises()
  expect(sales.lines.rows.every(row => row.product !== '迟到明细')).toBe(true)
  expect(sales.draft.activeId).toBe('ORDER-2')
})

test('复核弹窗打开后又修改实绩，拒绝复核并保留真实测量', async () => {
  const { controller: actual } = mountController(useProductionActual)
  actual.review.reviewActions[0].onClick?.()
  actual.entry.model.carbon = 0.6
  expect(
    await actual.review.reviewEditor.submit({
      ...actual.review.reviewEditor.model.value!,
      note: '尚未保存，不能复核',
    })
  ).toBe(false)
  expect(actual.review.historyItems).toEqual([])
  expect(actual.entry.model.carbon).toBe(0.6)
  expect(actual.review.locked).toBe(false)
})

test('复制计划仅确认后新增独立待下达记录，取消不占号且重复确认不重复新增', async () => {
  const { controller: plan, currentId, rows, wrapper } = mountPlanOperations()
  const source = rows.value[2]
  const original = { ...source }
  plan.copyPlan(source)
  const confirmation = plan.confirmation.prompt
  plan.copyPlan(rows.value[0])
  expect(plan.editor.visible.value).toBe(false)
  expect(plan.confirmation.prompt).toBe(confirmation)
  expect(confirmation?.title).toBe('复制生产计划')
  expect(rows.value).toHaveLength(18)
  plan.confirmation.visible = false
  expect(plan.confirmation.visible).toBe(false)
  expect(rows.value).toHaveLength(18)

  plan.copyPlan(source)
  plan.confirmation.confirm()
  plan.confirmation.confirm()
  expect(rows.value).toHaveLength(19)
  const copy = rows.value.at(-1)!
  expect(copy).toMatchObject({
    ...original,
    id: 'PLAN-19',
    planNo: 'PP-20261029-019',
    status: 'draft',
  })
  expect(copy).not.toBe(source)
  expect(rows.value.find(row => row.id === source.id)).toEqual(original)
  expect(plan.editor.visible.value).toBe(false)
  expect(currentId.value).toBe(copy.id)

  plan.editPlan(copy)
  expect(await plan.editor.submit({ ...copy, customer: '副本客户' })).toBe(true)
  expect(rows.value.find(row => row.id === source.id)).toEqual(original)
  expect(rows.value.find(row => row.id === copy.id)?.customer).toBe('副本客户')
  wrapper.unmount()
})

test('计划确认前源记录删除或页面卸载，晚到的确认都不能新增', () => {
  const removed = mountPlanOperations()
  const source = removed.rows.value[0]
  removed.controller.copyPlan(source)
  removed.rows.value = removed.rows.value.filter(row => row.id !== source.id)
  removed.controller.confirmation.confirm()
  expect(removed.rows.value).toHaveLength(17)
  removed.wrapper.unmount()

  const disposed = mountPlanOperations()
  disposed.controller.copyPlan(disposed.rows.value[0])
  expect(disposed.controller.confirmation.visible).toBe(true)
  disposed.wrapper.unmount()
  disposed.controller.confirmation.confirm()
  expect(disposed.rows.value).toHaveLength(18)
})

test('下达确认只更新原计划中仍待下达的记录，实际下达数与台账一致', () => {
  const {
    controller: plan,
    rows,
    selectedPlans,
    notice,
  } = mountPlanOperations()
  const [first, second] = rows.value.filter(row => row.status === 'draft')
  selectedPlans.value = [first, second]
  expect(plan.readyToRelease.value).toBe(2)
  plan.releaseSelected()
  rows.value = rows.value.map(row =>
    row.id === first.id ? { ...row, status: 'running' } : row
  )
  plan.confirmation.confirm()
  expect(rows.value.find(row => row.id === first.id)?.status).toBe('running')
  expect(rows.value.find(row => row.id === second.id)?.status).toBe('issued')
  expect(notice.value).toContain('已下达 1 项')
})

test('台账表头筛选跨页统计，批量下达只包含筛选后的计划', async () => {
  const path = '/production-sales/production-plan'
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path, component: ProductionPlanPage }],
  })
  await router.push(path)
  const wrapper = mount(NMessageProvider, {
    attachTo: document.body,
    slots: { default: () => h(ProductionPlanPage) },
    global: {
      plugins: [createPinia(), router, setupMachTable],
      components: {
        C_ActionBar,
        C_DataPicker,
        C_Density,
        C_Descriptions,
        C_FormModal,
        C_FormSearch,
        C_Icon,
        C_Tree,
      },
    },
  })
  try {
    await flushPromises()
    const ledger = wrapper.get('[aria-label="排产计划台账"]')
    const table = ledger.getComponent(MachTable)
    const readyEvent = await vi.waitFor(() => {
      const event = table.emitted<[GridReadyEvent<ProductionPlan>]>('gridReady')
      expect(event).toHaveLength(1)
      return event![0][0]
    })
    const { api } = readyEvent
    api.pagination.setPageSize(2)
    api.selection.setById('PLAN-1')
    api.selection.setById('PLAN-7', true, false)
    api.filtering.setModel({
      line: { type: 'text', conditions: [{ match: 'equals', value: 'CC1' }] },
    })
    api.pagination.setPage(2)
    await flushPromises()
    expect(api.pagination.getPage()).toBe(2)
    expect(ledger.get('header').text()).toContain('6 项')
    expect(ledger.get('.plan-main-grid').classes()).not.toContain(
      'plan-main-grid--short'
    )
    expect(ledger.get('.plan-scope').text()).toContain('1 项可下达')
    const release = wrapper
      .findAll('button')
      .find(button => button.text() === '下达选中计划')
    expect(release).toBeDefined()
    await release!.trigger('click')
    await clickDialog('下达生产计划', '确认下达')
    expect(api.rows.getById('PLAN-1')?.data?.status).toBe('issued')
    expect(api.rows.getById('PLAN-7')?.data?.status).toBe('draft')
  } finally {
    wrapper.unmount()
  }
})

test('复制销售订单重建草稿和明细身份，保留零与三位金额，后续新增不携带复制明细', async () => {
  vi.useFakeTimers()
  const { controller: sales, dialogs } = mountController(useBusinessWorkbench)
  await settleSales()
  await sales.draft.chooseOrder('ORDER-3')
  await settleSales()
  const source = sales.ledger.rows.find(row => row.id === 'ORDER-3')!
  const original = { ...sales.draft.header }
  const originalLines = sales.lines.rows
  await sales.ledger.copy(source)
  await sales.ledger.copy(source)
  await flushPromises()
  expect(dialogs.value).toHaveLength(1)
  expect(dialogs.value[0].title).toBe('复制销售订单')
  expect(sales.ledger.editor.visible.value).toBe(false)
  await clickDialog('复制销售订单', '取消')
  await vi.waitFor(() => expect(dialogs.value).toHaveLength(0))
  expect(sales.ledger.rows).toHaveLength(18)

  await sales.ledger.copy(source)
  await clickDialog('复制销售订单', '确认复制')
  await settleSales()
  expect(sales.ledger.rows).toHaveLength(19)
  expect(sales.draft.header).toMatchObject({
    ...original,
    id: 'ORDER-19',
    orderNo: 'SO-2026-019',
    status: 0,
    progress: 0,
  })
  expect(sales.ledger.editor.visible.value).toBe(false)
  expect(sales.lines.rows.map(row => row.id)).toEqual([
    'ORDER-19-L01',
    'ORDER-19-L02',
    'ORDER-19-L03',
  ])
  expect(sales.lines.rows[0]).toMatchObject({ quantity: '0', amount: '1.005' })
  expect(sales.lines.rows[2].quantity).toBeNull()
  for (const [index, row] of sales.lines.rows.entries())
    expect(row).not.toBe(originalLines[index])
  sales.draft.header.note = '副本自己的修改'
  sales.lines.rows[0].amount = '2.005'
  await sales.draft.chooseOrder('ORDER-3')
  await sales.draft.discardAndSwitch()
  await settleSales()
  expect(sales.draft.header).toEqual(original)
  expect(sales.lines.rows[0].amount).toBe('1.005')

  await sales.ledger.actions[0].onClick?.()
  expect(sales.ledger.editor.visible.value).toBe(true)
  expect(sales.ledger.editor.model.value?.id).toBe('ORDER-20')
  expect(
    await sales.ledger.editor.submit({
      ...sales.ledger.editor.model.value!,
      customer: original.customer,
      contractNo: original.contractNo,
      section: original.section,
    })
  ).toBe(true)
  await settleSales()
  expect(sales.lines.rows).toEqual([])
})

test('销售复制在打开前及确认期间检查未保存草稿，不清空原输入或占用编号', async () => {
  vi.useFakeTimers()
  const { controller: sales, dialogs } = mountController(useBusinessWorkbench)
  await settleSales()
  const source = sales.ledger.rows[0]
  sales.draft.header.note = '先保留我的输入'
  await sales.ledger.copy(source)
  expect(dialogs.value).toHaveLength(0)
  expect(sales.draft.notice).toContain('请先保存或恢复当前订单')
  expect(sales.draft.header.note).toBe('先保留我的输入')
  expect(sales.ledger.rows).toHaveLength(18)

  sales.draft.restore()
  await settleSales()
  await sales.ledger.copy(source)
  await flushPromises()
  expect(dialogs.value).toHaveLength(1)
  sales.draft.header.note = '确认期间又填写的内容'
  await clickDialog('复制销售订单', '确认复制')
  expect(sales.ledger.rows).toHaveLength(18)
  expect(sales.draft.header.note).toBe('确认期间又填写的内容')
  expect(sales.draft.notice).toContain('请先保存或恢复当前订单')
  sales.draft.restore()
  await settleSales()
  await sales.ledger.actions[0].onClick?.()
  expect(sales.ledger.editor.model.value?.id).toBe('ORDER-19')
})

test('销售复制确认只消费一次，源记录删除或页面卸载后回调不写入', async () => {
  vi.useFakeTimers()
  const {
    controller: sales,
    wrapper,
    dialogs,
  } = mountController(useBusinessWorkbench)
  await settleSales()
  const source = sales.ledger.rows[0]
  await sales.ledger.copy(source)
  await clickDialog('复制销售订单', '确认复制', 2)
  await settleSales()
  await vi.waitFor(() => expect(dialogs.value).toHaveLength(0))
  expect(sales.ledger.rows).toHaveLength(19)
  expect(sales.ledger.editor.visible.value).toBe(false)

  await sales.ledger.copy(source)
  await flushPromises()
  const removedConfirm = dialogs.value.at(-1)!.onPositiveClick!
  sales.ledger.remove(source)
  await clickDialog('删除草稿订单', '确认删除')
  expect(sales.ledger.rows).toHaveLength(18)
  await removedConfirm(new MouseEvent('click'))
  expect(sales.ledger.rows).toHaveLength(18)

  await sales.ledger.copy(sales.ledger.rows[0])
  await flushPromises()
  const lateConfirm = dialogs.value.at(-1)!.onPositiveClick!
  wrapper.unmount()
  await lateConfirm(new MouseEvent('click'))
  expect(sales.ledger.rows).toHaveLength(18)
})
