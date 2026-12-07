/**
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-02 16:02:24
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2026-12-04 15:57:49
 * @FilePath: \Robot_Admin\src\views\production-sales\replica-demo\dispatch\data.ts
 * @Description: 炼钢计划、钢坯明细和本地调度操作
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import type {
  ActionItem,
  FormOption,
  SearchFormItem,
} from '@robot-admin/naive-ui-components'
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
import { useFormModalEditor } from '@robot-admin/naive-ui-components/workflows'
import { useComponentFeedback } from '@robot-admin/naive-ui-components/config'
import { STEEL_DEMO_FACTORY_OPTIONS } from '@/config/enums'
import { useDetailRecord } from '../useDetailRecord'

const PLAN_STATUS_TONES = {
  未生产: 'info',
  生产中: 'warning',
  已完工: 'success',
} as const
type PlanStatus = keyof typeof PLAN_STATUS_TONES

const PLAN_STATUS_OPTIONS = (
  Object.keys(PLAN_STATUS_TONES) as PlanStatus[]
).map(value => ({
  value,
  label: value,
}))
const DEFAULT_PLAN_STATUSES: PlanStatus[] = ['未生产', '生产中']

const emptyQuery = () => ({
  factory: 'YTS0',
  workOrder: null as string | null,
  planNo: '',
  heat: '',
  cast: '',
  order: '',
  status: [...DEFAULT_PLAN_STATUSES],
  date: null as string | null,
})
type PlanQuery = ReturnType<typeof emptyQuery>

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
      STEEL_DEMO_FACTORY_OPTIONS.find(factory => factory.value === value)
        ?.label ?? '',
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
const canCancelRelease = (row: Plan) => row.status === '未生产' && row.sent
const canReorderWith = (row: Plan, source: Plan) =>
  row.factory === source.factory && row.cast === source.cast && canSchedule(row)
export const PLAN_DRAG_POLICY: RowDragPolicy<Plan> = {
  canDrag: ({ node }) => Boolean(node.data && canSchedule(node.data)),
  canDrop: ({ node, targetNode }) =>
    Boolean(
      node.data &&
      targetNode?.data &&
      canReorderWith(targetNode.data, node.data)
    ),
}
const planIds = (targets: readonly Plan[]) => targets.map(row => row.id)
const castNumbers = (targets: readonly Plan[]) => [
  ...new Set(targets.map(row => row.cast)),
]

/** 工单变更仅允许由一条生产中的已下达计划发起。 */
function getOrderSource(targets: readonly Plan[]) {
  const [source] = targets
  return targets.length === 1 && source?.status === '生产中' && source.sent
    ? source
    : undefined
}

/** 统合要求两组浇次，且所有计划均未生产、未下达。 */
function canMerge(targets: readonly Plan[]): boolean {
  const [source] = targets
  return (
    !!source &&
    castNumbers(targets).length === 2 &&
    targets.every(
      row =>
        canSchedule(row) &&
        row.grade === source.grade &&
        row.product === source.product
    )
  )
}

