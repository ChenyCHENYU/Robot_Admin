/**
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-02 16:17:00
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2026-12-03 10:37:00
 * @FilePath: \Robot_Admin\src\views\production-sales\replica-demo\transfer\data.ts
 * @Description: 钢水转移等额分摊、手工调整和履历
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import type {
  ActionItem,
  FormOption,
  SearchFormItem,
} from '@robot-admin/naive-ui-components'
import {
  defineVueColumns,
  defineVueTableConfig,
  selectionColumn,
  useMachTable,
  type CellValueChangedEvent,
  type RowClickEvent,
} from '@agile-team/mach-table-vue'
import { useComponentFeedback } from '@robot-admin/naive-ui-components/config'
import { STEEL_DEMO_FACTORY_OPTIONS } from '@/config/enums'
import { useFormModalEditor } from '@robot-admin/naive-ui-components/workflows'

export const TRANSFER_TABS = [
  { key: 'allocation', label: '物料分摊' },
  { key: 'history', label: '转移履历' },
] as const

export const TRANSFER_DETAIL_GRID = defineVueTableConfig({
  preset: ['list', 'replica'],
  columnLayout: 'auto',
  domLayout: 'autoHeight',
  maxBodyHeight: 180,
})

const PROCESS_OPTIONS = ['EAF', 'LC', 'LF', 'VOD', '搅拌'].map(value => ({
  label: value,
  value,
}))

const seedSources = () =>
  PROCESS_OPTIONS.flatMap(({ value: process }, index) =>
    STEEL_DEMO_FACTORY_OPTIONS.map(factory => ({
      id: `${factory.value}-${process}`,
      plant: factory.value,
      factory: factory.label,
      process,
      heat: `L261202-${41 + index}`,
      grade: index % 2 ? '42CrMo' : 'Q355B',
      weight: 94.875 + index,
      material: 158.004 + index * 4,
      status: index === 3 ? '炉次已确认' : '可转移',
      time: `2026-12-02 0${index + 4}:45`,
    }))
  )
type Source = ReturnType<typeof seedSources>[number]
type Material = {
  id: string
  code: string
  name: string
  batch: string
  kind: string
  kg: number
  origin: string
}
type Target = { id: string; heat: string; grade: string; factory: string }
type Allocation = Target & { steel: number; material: number }
const units = (weight: number) => Math.round(weight * 1000)
const amount = (value: number) => value / 1000

interface History {
  id: string
  sourceId: string
  plant: string
  factory: string
  heat: string
  process: string
  count: number
  targets: string
  steel: number
  material: number
  status: '已确认' | '已取消'
  time: string
  reason: string
  cancellation: string
}

interface CancellationDraft {
  id: History['id']
  reason: string
}

export const CANCELLATION_FIELDS: FormOption<CancellationDraft>[] = [
  {
    prop: 'reason',
    label: '取消原因',
    type: 'input',
    required: true,
    placeholder: '请输入取消原因',
    attrs: { maxlength: 100, inputProps: { 'aria-label': '取消原因' } },
  },
]

export const SOURCE_COLUMNS = defineVueColumns<Source>([
  { field: 'factory', headerName: '厂别' },
  { field: 'process', headerName: '工序' },
  { field: 'heat', headerName: '炉号' },
  { field: 'grade', headerName: '钢种' },
  { field: 'weight', headerName: '出钢重量(t)' },
  { field: 'material', headerName: '有效物耗(kg)' },
  { headerName: '物耗行数', valueGetter: () => 3 },
  {
    field: 'status',
    headerName: '状态',
    status: { 可转移: 'success', 已转移: 'info', 炉次已确认: 'warning' },
  },
  { field: 'time', headerName: '最新实绩时间' },
])

export const ACTUAL_FIELDS: FormOption<Source>[] = [
  {
    prop: 'weight',
    label: '出钢重量(t)',
    type: 'inputNumber',
    required: true,
    attrs: { min: 0, precision: 3 },
  },
  {
    prop: 'material',
    label: '有效物耗(kg)',
    type: 'inputNumber',
    required: true,
    attrs: { min: 0, precision: 3 },
  },
]

export const MATERIAL_COLUMNS = defineVueColumns<Material>([
  { field: 'code', headerName: '物料编码' },
  { field: 'name', headerName: '物料名称' },
  { field: 'batch', headerName: '批次号' },
  { field: 'kind', headerName: '类别' },
  { field: 'kg', headerName: '数量(kg)' },
  { field: 'origin', headerName: '来源' },
])

export const TARGET_COLUMNS = defineVueColumns<Target>([
  selectionColumn({ width: 40 }),
  { field: 'heat', headerName: '目标炉号' },
  { field: 'grade', headerName: '钢种' },
  { field: 'factory', headerName: '厂别' },
])

export const ALLOCATION_COLUMNS = defineVueColumns<Allocation>([
  { field: 'heat', headerName: '目标炉号' },
  { field: 'grade', headerName: '钢种' },
  { field: 'steel', headerName: '钢水量(t)' },
  {
    field: 'material',
    headerName: '物耗合计(kg)',
    editable: true,
    cellEditor: 'number',
    valueFormatter: ({ value }) =>
      typeof value === 'number' ? value.toFixed(3) : '',
    validate: value =>
      typeof value === 'number' &&
      value >= 0 &&
      Number.isSafeInteger(units(value)) &&
      value === amount(units(value))
        ? true
        : '请输入非负物耗，最多保留三位小数',
  },
])

export const HISTORY_COLUMNS = defineVueColumns<History>([
  { field: 'heat', headerName: '源炉号' },
  { field: 'factory', headerName: '厂别' },
  { field: 'process', headerName: '工序' },
  { field: 'count', headerName: '目标炉数' },
  { field: 'targets', headerName: '目标炉号' },
  { field: 'steel', headerName: '钢水量(t)' },
  { field: 'material', headerName: '分摊物耗(kg)' },
  {
    field: 'status',
    headerName: '状态',
    status: { 已确认: 'success', 已取消: 'neutral' },
  },
  { field: 'time', headerName: '转移时间' },
  { field: 'reason', headerName: '转移原因' },
  { field: 'cancellation', headerName: '取消原因' },
])

const defaults = () => ({
  plant: 'YTS0',
  process: null as string | null,
  heat: '',
})

const matchesTransferQuery = (
  row: Pick<Source, 'plant' | 'process' | 'heat'>,
  query: ReturnType<typeof defaults>
) =>
  row.plant === query.plant &&
  (!query.process || row.process === query.process) &&
  row.heat.includes(query.heat.trim())

export const TRANSFER_SEARCH: SearchFormItem<ReturnType<typeof defaults>>[] = [
  {
    prop: 'plant',
    type: 'select',
    label: '厂别',
    defaultValue: 'YTS0',
    list: STEEL_DEMO_FACTORY_OPTIONS,
    attrs: { clearable: false },
  },
  { prop: 'process', type: 'select', label: '工序', list: PROCESS_OPTIONS },
  { prop: 'heat', type: 'input', label: '炉号' },
]

/** 最多千分之一个单位的余量依次补到前几个目标，保证分摊总量等于来源。 */
function share(total: number, size: number, index: number) {
  const scaled = units(total)
  return amount(Math.floor(scaled / size) + Number(index < scaled % size))
}

