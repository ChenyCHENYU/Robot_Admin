/**
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-02 16:16:00
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2026-12-03 10:37:00
 * @FilePath: \Robot_Admin\src\views\production-sales\replica-demo\heat-confirm\data.ts
 * @Description: 炉次确认、物件表检和本地回退规则
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import type { SearchFormItem } from '@robot-admin/naive-ui-components/C_FormSearch'
import {
  defineVueColumns,
  selectionColumn,
  type RowClickEvent,
  useMachTable,
  type VueColDef,
} from '@agile-team/mach-table-vue'
import type { ActionItem } from '@robot-admin/naive-ui-components/C_ActionBar'
import { actionIcons, BUSINESS_DIALOG_BUTTONS } from '../../shared/actionIcons'
import { FACTORIES } from '../presentation'

type Inspection = '未申请' | '待处理' | '已提交'

interface Heat {
  id: string
  cast: string
  sequence: number
  plan: string
  heat: string
  workOrder: string
  grade: string
  product: string
  planStatus: string
  confirmed: boolean
  inspection: Inspection
  available: boolean
  route: string
  target: number
  count: number
  weight: number
  date: string
  operator: string
  confirmedAt: string
  cancelled: boolean
}

type HeatItem = Heat & { piece: string }

const startingInspection: Inspection[] = ['已提交', '待处理']

const seedHeats = (): Heat[] =>
  Array.from({ length: 12 }, (_, index) => ({
    id: `heat-${index + 1}`,
    cast: `JC261202-0${Math.floor(index / 3) + 1}`,
    sequence: (index % 3) + 1,
    plan: `JH261202-${101 + index}`,
    heat: `L261202-${41 + index}`,
    workOrder: `WO261202-0${Math.floor(index / 3) + 1}`,
    grade: index % 2 ? '42CrMo' : 'Q355B',
    product: index % 2 ? '方坯' : '矩形坯',
    planStatus: index < 8 ? '已完工' : '生产中',
    confirmed: index < 2,
    inspection: startingInspection[index] ?? '未申请',
    available: index < 8,
    route: index % 2 ? '电炉 → LF → 连铸' : '电炉 → LF → VOD → 连铸',
    target: 98,
    count: index < 8 ? 12 : 0,
    weight: index < 8 ? 94.125 + index * 0.25 : 0,
    date: '2026-12-02',
    operator: index < 2 ? '演示操作员' : '',
    confirmedAt: index < 2 ? '2026-12-02 09:20' : '',
    cancelled: false,
  }))

const heatColumns = <TRow extends Heat>(pinHeat = false): VueColDef<TRow>[] => [
  { field: 'cast', headerName: '连浇号' },
  { field: 'sequence', headerName: '连浇内炉序号' },
  { field: 'plan', headerName: '计划号' },
  {
    field: 'heat',
    headerName: '实绩炉号',
    pinned: pinHeat ? 'left' : undefined,
  },
  { field: 'workOrder', headerName: '工单号' },
  { field: 'grade', headerName: '钢种' },
  { field: 'product', headerName: '产品类型' },
  { field: 'planStatus', headerName: '计划状态' },
  {
    field: 'confirmed',
    headerName: '确认状态',
    status: {
      true: { label: '已确认', color: 'success' },
      false: { label: '未确认', color: 'neutral' },
    },
  },
  {
    field: 'inspection',
    headerName: '表检状态',
    status: { 未申请: 'neutral', 待处理: 'warning', 已提交: 'neutral' },
  },
  {
    field: 'available',
    headerName: '钢坯实绩存在',
    valueFormatter: ({ value }) => (value ? '是' : '否'),
  },
  { field: 'route', headerName: '计划工艺路径' },
  {
    field: 'target',
    headerName: '目标出钢量（t）',
  },
  { field: 'count', headerName: '支数' },
  { field: 'weight', headerName: '重量（t）' },
  { field: 'date', headerName: '计划日期' },
  { field: 'operator', headerName: '确认人' },
  { field: 'confirmedAt', headerName: '确认时间' },
  {
    field: 'cancelled',
    headerName: '取消状态',
    valueFormatter: ({ value }) => (value ? '已取消' : '未取消'),
  },
]

export const HEAT_COLUMNS = defineVueColumns<Heat>([
  selectionColumn({ width: 40 }),
  ...heatColumns<Heat>(true),
])

export const ITEM_COLUMNS = defineVueColumns<HeatItem>([
  selectionColumn({ width: 40 }),
  { field: 'piece', headerName: '物件号', pinned: 'left' },
  ...heatColumns<HeatItem>(),
])

const CONFIRM_OPTIONS = [
  { label: '未确认', value: 'pending' },
  { label: '已确认', value: 'confirmed' },
]

const defaults = () => ({
  from: null as string | null,
  to: null as string | null,
  factory: 'YTS0',
  status: null as string | null,
  cast: '',
  sequence: null as number | null,
  heat: '',
})

export const HEAT_SEARCH: SearchFormItem<ReturnType<typeof defaults>>[] = [
  {
    prop: 'from',
    type: 'date',
    label: '计划日期起',
    valueMode: 'formatted',
    attrs: { valueFormat: 'yyyy-MM-dd' },
  },
  {
    prop: 'to',
    type: 'date',
    label: '计划日期止',
    valueMode: 'formatted',
    attrs: { valueFormat: 'yyyy-MM-dd' },
  },
  {
    prop: 'factory',
    type: 'select',
    label: '厂别',
    defaultValue: 'YTS0',
    list: FACTORIES,
    attrs: { clearable: false },
  },
  { prop: 'status', type: 'select', label: '确认状态', list: CONFIRM_OPTIONS },
  { prop: 'cast', type: 'input', label: '连浇号' },
  {
    prop: 'sequence',
    type: 'number',
    label: '连浇内炉序号',
    attrs: { min: 1, precision: 0 },
  },
  { prop: 'heat', type: 'input', label: '炉号' },
]

/** 用来源页同样的查询条件匹配演示炉次。 */
function matchesHeat(row: Heat, query: ReturnType<typeof defaults>) {
  return [
    query.factory === 'YTS0',
    !query.from || row.date >= query.from,
    !query.to || row.date <= query.to,
    !query.status || row.confirmed === (query.status === 'confirmed'),
    query.sequence == null || row.sequence === query.sequence,
    row.cast.includes(query.cast.trim()),
    row.heat.includes(query.heat.trim()),
  ].every(Boolean)
}