/** 完整匹配工厂、工单和日期，业务编号支持部分匹配。 */
function matchesPlan(row: Plan, query: PlanQuery) {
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
  const message = useComponentFeedback()
  const plans = ref(createPlans())
  const query = ref(emptyQuery())
  const applied = ref(emptyQuery())
  const rows = computed(() =>
    plans.value.filter(row => matchesPlan(row, applied.value))
  )
  const { active, showDetail } = useDetailRecord(rows)
  const details = computed(() =>
    active.value ? createSlabs(active.value) : []
  )
  const table = useMachTable<Plan>({ selection: true })
  const detailTable = useMachTable<Slab>()
  watch(
    () => active.value?.id,
    () => detailTable.api.value?.pagination.setPage(1)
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

  const searchFields = computed<SearchFormItem<PlanQuery>[]>(() => [
    {
      prop: 'factory',
      type: 'select',
      label: '工厂',
      defaultValue: 'YTS0',
      list: STEEL_DEMO_FACTORY_OPTIONS,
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
      defaultValue: DEFAULT_PLAN_STATUSES,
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

  /** 按原顺序重新读取整批计划，任何一条缺失时整批作废。 */
  function readPlanBatch(ids: readonly string[]) {
    const batch = ids.map(id => plans.value.find(row => row.id === id))
    return batch.every(row => row !== undefined) ? batch : undefined
  }

  /** 目标计划必须同厂、同产品，且仍未生产、未下达。 */
  function getOrderTargets(source: Plan | undefined): Plan[] {
    if (!source) return []
    return plans.value.filter(
      row =>
        row.factory === source.factory &&
        row.product === source.product &&
        canSchedule(row)
    )
  }
  let nextCast = 6

  /** 应用当前查询并重新定位首条计划。 */
  function search(params: PlanQuery) {
    const api = table.api.value
    api?.selection.clear()
    applied.value = params
    showDetail()
    api?.pagination.setPage(1)
  }

  /** 按主键更新计划，避免遗漏未勾选的明细关系。 */
  function updateRows(targets: readonly Plan[], update: Partial<Plan>) {
    const ids = new Set(targets.map(row => row.id))
    plans.value = plans.value.map(row =>
      ids.has(row.id) ? { ...row, ...update } : row
    )
  }

  /** 确认时按行键复核整批计划，任一计划不符合条件时取消本次操作。 */
  function confirmAction(
    label: string,
    isAllowed: (targets: readonly Plan[]) => boolean,
    hint: string,
    apply: (targets: readonly Plan[]) => void
  ) {
    return runAction(isAllowed, hint, async targets => {
      const ids = planIds(targets)
      const confirmed = await message.confirm({
        title: label,
        content: `确定对选中的 ${ids.length} 条计划执行${label}吗？`,
      })
      if (!confirmed) return

      const latest = readPlanBatch(ids)
      if (!latest || !isAllowed(latest)) {
        message.warning(hint)
        return
      }
      apply(latest)
      message.success(`${label}完成`)
    })
  }

  /** 工单和订单绑定同时互换，钢坯明细随所属计划更新。 */
  function saveWorkOrder(targets: readonly Plan[], value: string | null) {
    const source = getOrderSource(targets)
    const target = getOrderTargets(source).find(row => row.id === value)
    if (!source || !target) {
      message.warning('请选择有效的目标计划号')
      return false
    }
    const { workOrder, order, orderItem } = source
    plans.value = plans.value.map(row => {
      if (row.id === source.id) {
        return {
          ...row,
          workOrder: target.workOrder,
          order: target.order,
          orderItem: target.orderItem,
        }
      }
      return row.id === target.id
        ? { ...row, workOrder, order, orderItem }
        : row
    })
    message.success('工单已变更')
    return true
  }

  /** 统合只迁移本次勾选的计划，未勾选的计划仍在原浇次。 */
  function mergeCast(targets: readonly Plan[], cast: string | null): boolean {
    if (!cast || !canMerge(targets) || !castNumbers(targets).includes(cast)) {
      message.warning('目标浇次号必须属于本次所选计划')
      return false
    }
    updateRows(targets, { cast })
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

  /** 分割后原浇次至少保留一条计划。 */
  function canSplit(targets: readonly Plan[]): boolean {
    const [source] = targets
    return (
      !!source &&
      targets.every(row => canReorderWith(row, source)) &&
      plans.value.some(
        row =>
          row.factory === source.factory &&
          row.cast === source.cast &&
          !targets.includes(row)
      )
    )
  }

  /** 把选中的计划移到新浇次，保留未受影响的行对象。 */
  function splitCast(targets: readonly Plan[]) {
    const cast = `JC${26120200 + nextCast++}`
    const ids = new Set(planIds(targets))
    const retained = plans.value.filter(row => !ids.has(row.id))
    const moved = targets.map(row => ({ ...row, cast }))
    plans.value = [...retained, ...moved].map((row, index) =>
      row.sequence === index + 1 ? row : { ...row, sequence: index + 1 }
    )
  }

  /** 操作入口始终可用，点击后按当前勾选和计划状态反馈。 */
  function runAction(
    isAllowed: (targets: readonly Plan[]) => boolean,
    hint: string,
    run: (targets: readonly Plan[]) => void | Promise<void>
  ) {
    return () => {
      const ids = planIds(selection.value)
      if (!ids.length) {
        message.warning('请先勾选要操作的计划')
        return
      }
      const targets = readPlanBatch(ids)
      if (!targets || !isAllowed(targets)) {
        message.warning(hint)
        return
      }
      return run(targets)
    }
  }

  type Edit = {
    kind: 'order' | 'cast'
    value: string | null
    planIds: string[]
  }
  const { editor, open } = useFormModalEditor(
    ({ kind, value, planIds }: Edit) => {
      const targets = readPlanBatch(planIds)
      if (!targets) {
        message.warning('所选计划已变更，请重新勾选')
        return false
      }
      return kind === 'order'
        ? saveWorkOrder(targets, value)
        : mergeCast(targets, value)
    }
  )
  const editFields = computed<FormOption<Edit>[]>(() => {
    const edit = editor.model.value
    const isOrder = edit?.kind === 'order'
    const targets = edit ? (readPlanBatch(edit.planIds) ?? []) : []
    const options = isOrder
      ? getOrderTargets(getOrderSource(targets)).map(row => ({
          value: row.id,
          label: `${row.planNo}（工单 ${row.workOrder}）`,
        }))
      : castNumbers(targets).map(value => ({ value, label: value }))
    return [
      {
        prop: 'value',
        type: 'select',
        label: isOrder ? '目标计划号' : '目标浇次号',
        placeholder: isOrder ? '请选择目标计划号' : '请选择要保留的浇次号',
        required: true,
        children: options,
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
      icon: 'mdi:send-outline',
      onClick: confirmAction(
        '指示下达',
        targets => targets.every(canSchedule),
        '请勾选未生产、未下达的计划',
        targets => updateRows(targets, { sent: true })
      ),
    },
    {
      key: 'cancel-release',
      label: '指示取消',
      type: 'default',
      icon: 'mdi:close',
      onClick: confirmAction(
        '指示取消',
        targets => targets.every(canCancelRelease),
        '请勾选已下达且尚未生产的计划',
        targets => updateRows(targets, { sent: false })
      ),
    },
    {
      key: 'split-cast',
      label: '浇次号分割',
      type: 'warning',
      icon: 'mdi:compare-horizontal',
      buttonProps: { ghost: true },
      onClick: confirmAction(
        '浇次号分割',
        canSplit,
        '请勾选同一浇次的未下达计划，并在原浇次至少保留一条',
        splitCast
      ),
    },
    {
      key: 'merge-cast',
      label: '浇次号统合',
      type: 'warning',
      icon: 'mdi:checkbox-multiple-marked-outline',
      buttonProps: { ghost: true },
      onClick: runAction(
        canMerge,
        '请选择两个浇次中钢种和产品类型相同的未下达计划',
        targets => {
          open(
            {
              kind: 'cast',
              value: castNumbers(targets)[0],
              planIds: planIds(targets),
            },
            '浇次号统合'
          )
        }
      ),
    },
    {
      key: 'change-work-order',
      label: '工单变更',
      type: 'warning',
      icon: 'mdi:swap-horizontal',
      buttonProps: { ghost: true },
      onClick: runAction(
        targets => Boolean(getOrderSource(targets)),
        '请只勾选一条生产中且已下达的计划',
        targets => {
          if (!getOrderTargets(getOrderSource(targets)).length) {
            message.warning('暂无产品类型相同且未生产、未下达的目标计划')
            return
          }
          open(
            { kind: 'order', value: null, planIds: planIds(targets) },
            '工单变更'
          )
        }
      ),
    },
    {
      key: 'return-plan',
      label: '计划退回',
      type: 'warning',
      icon: 'mdi:restore',
      buttonProps: { ghost: true },
      onClick: confirmAction(
        '计划退回',
        targets => targets.every(canSchedule),
        '请勾选未生产、未下达的计划',
        targets => {
          const ids = new Set(planIds(targets))
          plans.value = plans.value.filter(row => !ids.has(row.id))
        }
      ),
    },
  ]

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
      active,
      selection,
      selectedTotals,
      select: ({ rowNode }: RowClickEvent<Plan>) =>
        showDetail(rowNode.data?.id),
      reorder,
      rows,
      rowStyles,
    },
    detailRows: details,
  })
  return { table, detailTable, page, editor, editFields }
}
