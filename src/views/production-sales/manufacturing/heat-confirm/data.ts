/**
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-02 16:16:00
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2026-12-05 04:32:28
 * @FilePath: \Robot_Admin\src\views\production-sales\manufacturing\heat-confirm\data.ts
 * @Description: 炉次确认、物件表检和本地回退规则
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import type {
  ActionItem,
  SearchFormItem,
} from '@robot-admin/naive-ui-components'
import { useComponentFeedback } from '@robot-admin/naive-ui-components/config'
import {
  defineVueColumns,
  selectionColumn,
  type RowClickEvent,
  useMachTable,
  type VueColDef,
} from '@agile-team/mach-table-vue'
import { STEEL_DEMO_FACTORY_OPTIONS } from '@/config/enums'
import { useDetailRecord } from '../useDetailRecord'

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

const heatTargetName = (row: Heat | HeatItem) =>
  'piece' in row ? row.piece : row.heat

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
  factory: 'F001',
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
    defaultValue: 'F001',
    list: STEEL_DEMO_FACTORY_OPTIONS,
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
    query.factory === 'F001',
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
  const { warning, success } = useComponentFeedback()
  const heats = ref(seedHeats())
  const initialQuery = defaults()
  const filter = ref(initialQuery)
  const rows = computed(() =>
    heats.value.filter(row => matchesHeat(row, filter.value))
  )
  const { active, showDetail } = useDetailRecord(rows)
  const { ref: masterTable, api: masterApi } = useMachTable<Heat>()
  const { ref: detailTable, api: detailApi } = useMachTable<HeatItem>()
  watch(
    () => active.value?.id,
    () => detailApi.value?.view.resetInteraction(),
    { flush: 'post' }
  )
  const inspections = reactive(new Map<string, Inspection>())
  const items = computed(() => itemsForHeat(active.value))

  /** 从最新炉次和覆盖值读取物件，切换明细时不影响已捕获的物件 ID。 */
  function itemsForHeat(heat: Heat | undefined): HeatItem[] {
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
  }

  /** 连续日期无效时保留当前结果。 */
  function search(params: typeof initialQuery) {
    if (params.from && params.to && params.from > params.to) {
      warning('计划日期止不能早于计划日期起')
      return
    }
    filter.value = params
    showDetail()
  }

  /** 确认状态按炉次更新，同时清理旧的物件表检覆盖值。 */
  function updateHeats(rows: Heat[], changes: Partial<Heat>) {
    const ids = new Set(rows.map(row => row.id))
    heats.value = heats.value.map(row =>
      ids.has(row.id) ? { ...row, ...changes } : row
    )
    for (const piece of inspections.keys()) {
      if (rows.some(row => piece.startsWith(row.heat + '-')))
        inspections.delete(piece)
    }
  }

  /** 物件发起或回退表检，炉次的确认状态继续保留。 */
  function updateItems(rows: Heat[], status: Inspection) {
    rows.forEach(row => inspections.set(row.id, status))
  }

  const confirmation = shallowRef<{
    title: string
    content: string
    apply: () => void
  }>()
  const closeConfirmation = () => {
    confirmation.value = undefined
  }
  onDeactivated(closeConfirmation)
  onScopeDispose(closeConfirmation)

  /** 打开时检查勾选，确认时只按捕获的 ID 复核并提交整批记录。 */
  function confirmRows(
    unit: '炉次' | '物件',
    label: string,
    isAllowed: (row: Heat) => boolean,
    hint: string,
    apply: (rows: Heat[]) => void
  ) {
    if (confirmation.value) return
    const byItem = unit === '物件'
    const api = byItem ? detailApi.value : masterApi.value
    const selected = api?.selection.getRows() ?? []
    if (!selected.length) {
      warning(`请先勾选要操作的${unit}`)
      return
    }
    const blocked = selected.filter(row => !isAllowed(row))
    if (blocked.length) {
      warning(`${hint}。请核对 ${blocked.map(heatTargetName).join('、')}`)
      return
    }

    const targets = new Map(selected.map(row => [row.id, heatTargetName(row)]))
    confirmation.value = {
      title: label,
      content: `确定对所选 ${targets.size} 个${unit}执行「${label}」吗？`,
      /** 从最新记录复核整批目标，失效时保留所有记录。 */
      apply() {
        closeConfirmation()
        const current = byItem ? heats.value.flatMap(itemsForHeat) : heats.value
        const latest = new Map(current.map(row => [row.id, row]))
        const eligible: Heat[] = []
        const changed: string[] = []
        for (const [id, name] of targets) {
          const row = latest.get(id)
          if (row && isAllowed(row)) eligible.push(row)
          else changed.push(name)
        }
        if (changed.length) {
          warning(
            `以下${unit}已变更，未执行「${label}」：${changed.join('、')}。请重新勾选`
          )
          return
        }
        apply(eligible)
        success(`已${label} ${eligible.length} 个${unit}`)
      },
    }
  }

  const canRetry = (row: Heat) => row.confirmed && row.inspection === '待处理'

  const toolbar: ActionItem[] = [
    {
      key: 'confirm',
      label: '确认',
      type: 'primary',
      icon: 'mdi:check',
      // 此按钮只打开确认框，取消后可立即重开。
      cooldownMs: 0,
      onClick: () =>
        confirmRows(
          '炉次',
          '确认',
          row => row.available && !row.confirmed,
          '请勾选存在钢坯实绩且尚未确认的炉次',
          rows =>
            updateHeats(rows, {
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
      icon: 'mdi:restore',
      buttonProps: { secondary: true },
      onClick: () =>
        confirmRows(
          '炉次',
          '回退',
          row => row.confirmed,
          '请勾选已确认的炉次',
          rows =>
            updateHeats(rows, {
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
      icon: 'mdi:send-outline',
      onClick: () =>
        confirmRows(
          '炉次',
          '重发表检',
          canRetry,
          '请勾选已确认且表检待处理的炉次',
          rows => updateHeats(rows, { inspection: '已提交' })
        ),
    },
  ]

  const itemToolbar: ActionItem[] = [
    {
      key: 'item-rollback',
      label: '回退',
      type: 'warning',
      icon: 'mdi:restore',
      buttonProps: { secondary: true },
      onClick: () =>
        confirmRows(
          '物件',
          '回退',
          row => row.confirmed && row.inspection === '已提交',
          '请勾选已提交表检的物件',
          rows => updateItems(rows, '待处理')
        ),
    },
    {
      key: 'item-retry-inspection',
      label: '重发表检',
      type: 'default',
      icon: 'mdi:send-outline',
      onClick: () =>
        confirmRows(
          '物件',
          '重发表检',
          canRetry,
          '请勾选表检待处理的物件',
          rows => updateItems(rows, '已提交')
        ),
    },
  ]

  const view = reactive({
    confirmation,
    closeConfirmation,
    search,
    master: {
      rows,
      active,
      toolbar,
      click: ({ rowNode }: RowClickEvent<Heat>) => showDetail(rowNode.data?.id),
    },
    detail: {
      rows: items,
      toolbar: itemToolbar,
    },
  })
  return { view, initialQuery, masterTable, detailTable }
}
