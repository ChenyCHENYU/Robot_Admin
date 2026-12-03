/**
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-02 16:02:24
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2026-12-03 09:07:05
 * @FilePath: \Robot_Admin\src\views\production-sales\replica-demo\dispatch\data.ts
 * @Description: 炼钢计划、钢坯明细和本地调度操作
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import type { SearchFormItem } from '@robot-admin/naive-ui-components/C_FormSearch'
import {
  defineVueColumns,
  dragColumn,
  selectionColumn,
  useMachTable,
  type RowClickEvent,
  type RowDragEndEvent,
  type RowDragPolicy,
  type RowStyleRule,
} from '@agile-team/mach-table-vue'
import { reorderRows } from '@agile-team/mach-table-vue/ordering'
import type { ActionItem } from '@robot-admin/naive-ui-components/C_ActionBar'
import { useComponentFeedback } from '@robot-admin/naive-ui-components/config'
import type { FormOption } from '@robot-admin/naive-ui-components/C_Form'
import { useFormModalEditor } from '@robot-admin/naive-ui-components/C_FormModal'
import { actionIcons } from '../../shared/actionIcons'
import { FACTORIES } from '../presentation'

const PLAN_STATUS_TONES = {
  未生产: 'info',
  生产中: 'warning',
  已完工: 'success',
} as const
type PlanStatus = keyof typeof PLAN_STATUS_TONES

const PLAN_STATUS_OPTIONS = (['未生产', '生产中', '已完工'] as const).map(
  value => ({ value, label: value })
)

const emptyQuery = () => ({
  factory: 'YTS0',
  workOrder: null as string | null,
  planNo: '',
  heat: '',
  cast: '',
  order: '',
  status: ['未生产', '生产中'] as PlanStatus[],
  date: null as string | null,
})

const createPlans = () =>
  Array.from({ length: 15 }, (_, index) => {
    const sequence = index + 1
    const batch = Math.floor(index / 3) + 1
    const status: PlanStatus =
      index === 0 ? '已完工' : index < 4 ? '生产中' : '未生产'
    return {
      id: `plan-${sequence}`,
      factory: index < 13 ? 'YTS0' : 'DEMO2',
      workOrder: `WO261202-${batch.toString().padStart(2, '0')}`,
      task: `RW261202-${200 + sequence}`,
      planNo: `JH261202-${100 + sequence}`,
      heat: status === '未生产' ? '' : `L261202-${40 + sequence}`,
      cast: `JC261202-${batch.toString().padStart(2, '0')}`,
      grade: ['Q355B', '42CrMo', '20CrMnTi'][index % 3],
      order: `SO261127-${200 + batch}`,
      orderItem: (1 + (index % 3)) * 10,
      status,
      date: '2026-12-02',
      sequence,
      targetWeight: 95 + 2 * (index % 3),
      count: 12 + (index % 3),
      weight: 93 + 2.25 * (index % 3),
      product: index % 3 === 0 ? '矩形坯' : '方坯',
      route: index % 3 === 0 ? '电炉 → LF → VOD → 连铸' : '电炉 → LF → 连铸',
      actualRoute: status === '未生产' ? '' : '电炉 → LF → 连铸',
      process: status === '未生产' ? '' : '连铸',
      plannedStart: `2026-12-02 ${(6 + index).toString().padStart(2, '0')}:00`,
      plannedEnd: `2026-12-02 ${(8 + index).toString().padStart(2, '0')}:00`,
      sent: index < 5,
      confirmed: status === '已完工',
    }
  })

type Plan = ReturnType<typeof createPlans>[number]

/** 从同一条计划生成钢坯，工单变更后明细同步更新。 */
function createSlabs(plan: Plan) {
  return Array.from({ length: plan.count }, (_, index) => ({
    id: `${plan.id}-slab-${index + 1}`,
    workOrder: plan.workOrder,
    planNo: plan.planNo,
    slab: `${plan.planNo.slice(2)}-${(index + 1).toString().padStart(2, '0')}`,
    material: `WL-${plan.grade}-01`,
    name: `${plan.grade} ${plan.product}`,
    grade: plan.grade,
    size1: 200,
    size2: plan.product === '矩形坯' ? 240 : 200,
    size3: 0,
    length: 6000,
    weight: Math.round((plan.weight / plan.count) * 1000) / 1000,
    order: plan.order,
    orderItem: plan.orderItem,
    macro: index === 0 ? '是' : '否',
    cut: '否',
    product: plan.product,
  }))
}