/** 将转移状态从履历派生，确认和取消共用一份事实记录。 */
export function useSteelTransfer() {
  const message = useMessage()
  const { confirm } = useComponentFeedback()
  const sourceTable = useMachTable<Source>()
  const targetTable = useMachTable<Target>({ selection: true })
  const sourceRows = ref(seedSources())
  const initialQuery = defaults()
  const applied = ref(initialQuery)
  const journal = ref<History[]>([])
  const activeId = ref('')
  const lastHistoryId = ref('')
  const targetSearch = ref('')
  const chosen = computed(() =>
    [...targetTable.selectedRows.value].sort((a, b) =>
      a.heat.localeCompare(b.heat)
    )
  )
  const overrides = reactive(new Map<string, number>())
  const editing = ref(false)
  const reason = ref('')

  const historyRows = computed(() =>
    journal.value.filter(row => matchesTransferQuery(row, applied.value))
  )
  const currentHistory = computed(() =>
    historyRows.value.find(row => row.id === lastHistoryId.value)
  )

  const sources = computed(() =>
    sourceRows.value
      .filter(row => matchesTransferQuery(row, applied.value))
      .map(row =>
        journal.value.some(
          record => record.sourceId === row.id && record.status === '已确认'
        )
          ? { ...row, status: '已转移' }
          : row
      )
  )
  const active = computed(() =>
    sources.value.find(row => row.id === activeId.value)
  )
  const targets = computed(() => {
    const source = active.value
    if (!source || source.status !== '可转移') return []
    return Array.from({ length: 5 }, (_, index) => {
      const heat = `L261202-${61 + index}`
      return {
        id: `${source.plant}-${heat}`,
        heat,
        grade: source.grade,
        factory: source.factory,
      }
    })
  })
  const materials = computed((): Material[] => {
    const source = active.value
    if (!source) return []
    return ['硅锰合金', '硅铁', '铝粒'].map((name, index) => ({
      id: `mat-${index}`,
      code: `WL-10${index + 1}`,
      name,
      batch: `PC261202-${index + 1}`,
      kind: index === 2 ? '脱氧料' : '合金',
      kg: share(source.material, 3, index),
      origin: source.process,
    }))
  })
  const allocation = computed((): Allocation[] => {
    const source = active.value
    if (!source || source.status !== '可转移') return []
    const selected = chosen.value
    const manualUnits = [...overrides.values()].reduce(
      (sum, value) => sum + units(value),
      0
    )
    const automaticTotal = amount(
      Math.max(0, units(source.material) - manualUnits)
    )
    const automaticCount = selected.length - overrides.size
    let automaticIndex = 0
    return selected.map((row, index) => ({
      ...row,
      steel: share(source.weight, selected.length, index),
      material:
        overrides.get(row.id) ??
        share(automaticTotal, automaticCount, automaticIndex++),
    }))
  })
  const assigned = computed(() =>
    amount(allocation.value.reduce((sum, row) => sum + units(row.material), 0))
  )
  const remaining = computed(() =>
    amount(units(active.value?.material ?? 0) - units(assigned.value))
  )
  const canConfirm = computed(
    () => allocation.value.length > 0 && remaining.value === 0 && !editing.value
  )
  const allocationError = computed(() => {
    if (!allocation.value.length || remaining.value === 0) return ''
    return remaining.value < 0
      ? `分摊物耗超出来源 ${Math.abs(remaining.value)} kg，请减少已填份额`
      : `还有 ${remaining.value} kg 未分摊，请补足份额后确认`
  })
  const manual = computed(() => overrides.size > 0)
  const allocationHint = computed(() => {
    if (!active.value) return '先选择源炉次，再勾选目标炉次'
    if (active.value.status !== '可转移')
      return active.value.status === '已转移'
        ? '该炉次已转移，可到转移履历查看或撤销'
        : '该炉次已确认，当前无法分摊'
    if (!allocation.value.length) return '勾选目标炉次后显示分摊结果'
    return ''
  })
  const targetsHint = computed(() => {
    if (allocationHint.value && active.value?.status !== '可转移')
      return allocationHint.value
    return '暂无匹配的目标炉次，可调整炉号后查询'
  })

  /** 改换源炉次时一起清掉目标、手调和原因草稿。 */
  function selectSource(id: string) {
    const api = targetTable.api.value
    api?.view.resetInteraction()
    api?.filtering.setModel(null)
    activeId.value = id
    targetSearch.value = ''
    overrides.clear()
    editing.value = false
    reason.value = ''
  }

  /** 按厂别、工序、炉号过滤源炉次及履历。 */
  function search(params: typeof initialQuery) {
    applied.value = params
    sourceTable.api.value?.selection.clear()
    lastHistoryId.value = ''
    selectSource('')
  }

  /** 仅过滤显示范围，勾选及手调份额继续由原表和草稿保留。 */
  function filterTargets(keyword = targetSearch.value) {
    if (active.value?.status !== '可转移') {
      message.warning(allocationHint.value)
      return
    }
    const value = keyword.trim()
    targetTable.api.value?.filtering.setModel(
      value
        ? { heat: { type: 'text', conditions: [{ match: 'contains', value }] } }
        : null
    )
  }

  /** 表格校验通过后记录这一炉次手调的份额。 */
  function editAllocation({
    data,
    newValue,
  }: CellValueChangedEvent<Allocation, number>) {
    if (chosen.value.some(row => row.id === data.id)) {
      overrides.set(data.id, newValue)
    }
  }

  /** 筛选只改变显示，按实际勾选状态清理已经撤销的手调份额。 */
  watch(
    chosen,
    selectedRows => {
      if (!selectedRows.length) editing.value = false
      const selectedIds = new Set(selectedRows.map(row => row.id))
      for (const id of overrides.keys()) {
        if (!selectedIds.has(id)) overrides.delete(id)
      }
    },
    { flush: 'sync' }
  )

  const { editor: actualEditor, open: openActualEditor } = useFormModalEditor(
    ({ id, weight, material }: Source) => {
      if (active.value?.id !== id || active.value.status !== '可转移')
        throw new Error('当前炉次无法调整，请重新选择可转移的源炉次')
      if (weight == null || weight <= 0 || material == null || material < 0)
        throw new Error('请填写有效的出钢重量和物耗')
      sourceRows.value = sourceRows.value.map(row =>
        row.id === id ? { ...row, weight, material } : row
      )
      overrides.clear()
      message.success('原实绩已更新')
    }
  )

  /** 原实绩仅在未转移状态下开放修改。 */
  function reviseActual() {
    const row = active.value
    if (row?.status === '可转移') openActualEditor(row, '调整原实绩')
    else message.warning(allocationHint.value)
  }

  /** 只有总物耗守恒且来源可转移时才登记履历。 */
  function confirmAllocation() {
    const source = active.value
    if (!source || !canConfirm.value) return
    const rows = allocation.value
    const explanation = reason.value.trim()
    void confirm({
      title: '确认分摊',
      content: `确定将炉次 ${source.heat} 的钢水和物耗分摊至 ${rows.length} 个目标炉次吗？`,
      action: () => {
        if (
          active.value !== source ||
          allocation.value !== rows ||
          !canConfirm.value
        ) {
          message.warning('分摊草稿已变化，请重新确认')
          return false
        }
        journal.value = [
          {
            id: crypto.randomUUID(),
            sourceId: source.id,
            plant: source.plant,
            factory: source.factory,
            heat: source.heat,
            process: source.process,
            count: rows.length,
            targets: rows.map(row => row.heat).join('、'),
            steel: source.weight,
            material: source.material,
            status: '已确认',
            time: new Date().toLocaleString('sv-SE'),
            reason: explanation,
            cancellation: '',
          },
          ...journal.value,
        ]
        selectSource(source.id)
        message.success('钢水转移及物料分摊已确认')
      },
    })
  }

  const { editor: cancellationEditor, open: openCancellation } =
    useFormModalEditor(({ id, reason: draftReason }: CancellationDraft) => {
      const current = historyRows.value.find(row => row.id === id)
      if (current?.status !== '已确认')
        throw new Error('该记录已不可取消，请刷新履历后重试')
      const explanation = draftReason.trim()
      if (!explanation) throw new Error('请填写取消原因')

      journal.value = journal.value.map(row =>
        row.id === id
          ? { ...row, status: '已取消', cancellation: explanation }
          : row
      )
      message.success('钢水转移已取消')
    })

  const actions = {
    revise: [
      {
        key: 'edit',
        label: '调整原实绩',
        type: 'warning',
        buttonProps: { secondary: true },
        disabled: () => active.value?.status !== '可转移',
        onClick: reviseActual,
      },
    ],
    restore: [
      {
        key: 'restore',
        label: '恢复等额',
        icon: 'mdi:restore',
        buttonProps: { secondary: true },
        disabled: () => !manual.value || editing.value,
        onClick: () => overrides.clear(),
      },
    ],
    confirm: [
      {
        key: 'confirm',
        label: '确认分摊',
        type: 'primary',
        disabled: () => !canConfirm.value,
        onClick: confirmAllocation,
      },
    ],
    refreshHistory: [
      {
        key: 'refresh',
        label: '刷新',
        onClick: () => {
          lastHistoryId.value = ''
          message.success('履历已刷新')
        },
      },
    ],
    cancel: [
      {
        key: 'cancel',
        label: '取消选中转移',
        type: 'warning',
        buttonProps: { secondary: true },
        disabled: () => currentHistory.value?.status !== '已确认',
        onClick: () => {
          const row = currentHistory.value
          if (row?.status === '已确认')
            openCancellation({ id: row.id, reason: '' }, '取消钢水转移')
        },
      },
    ],
  } satisfies Record<string, ActionItem[]>

  const view = reactive({
    initialQuery,
    search,
    actions,
    source: {
      rows: sources,
      active,
      materials,
      select: ({ rowNode }: RowClickEvent<Source>) => {
        if (rowNode.data && rowNode.data.id !== activeId.value)
          selectSource(rowNode.data.id)
      },
    },
    target: {
      rows: targets,
      hint: targetsHint,
      search: targetSearch,
      apply: filterTargets,
    },
    allocation: {
      rows: allocation,
      assigned,
      remaining,
      hint: allocationHint,
      error: allocationError,
      editing,
      reason,
      edit: editAllocation,
    },
    history: {
      rows: historyRows,
      select: ({ rowNode }: RowClickEvent<History>) => {
        lastHistoryId.value = rowNode.data?.id ?? ''
      },
    },
  })
  return {
    view,
    actualEditor,
    cancellationEditor,
    sourceTable,
    targetTable,
  }
}