/** 确认按炉次更新，物件操作只更新各自的表检申请。 */
export function useHeatConfirmation() {
  const dialog = useDialog()
  const message = useMessage()
  const heats = ref(seedHeats())
  const initialQuery = defaults()
  const filter = ref(initialQuery)
  const rows = computed(() =>
    heats.value.filter(row => matchesHeat(row, filter.value))
  )
  const activeId = ref('')
  const active = computed(
    () => rows.value.find(row => row.id === activeId.value) ?? rows.value[0]
  )
  const { ref: masterTable, api: masterApi } = useMachTable<Heat>()
  const { ref: detailTable, api: detailApi } = useMachTable<HeatItem>()
  watch(
    () => active.value?.id,
    () => detailApi.value?.view.resetInteraction(),
    { flush: 'post' }
  )
  const inspections = reactive(new Map<string, Inspection>())
  const items = computed(() => {
    const heat = active.value
    if (!heat?.available) return []
    return Array.from({ length: heat.count }, (_, index) => {
      const piece = `${heat.heat}-${(index + 1).toString().padStart(2, '0')}`
      return {
        ...heat,
        id: piece,
        piece,
        count: 1,
        weight: Math.round((heat.weight / heat.count) * 1000) / 1000,
        inspection: inspections.get(piece) ?? heat.inspection,
      }
    })
  })

  /** 连续日期无效时保留当前结果。 */
  function search(params: typeof initialQuery) {
    if (params.from && params.to && params.from > params.to) {
      message.warning('计划日期止不能早于计划日期起')
      return
    }
    filter.value = params
    activeId.value = ''
  }

  /** 两张表共用确认和完成提示，业务状态在各自操作中更新。 */
  function confirmAction(
    label: string,
    count: number,
    unit: '炉次' | '物件',
    apply: () => void
  ) {
    dialog.warning({
      ...BUSINESS_DIALOG_BUTTONS,
      title: label,
      content: `确定对所选 ${count} 个${unit}执行「${label}」吗？`,
      positiveText: '确定',
      negativeText: '取消',
      onPositiveClick: () => {
        apply()
        message.success(`已${label} ${count} 个${unit}`)
      },
    })
  }

  /** 确认状态按炉次更新，同时清理旧的物件表检覆盖值。 */
  function updateHeats(label: string, rows: Heat[], changes: Partial<Heat>) {
    const ids = new Set(rows.map(row => row.id))
    confirmAction(label, ids.size, '炉次', () => {
      heats.value = heats.value.map(row =>
        ids.has(row.id) ? { ...row, ...changes } : row
      )
      for (const piece of inspections.keys()) {
        if (rows.some(row => piece.startsWith(row.heat + '-')))
          inspections.delete(piece)
      }
    })
  }

  /** 物件发起或回退表检，炉次的确认状态继续保留。 */
  function updateItems(label: string, rows: HeatItem[], status: Inspection) {
    confirmAction(label, rows.length, '物件', () => {
      rows.forEach(row => inspections.set(row.id, status))
    })
  }

  const picked = () => masterApi.value?.selection.getRows() ?? []
  const pickedItems = () => detailApi.value?.selection.getRows() ?? []

  /** 勾选条件在点击时校验，炉次和物件各自使用当前表格的选择。 */
  function runAction<TRow extends Heat>(
    selection: () => TRow[],
    isAllowed: (row: TRow) => boolean,
    hint: string,
    run: (rows: TRow[]) => void
  ) {
    return () => {
      const rows = selection()
      if (!rows.length) {
        message.warning('请先勾选要操作的炉次或物件')
        return
      }
      const blocked = rows.filter(row => !isAllowed(row))
      if (blocked.length) {
        message.warning(
          `${hint}。请核对 ${blocked.map(row => ('piece' in row ? row.piece : row.heat)).join('、')}`
        )
        return
      }
      run(rows)
    }
  }

  const canRetry = (row: Heat) => row.confirmed && row.inspection === '待处理'

  const toolbar: ActionItem[] = [
    {
      key: 'confirm',
      label: '确认',
      type: 'primary',
      buttonProps: { renderIcon: actionIcons.check },
      onClick: runAction(
        picked,
        row => row.available && !row.confirmed,
        '请勾选存在钢坯实绩且尚未确认的炉次',
        rows =>
          updateHeats('确认', rows, {
            confirmed: true,
            inspection: '待处理',
            cancelled: false,
            operator: '演示操作员',
            confirmedAt: '2026-12-02 16:16',
          })
      ),
    },
    {
      key: 'rollback',
      label: '回退',
      type: 'warning',
      buttonProps: { renderIcon: actionIcons.restore, secondary: true },
      onClick: runAction(
        picked,
        row => row.confirmed,
        '请勾选已确认的炉次',
        rows =>
          updateHeats('回退', rows, {
            confirmed: false,
            inspection: '未申请',
            cancelled: true,
            operator: '',
            confirmedAt: '',
          })
      ),
    },
    {
      key: 'retry-inspection',
      label: '重发表检',
      type: 'default',
      buttonProps: { renderIcon: actionIcons.sendOutline },
      onClick: runAction(
        picked,
        canRetry,
        '请勾选已确认且表检待处理的炉次',
        rows => updateHeats('重发表检', rows, { inspection: '已提交' })
      ),
    },
  ]

  const itemToolbar: ActionItem[] = [
    {
      key: 'item-rollback',
      label: '回退',
      type: 'warning',
      buttonProps: { renderIcon: actionIcons.restore, secondary: true },
      onClick: runAction(
        pickedItems,
        row => row.confirmed && row.inspection === '已提交',
        '请勾选已提交表检的物件',
        rows => updateItems('回退', rows, '待处理')
      ),
    },
    {
      key: 'item-retry-inspection',
      label: '重发表检',
      type: 'default',
      buttonProps: { renderIcon: actionIcons.sendOutline },
      onClick: runAction(
        pickedItems,
        canRetry,
        '请勾选表检待处理的物件',
        rows => updateItems('重发表检', rows, '已提交')
      ),
    },
  ]

  const view = reactive({
    search,
    master: {
      rows,
      active,
      toolbar,
      click: ({ rowNode }: RowClickEvent<Heat>) => {
        activeId.value = rowNode.data?.id ?? ''
      },
    },
    detail: {
      rows: items,
      toolbar: itemToolbar,
    },
  })
  return { view, initialQuery, masterTable, detailTable }
}