type Slab = ReturnType<typeof createSlabs>[number]

export const PLAN_COLUMNS = defineVueColumns<Plan>([
  dragColumn({ width: 38 }),
  selectionColumn({ width: 38 }),
  {
    field: 'factory',
    headerName: '工厂',
    valueFormatter: ({ value }) =>
      FACTORIES.find(factory => factory.value === value)?.label ?? '',
  },
  { field: 'workOrder', headerName: '工单号' },
  { field: 'task', headerName: '生产任务号' },
  { field: 'planNo', headerName: '计划号' },
  { field: 'heat', headerName: '实绩炉号' },
  { field: 'cast', headerName: '浇次号' },
  { field: 'grade', headerName: '钢种' },
  { field: 'order', headerName: '订单号' },
  { field: 'orderItem', headerName: '订单项次' },
  {
    field: 'status',
    headerName: '计划状态',
    status: PLAN_STATUS_TONES,
  },
  { field: 'date', headerName: '单据日期' },
  { field: 'sequence', headerName: '生产顺序' },
  {
    field: 'targetWeight',
    headerName: '目标钢水重',
  },
  { field: 'count', headerName: '支数' },
  { field: 'weight', headerName: '重量（t）' },
  { field: 'product', headerName: '产品类型' },
  { field: 'route', headerName: '计划精炼路径' },
  { field: 'actualRoute', headerName: '实际精炼路径' },
  { field: 'process', headerName: '当前工序' },
  { field: 'plannedStart', headerName: '计划开始时间' },
  { field: 'plannedEnd', headerName: '计划结束时间' },
  {
    field: 'sent',
    headerName: 'L2下发标识',
    valueFormatter: ({ value }) => (value ? '已下达' : '未下达'),
  },
  {
    field: 'confirmed',
    headerName: '炉次确认标识',
    valueFormatter: ({ value }) => (value ? '已确认' : '未确认'),
  },
])

export const SLAB_COLUMNS = defineVueColumns<Slab>([
  { field: 'workOrder', headerName: '工单号' },
  { field: 'planNo', headerName: '计划号', pinned: 'left' },
  { field: 'slab', headerName: '钢坯号' },
  { field: 'material', headerName: '物料编码' },
  { field: 'name', headerName: '物料名称' },
  { field: 'grade', headerName: '钢种' },
  { field: 'size1', headerName: '尺寸1（mm）' },
  { field: 'size2', headerName: '尺寸2（mm）' },
  { field: 'size3', headerName: '尺寸3（mm）' },
  { field: 'length', headerName: '长度（mm）' },
  { field: 'weight', headerName: '重量（t）' },
  { field: 'order', headerName: '订单号' },
  { field: 'orderItem', headerName: '订单项次' },
  { field: 'macro', headerName: '是否低倍' },
  { field: 'cut', headerName: '切割标识' },
  { field: 'product', headerName: '产品类型' },
])

const PLAN_ROW_STYLES: readonly RowStyleRule<Plan>[] = [
  { when: ({ data }) => data.status === '已完工', tone: 'success' },
  { when: ({ data }) => data.status === '生产中', tone: 'danger' },
  {
    when: ({ data }) => data.status === '未生产' && data.sent,
    tone: 'warning',
  },
]

const canSchedule = (row: Plan) => row.status === '未生产' && !row.sent
const canReorderWith = (row: Plan, source: Plan) =>
  row.factory === source.factory && row.cast === source.cast && canSchedule(row)

/** 完整匹配工厂、工单和日期，业务编号支持部分匹配。 */
function matchesPlan(row: Plan, query: ReturnType<typeof emptyQuery>) {
  return (
    row.factory === query.factory &&
    (!query.workOrder || row.workOrder === query.workOrder) &&
    (!query.date || row.date === query.date) &&
    (!query.status.length || query.status.includes(row.status)) &&
    PLAN_QUERY_TEXT.every(({ key }) => row[key].includes(query[key].trim()))
  )
}

const PLAN_QUERY_TEXT = [
  { key: 'planNo', label: '计划号' },
  { key: 'heat', label: '实绩炉号' },
  { key: 'cast', label: '浇次号' },
  { key: 'order', label: '订单号' },
] as const

/** 依查询结果联动钢坯，所有调度动作只修改演示台账。 */
export function useDispatchDemo() {
  const { confirm } = useComponentFeedback()
  const message = useMessage()
  const plans = ref(createPlans())
  const query = ref(emptyQuery())
  const applied = ref(emptyQuery())
  const rows = computed(() =>
    plans.value.filter(row => matchesPlan(row, applied.value))
  )
  const activeId = ref('')
  const active = computed(
    () => rows.value.find(row => row.id === activeId.value) ?? rows.value[0]
  )
  const details = computed(() =>
    active.value ? createSlabs(active.value) : []
  )
  const table = useMachTable<Plan>({ selection: true })
  const detailTable = useMachTable<Slab>()
  watch(
    () => active.value?.id,
    () => detailTable.api.value?.view.resetInteraction(),
    { flush: 'post' }
  )
  const selection = table.selectedRows
  const rowStyles = computed<readonly RowStyleRule<Plan>[]>(() => {
    const id = active.value?.id
    return [
      {
        when: ({ data }) => data.id === id,
        backgroundColor: 'var(--mach-row-selected-bg)',
      },
      ...PLAN_ROW_STYLES,
    ]
  })
  const workOrders = computed(() =>
    [
      ...new Set(
        plans.value
          .filter(row => row.factory === query.value.factory)
          .map(row => row.workOrder)
      ),
    ].map(value => ({ label: value, value }))
  )

  const searchFields = computed<
    SearchFormItem<ReturnType<typeof emptyQuery>>[]
  >(() => [
    {
      prop: 'factory',
      type: 'select',
      label: '工厂',
      defaultValue: 'YTS0',
      list: FACTORIES,
      attrs: { clearable: false },
    },
    {
      prop: 'workOrder',
      type: 'select',
      label: '工单号',
      list: workOrders.value,
      attrs: { filterable: true },
    },
    ...PLAN_QUERY_TEXT.map(({ key, label }) => ({
      prop: key,
      label,
      type: 'input' as const,
    })),
    {
      prop: 'status',
      type: 'select',
      label: '计划状态',
      defaultValue: emptyQuery().status,
      list: PLAN_STATUS_OPTIONS,
      attrs: { multiple: true, maxTagCount: 1 },
    },
    {
      prop: 'date',
      type: 'date',
      label: '单据日期',
      valueMode: 'formatted',
      attrs: { valueFormat: 'yyyy-MM-dd' },
    },
  ])

  watch(
    () => query.value.factory,
    () => {
      if (
        !workOrders.value.some(option => option.value === query.value.workOrder)
      )
        query.value.workOrder = null
    }
  )

  const sourceOrder = computed(() => {
    const [row] = selection.value
    return selection.value.length === 1 && row?.status === '生产中' && row.sent
      ? row
      : undefined
  })
  const orderTargets = computed(() => {
    const source = sourceOrder.value
    if (!source) return []
    return plans.value.filter(
      row =>
        row.factory === source.factory &&
        row.product === source.product &&
        canSchedule(row)
    )
  })
  const orderOptions = computed(() =>
    orderTargets.value.map(row => ({
      value: row.id,
      label: `${row.planNo}（工单 ${row.workOrder}）`,
    }))
  )
  const castOptions = computed(() =>
    [...new Set(selection.value.map(row => row.cast))].map(value => ({
      value,
      label: value,
    }))
  )
  let nextCast = 6

  /** 应用当前查询并重新定位首条计划。 */
  function search(params: ReturnType<typeof emptyQuery>) {
    table.api.value?.view.resetInteraction()
    applied.value = params
    activeId.value = ''
  }

  /** 按主键更新计划，避免遗漏未勾选的明细关系。 */
  function updateRows(targets: readonly Plan[], update: Partial<Plan>) {
    const ids = new Set(targets.map(row => row.id))
    plans.value = plans.value.map(row =>
      ids.has(row.id) ? { ...row, ...update } : row
    )
  }

  /** 确认后只修改打开弹窗时选定的计划。 */
  async function confirmAction(
    label: string,
    apply: (targets: readonly Plan[]) => void
  ) {
    const targets = selection.value
    if (!targets.length) return
    const accepted = await confirm({
      type: 'warning',
      title: label,
      content: `确定对选中的 ${targets.length} 条计划执行${label}吗？`,
    })
    if (accepted) {
      apply(targets)
      message.success(`${label}完成`)
    }
  }

  /** 工单和订单绑定同时互换，钢坯明细随所属计划更新。 */
  function saveWorkOrder(value: string | null): boolean {
    const source = sourceOrder.value
    const target = orderTargets.value.find(row => row.id === value)
    if (!source || !target) {
      message.warning('请选择有效的目标计划号')
      return false
    }
    const { workOrder, order, orderItem } = source
    updateRows([source], {
      workOrder: target.workOrder,
      order: target.order,
      orderItem: target.orderItem,
    })
    updateRows([target], { workOrder, order, orderItem })
    message.success('工单已变更')
    return true
  }

  /** 统合只迁移本次勾选的计划，未勾选的计划仍在原浇次。 */
  function mergeCast(cast: string | null): boolean {
    if (
      !canMerge.value ||
      !castOptions.value.some(option => option.value === cast) ||
      !cast
    ) {
      message.warning('目标浇次号必须属于本次所选计划')
      return false
    }
    updateRows(selection.value, { cast })
    message.success('浇次号统合完成')
    return true
  }

  const selectedTotals = computed(() =>
    selection.value.reduce(
      (total, row) => ({
        count: total.count + row.count,
        weight: total.weight + row.weight,
      }),
      { count: 0, weight: 0 }
    )
  )

  const canEditSelection = computed(
    () => selection.value.length > 0 && selection.value.every(canSchedule)
  )
  const canSplit = computed(() => {
    const [source] = selection.value
    const selectedIds = new Set(selection.value.map(row => row.id))
    return (
      canEditSelection.value &&
      castOptions.value.length === 1 &&
      plans.value.some(
        row =>
          row.factory === source.factory &&
          row.cast === source.cast &&
          !selectedIds.has(row.id)
      )
    )
  })
  const canMerge = computed(() => {
    const [source] = selection.value
    return (
      canEditSelection.value &&
      castOptions.value.length === 2 &&
      selection.value.every(
        row => row.grade === source.grade && row.product === source.product
      )
    )
  })
  /** 操作入口始终可用，点击后按当前勾选和计划状态反馈。 */
  function runAction(
    isAllowed: () => boolean,
    hint: string,
    run: () => void | Promise<void>
  ) {
    return () => {
      if (!selection.value.length) {
        message.warning('请先勾选要操作的计划')
        return
      }
      if (!isAllowed()) {
        message.warning(hint)
        return
      }
      return run()
    }
  }

  type Edit = { kind: 'order' | 'cast'; value: string | null }
  const { editor, open } = useFormModalEditor(({ kind, value }: Edit) =>
    kind === 'order' ? saveWorkOrder(value) : mergeCast(value)
  )
  const editFields = computed<FormOption<Edit>[]>(() => {
    const isOrder = editor.model.value?.kind === 'order'
    return [
      {
        prop: 'value',
        type: 'select',
        label: isOrder ? '目标计划号' : '目标浇次号',
        placeholder: isOrder ? '请选择目标计划号' : '请选择要保留的浇次号',
        required: true,
        children: isOrder ? orderOptions.value : castOptions.value,
        attrs: {
          filterable: isOrder,
          clearable: isOrder,
          virtualScroll: false,
        },
      },
    ]
  })

  const toolbar: ActionItem[] = [
    {
      key: 'release',
      label: '指示下达',
      type: 'primary',
      buttonProps: {
        renderIcon: actionIcons.sendOutline,
      },
      onClick: runAction(
        () => canEditSelection.value,
        '请勾选未生产、未下达的计划',
        () =>
          confirmAction('指示下达', targets =>
            updateRows(targets, { sent: true })
          )
      ),
    },
    {
      key: 'cancel-release',
      label: '指示取消',
      type: 'default',
      buttonProps: { renderIcon: actionIcons.close },
      onClick: runAction(
        () => selection.value.every(row => row.status === '未生产' && row.sent),
        '请勾选已下达且尚未生产的计划',
        () =>
          confirmAction('指示取消', targets =>
            updateRows(targets, { sent: false })
          )
      ),
    },
    {
      key: 'split-cast',
      label: '浇次号分割',
      type: 'warning',
      buttonProps: {
        renderIcon: actionIcons.compareHorizontal,
      },
      onClick: runAction(
        () => canSplit.value,
        '请勾选同一浇次的未下达计划，并在原浇次至少保留一条',
        () =>
          confirmAction('浇次号分割', targets => {
            const cast = `JC${26120200 + nextCast++}`
            const ids = new Set(targets.map(row => row.id))
            const retained = plans.value.filter(row => !ids.has(row.id))
            const moved = targets.map(row => ({ ...row, cast }))
            plans.value = [...retained, ...moved].map((row, index) => ({
              ...row,
              sequence: index + 1,
            }))
          })
      ),
    },
    {
      key: 'merge-cast',
      label: '浇次号统合',
      type: 'warning',
      buttonProps: {
        renderIcon: actionIcons.checkboxMultipleMarkedOutline,
      },
      onClick: runAction(
        () => canMerge.value,
        '请选择两个浇次中钢种和产品类型相同的未下达计划',
        () => {
          open(
            { kind: 'cast', value: castOptions.value[0].value },
            '浇次号统合'
          )
        }
      ),
    },
    {
      key: 'change-work-order',
      label: '工单变更',
      type: 'warning',
      buttonProps: {
        renderIcon: actionIcons.swapHorizontal,
      },
      onClick: runAction(
        () => Boolean(sourceOrder.value),
        '请只勾选一条生产中且已下达的计划',
        () => {
          if (!orderTargets.value.length) {
            message.warning('暂无产品类型相同且未生产、未下达的目标计划')
            return
          }
          open({ kind: 'order', value: null }, '工单变更')
        }
      ),
    },
    {
      key: 'return-plan',
      label: '计划退回',
      type: 'warning',
      buttonProps: {
        renderIcon: actionIcons.restore,
      },
      onClick: runAction(
        () => canEditSelection.value,
        '请勾选未生产、未下达的计划',
        () =>
          confirmAction('计划退回', targets => {
            const ids = new Set(targets.map(row => row.id))
            plans.value = plans.value.filter(row => !ids.has(row.id))
          })
      ),
    },
  ]

  const dragPolicy: RowDragPolicy<Plan> = {
    canDrag: ({ node }) => Boolean(node.data && canSchedule(node.data)),
    canDrop: ({ node, targetNode }) =>
      Boolean(
        node.data &&
        targetNode?.data &&
        canReorderWith(targetNode.data, node.data)
      ),
  }

  /** 只调整参与排序的生产顺序，计划号、实绩与钢坯明细随计划保留。 */
  function reorder({ intent, rowNode }: RowDragEndEvent<Plan>) {
    const source = rowNode.data
    if (!source || !intent?.targetId || intent.position === 'inside') return
    if (intent.targetId === source.id) return
    const slots = rows.value.filter(row => canReorderWith(row, source))
    const slotIds = new Set(slots.map(row => row.id))
    if (!slotIds.has(source.id) || !slotIds.has(intent.targetId)) return
    const { after, changed } = reorderRows(
      slots,
      {
        rowIds: [source.id],
        targetId: intent.targetId,
        position: intent.position,
      },
      { rowKey: 'id' }
    )
    if (!changed) return

    const planBySlot = new Map(
      slots.map((slot, index) => [slot.id, after[index]])
    )
    plans.value = plans.value.map(slot => {
      const plan = planBySlot.get(slot.id)
      return plan && plan !== slot ? { ...plan, sequence: slot.sequence } : slot
    })
    message.success('顺序已更新')
  }

  const page = reactive({
    query,
    search,
    searchFields,
    toolbar,
    ledger: {
      rows,
      active,
      details,
      selection,
      selectedTotals,
      rowStyles,
      dragPolicy,
      reorder,
      click: (event: RowClickEvent<Plan>) => {
        activeId.value = event.rowNode.data?.id ?? ''
      },
    },
  })
  return { table, detailTable, page, editor, editFields }
}
