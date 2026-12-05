/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-10-29
 * @FilePath: /Robot_Admin/src/views/production-sales/production-plan/data.ts
 * @Description: 生产计划调度的字段、列、本地数据和纯计算
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import {
  defineVueColumns,
  defineVueTableConfig,
  selectionColumn,
  indexColumn,
  dragColumn,
  actionsColumn,
} from '@agile-team/mach-table-vue'
import { SPEC_RULES } from '@robot-admin/form-validate'
import { createLocalDataPickerSource } from '@robot-admin/naive-ui-components/workflows'
import type {
  DescriptionField,
  FormOption,
  SearchConfig,
  SearchFormItem,
} from '@robot-admin/naive-ui-components'
import { createNumberCodec } from '@robot-admin/naive-ui-components/data'
import { withModifiers } from 'vue'

export const { format: formatWeight } = createNumberCodec({
  fractionDigits: 3,
  useGrouping: true,
})

export interface ProductionPlan {
  id: string
  planNo: string
  line: string
  cast: string
  grade: string
  section: string
  customer: string
  weight: number
  heats: number
  delivery: string
  status: 'draft' | 'issued' | 'running' | 'completed'
}
export interface PlanQuery {
  keyword: string
  grade: string | null
  status: string | null
  shift: string | null
}
type PlanPickerQuery = Omit<PlanQuery, 'shift'> & {
  line: string
  cast: string
}
export const PLAN_STATES = {
  draft: { label: '待下达', type: 'default' },
  issued: { label: '已下达', type: 'warning' },
  running: { label: '执行中', type: 'info' },
  completed: { label: '已完成', type: 'success' },
} as const
export const PLAN_DESCRIPTIONS = [
  { key: 'planNo', label: '计划号' },
  {
    key: 'status',
    label: '状态',
    format: row => PLAN_STATES[row.status].label,
  },
  {
    key: 'line',
    label: '产线 / 浇次',
    format: row => `${row.line} / ${row.cast}`,
  },
  { key: 'customer', label: '客户' },
  {
    key: 'grade',
    label: '钢种 / 断面',
    format: row => `${row.grade} / ${row.section}`,
  },
  {
    key: 'weight',
    label: '计划量 / 炉数',
    format: row => `${row.weight} t / ${row.heats} 炉`,
  },
] satisfies DescriptionField<ProductionPlan>[]

const PLAN_HEADER_TOOLTIPS = {
  weight:
    '整张生产计划的目标产量，单位为吨。下方各炉的目标重量合计等于计划量。',
  heats: '计划编排的炉次数量，每炉对应炉次编排中的一条记录。',
  status: '待下达计划可以编辑或批量下达。已下达计划可以撤销下达。',
} satisfies Partial<Record<keyof ProductionPlan, string>>
export const PLAN_GRID = {
  preset: ['list', 'production', 'production-paged'] as const,
  columnLayout: 'normal',
  headerTooltips: PLAN_HEADER_TOOLTIPS,
  rowSelection: 'multiple',
  selectOnRowClick: false,
} as const

export const PLAN_HEAT_GRID = defineVueTableConfig({
  preset: ['list', 'production-content'],
  headerTooltips: {
    target: '计划量按炉数分摊至千分吨，各炉目标重量合计等于计划量。',
    start: '炉次在班次中的计划开炉时刻，跨零点后显示「次日」。',
  },
})
export const LINE_TREE = [
  {
    id: 'all',
    name: '炼钢生产中心',
    children: [
      { id: 'CC1', name: '1# 连铸 · 方坯' },
      { id: 'CC2', name: '2# 连铸 · 板坯' },
      { id: 'CC3', name: '3# 连铸 · 合金' },
    ],
  },
]
const SHIFT_CAPACITY = [
  { line: 'CC1', label: '1 号连铸机', capacity: 1200 },
  { line: 'CC2', label: '2 号连铸机', capacity: 1470 },
  { line: 'CC3', label: '3 号连铸机', capacity: 1830 },
] as const
const CAPACITY_INDICATORS = {
  exceeded: { status: 'error', label: '已超班次产能' },
  near: { status: 'warning', label: '接近班次产能' },
  available: { status: 'default', label: '仍有排产余量' },
} as const

export const PLAN_SEARCH = {
  density: 'compact',
  layout: 'grid',
  columns: 4,
  foldThreshold: 3,
  labelPlacement: 'left',
  fieldMinWidth: 230,
  labelWidth: 94,
  searchOnReset: true,
} satisfies SearchConfig<PlanQuery>

export const PLAN_DRAFT_DEFAULTS = {
  cast: '',
  grade: 'Q355B',
  section: '',
  customer: '',
  weight: 0,
  heats: 1,
  delivery: '2026-10-30',
  status: 'draft',
} as const

/** 创建空的台账查询条件，产线由页面单独维护。 */
export function emptyPlanQuery(): PlanQuery {
  return { keyword: '', grade: null, status: null, shift: null }
}
const PLAN_GRADE_OPTIONS = ['Q235B', 'Q355B', 'HRB400E', 'S304L'].map(
  value => ({ label: value, value })
)
const PLAN_STATUS_OPTIONS = Object.entries(PLAN_STATES).map(
  ([value, item]) => ({ value, label: item.label })
)
const PLAN_KEYWORD_FIELD = {
  prop: 'keyword',
  label: '计划 / 客户',
  type: 'input',
} satisfies SearchFormItem<PlanQuery>
const PLAN_GRADE_STATUS_FIELDS = [
  {
    prop: 'grade',
    label: '钢种',
    type: 'select',
    list: PLAN_GRADE_OPTIONS,
  },
  {
    prop: 'status',
    label: '计划状态',
    type: 'select',
    list: PLAN_STATUS_OPTIONS,
  },
] satisfies SearchFormItem<PlanQuery>[]
export const PLAN_FIELDS: SearchFormItem<PlanQuery>[] = [
  PLAN_KEYWORD_FIELD,
  ...PLAN_GRADE_STATUS_FIELDS,
  {
    prop: 'shift',
    label: '班次',
    type: 'select',
    list: [
      { label: '白班', value: 'day' },
      { label: '夜班', value: 'night' },
    ],
  },
]
export const PLAN_PICKER_FIELDS: SearchFormItem<PlanPickerQuery>[] = [
  {
    prop: 'line',
    label: '当前产线',
    type: 'select',
    fixed: true,
    attrs: { clearable: false },
    defaultValue: 'all',
    list: [
      { value: 'all', label: '全部产线' },
      ...LINE_TREE[0].children.map(item => ({
        value: item.id,
        label: item.name,
      })),
    ],
  },
  PLAN_KEYWORD_FIELD,
  { prop: 'cast', label: '浇次', type: 'input' },
  ...PLAN_GRADE_STATUS_FIELDS,
]
export const PLAN_EDIT_FIELDS: FormOption<ProductionPlan>[] = [
  { prop: 'planNo', label: '生产计划号', type: 'input', readonly: true },
  {
    prop: 'line',
    label: '产线',
    type: 'select',
    children: SHIFT_CAPACITY.map(({ line, label }) => ({ value: line, label })),
    rules: [SPEC_RULES.requiredText('请选择产线')],
  },
  {
    prop: 'cast',
    label: '浇次',
    type: 'input',
    rules: [SPEC_RULES.requiredText('请填写浇次')],
  },
  {
    prop: 'grade',
    label: '钢种',
    type: 'select',
    children: PLAN_GRADE_OPTIONS,
    rules: [SPEC_RULES.requiredText('请选择钢种')],
  },
  {
    prop: 'section',
    label: '断面 (mm)',
    type: 'input',
    rules: [SPEC_RULES.requiredText('请填写断面')],
  },
  {
    prop: 'customer',
    label: '客户',
    type: 'input',
    rules: [SPEC_RULES.requiredText('请填写客户')],
  },
  {
    prop: 'weight',
    label: '计划量 (t)',
    type: 'inputNumber',
    attrs: { min: 0.001, precision: 3, showButton: false },
    rules: [SPEC_RULES.requiredNumber({ min: 0.001 }, '计划量必须大于零')],
  },
  {
    prop: 'heats',
    label: '炉数',
    type: 'inputNumber',
    attrs: { min: 1, max: 20, precision: 0, showButton: false },
    rules: [
      SPEC_RULES.requiredNumber(
        { kind: 'integer', min: 1, max: 20 },
        '请填写 1—20 炉'
      ),
    ],
  },
  {
    prop: 'delivery',
    label: '交付日期',
    type: 'datePicker',
    valueMode: 'formatted',
    attrs: { format: 'yyyy-MM-dd', clearable: true },
    required: true,
  },
]

export const PLAN_PICKER_COLUMNS = [
  { key: 'planNo', title: '生产计划号', width: 164 },
  { key: 'cast', title: '浇次', width: 76 },
  { key: 'grade', title: '钢种', width: 85 },
  { key: 'customer', title: '客户', minWidth: 110 },
  {
    key: 'status',
    title: '计划状态',
    width: 94,
    render: (row: ProductionPlan) => {
      const { label, type } = PLAN_STATES[row.status]
      return h(
        NTag,
        { size: 'small', type, bordered: false, round: true },
        () => label
      )
    },
  },
]
export const PLAN_PICKER_SEARCH = {
  layout: 'grid',
  columns: 3,
  labelPlacement: 'left',
  labelWidth: 88,
  fieldMinWidth: 204,
  requireValue: false,
  searchOnReset: true,
} satisfies SearchConfig<PlanPickerQuery>
/** 新增、复制与演示台账共用计划编号口径。 */
export function planIdentity(number: number) {
  return {
    id: `PLAN-${number}`,
    planNo: `PP-20261029-${String(number).padStart(3, '0')}`,
  }
}

/** 每个页面实例拥有独立计划。 */
export function createProductionPlans(): ProductionPlan[] {
  return Array.from({ length: 18 }, (_, index) => ({
    ...planIdentity(index + 1),
    line: `CC${Math.floor(index / 6) + 1}`,
    cast: `J${String(1029 + Math.floor(index / 6))}`,
    grade: ['Q235B', 'Q355B', 'S304L'][Math.floor(index / 6)],
    section: ['150 × 150', '220 × 1600', '200 × 200'][Math.floor(index / 6)],
    customer: ['华东建设', '星海科技', '远川能源', '云帆智造'][index % 4],
    weight: 110 + index * 12.5,
    heats: 2 + (index % 3),
    delivery: `2026-10-${29 + (index % 3)}`,
    status: (
      ['draft', 'issued', 'running', 'completed', 'draft', 'draft'] as const
    )[index % 6],
  }))
}
const MINUTES_PER_HOUR = 60
const MINUTES_PER_DAY = 24 * MINUTES_PER_HOUR

/** 跨零点后显示次日时刻，原始排产分钟用于排序。 */
function formatHeatStart(startMinutes: number): string {
  const timeInDay = startMinutes % MINUTES_PER_DAY
  const hours = String(Math.floor(timeInDay / MINUTES_PER_HOUR)).padStart(
    2,
    '0'
  )
  const minutes = String(timeInDay % MINUTES_PER_HOUR).padStart(2, '0')
  const time = `${hours}:${minutes}`
  return startMinutes >= MINUTES_PER_DAY ? `次日 ${time}` : time
}

/** 炉次编号按计划预留 20 个位置，目标量按千分吨分摊并守恒。 */
export function createHeatSchedule(plan: ProductionPlan) {
  const total = Math.round(plan.weight * 1000)
  const base = Math.floor(total / plan.heats)
  const firstStartMinutes = 8 * MINUTES_PER_HOUR + 30
  return Array.from({ length: plan.heats }, (_, index) => {
    const startMinutes = firstStartMinutes + index * MINUTES_PER_HOUR
    return {
      id: `${plan.id}-H${index}`,
      heatNo: `L261029${String(Number(plan.id.slice(5)) * 20 + index).padStart(4, '0')}`,
      sequence: index + 1,
      furnace: `${(index % 2) + 1}# 转炉`,
      grade: plan.grade,
      target: (base + Number(index < total % plan.heats)) / 1000,
      start: formatHeatStart(startMinutes),
      startMinutes,
      process: 'BOF → LF → CC',
      status: index === 0 ? '就绪' : '待开炉',
    }
  })
}
/** 下达与撤销仅作用于确认时仍在预期状态的原目标。 */
export function changePlanIssueStatus(
  rows: readonly ProductionPlan[],
  ids: ReadonlySet<string>,
  status: 'issued' | 'draft'
) {
  const expected = status === 'issued' ? 'draft' : 'issued'
  let count = 0
  const next = rows.map(row => {
    if (!ids.has(row.id) || row.status !== expected) return row
    count++
    return { ...row, status }
  })
  return { rows: next, count }
}
/** 不跨产线或浇次移动；缺少目标时拒绝放置，避免放宽业务边界。 */
export function canReorderProductionPlan(
  source: ProductionPlan | null | undefined,
  target: ProductionPlan | null | undefined
): boolean | string {
  if (source?.status !== 'draft') return '仅待下达计划允许调整顺序'
  return (
    (source.line === target?.line && source.cast === target.cast) ||
    '只能在同一产线与浇次内调整顺序'
  )
}
/** 台账和计划选择器共用产线、关键词、钢种和状态条件。 */
function matchesProductionPlan(
  row: ProductionPlan,
  criteria: Pick<PlanQuery, 'grade' | 'status'>,
  line: string,
  keyword: string
): boolean {
  return (
    (line === 'all' || row.line === line) &&
    (!keyword ||
      `${row.planNo} ${row.customer}`.toLowerCase().includes(keyword)) &&
    (criteria.grade === null || row.grade === criteria.grade) &&
    (criteria.status === null || row.status === criteria.status)
  )
}

/** 以提交快照查询，搜索输入不会提前改动排产结果。 */
export function filterProductionPlans(
  rows: readonly ProductionPlan[],
  query: PlanQuery,
  line: string
): ProductionPlan[] {
  const keyword = query.keyword.trim().toLowerCase()
  return rows.filter(
    row =>
      matchesProductionPlan(row, query, line, keyword) &&
      (query.shift === null ||
        (Number(row.id.slice(5)) % 2 === 0 ? 'night' : 'day') === query.shift)
  )
}

type HeatRow = ReturnType<typeof createHeatSchedule>[number]

export const HEAT_COLUMNS = defineVueColumns<HeatRow>([
  indexColumn({ headerName: '序号', width: 46 }),
  { field: 'heatNo', headerName: '炉号', minWidth: 140 },
  { field: 'furnace', headerName: '设备', width: 105 },
  { field: 'grade', headerName: '钢种', width: 100 },
  {
    field: 'target',
    headerName: '目标重量 (t)',
    width: 130,
    valueFormatter: ({ value }) => formatWeight(value),
  },
  {
    field: 'start',
    headerName: '计划开炉',
    width: 100,
    // 文本继续用于筛选，排序沿用跨日累计分钟。
    comparator: (_left, _right, leftRow, rightRow) =>
      (leftRow.data?.startMinutes ?? 0) - (rightRow.data?.startMinutes ?? 0),
  },
  { field: 'process', headerName: '工艺路线', minWidth: 160 },
  { field: 'status', headerName: '准备状态', width: 100 },
])

const PLAN_STATUS_TAGS = Object.fromEntries(
  Object.entries(PLAN_STATES).map(([code, { label, type }]) => [
    code,
    { label, color: type === 'default' ? 'neutral' : type },
  ])
)

type PlanRowAction = (row: ProductionPlan) => void

/** 台账列描述行操作，实际行为由页面提供。 */
export function createPlanColumns(actions: {
  openDetail: PlanRowAction
  editPlan: PlanRowAction
  removePlan: PlanRowAction
  copyPlan: PlanRowAction
}) {
  return defineVueColumns<ProductionPlan>([
    dragColumn(),
    selectionColumn(),
    indexColumn({ headerName: '序号', width: 44 }),
    {
      field: 'planNo',
      headerName: '生产计划号',
      width: 174,
      pinned: 'left',
      render: row =>
        h(
          'button',
          {
            class: 'ps-record-link',
            type: 'button',
            title: '查看详情',
            onClick: withModifiers(() => actions.openDetail(row), ['stop']),
          },
          row.planNo
        ),
    },
    { field: 'line', headerName: '产线' },
    { field: 'cast', headerName: '浇次' },
    { field: 'grade', headerName: '钢种' },
    { field: 'section', headerName: '断面 (mm)' },
    { field: 'customer', headerName: '客户', minWidth: 130 },
    {
      field: 'weight',
      headerName: '计划量 (t)',
      width: 136,
      valueFormatter: ({ value }) => formatWeight(value),
    },
    { field: 'heats', headerName: '炉数' },
    { field: 'delivery', headerName: '交付日期' },
    {
      field: 'status',
      headerName: '状态',
      status: PLAN_STATUS_TAGS,
    },
    actionsColumn({
      actions: [
        {
          icon: 'edit',
          label: '编辑计划',
          variant: 'warning',
          disabled: ({ data }) => data?.status !== 'draft',
          onClick: ({ data }) => data && actions.editPlan(data),
        },
        {
          icon: 'delete',
          label: '删除计划',
          variant: 'danger',
          disabled: ({ data }) => data?.status !== 'draft',
          onClick: ({ data }) => data && actions.removePlan(data),
        },
        {
          icon: 'copy',
          label: '复制编制',
          onClick: ({ data }) => data && actions.copyPlan(data),
        },
      ],
    }),
  ])
}

/** 详情表增加只读炉次操作。 */
export function createDetailHeatColumns(
  copy: (text: string, message: string) => void
) {
  return [
    ...HEAT_COLUMNS,
    actionsColumn<HeatRow>({
      max: 0,
      moreLabel: '炉次操作',
      actions: [
        {
          icon: 'copy',
          label: '复制炉号',
          onClick: ({ data }) => data && copy(data.heatNo, '炉号已复制'),
        },
        {
          icon: 'copy',
          label: '复制工艺路线',
          onClick: ({ data }) => data && copy(data.process, '工艺路线已复制'),
        },
      ],
    }),
  ]
}

/** 汇总完整计划的班次指标。 */
export function summarizePlans(rows: readonly ProductionPlan[]) {
  let pending = 0
  let weight = 0
  let heats = 0
  for (const row of rows) {
    if (row.status === 'draft') pending++
    weight += Math.round(row.weight * 1000)
    heats += row.heats
  }
  return [
    { label: '当班排产', value: rows.length, unit: '项计划' },
    { label: '计划总量', value: formatWeight(weight / 1000), unit: 't' },
    { label: '待下达', value: pending, unit: '项待办' },
    { label: '当班炉次', value: heats, unit: '炉' },
  ]
}

/** 按产线核算班次负荷。 */
export function calculateCapacityLoads(rows: readonly ProductionPlan[]) {
  return SHIFT_CAPACITY.map(resource => {
    const plans = rows.filter(row => row.line === resource.line)
    const weight = plans.reduce((sum, row) => sum + row.weight, 0)
    const rate = Math.round((weight / resource.capacity) * 100)
    const level = rate > 100 ? 'exceeded' : rate > 85 ? 'near' : 'available'
    return {
      ...resource,
      weight,
      plans: plans.length,
      rate,
      indicator: CAPACITY_INDICATORS[level],
    }
  })
}

/** 创建与当前产线一致的定位条件。 */
export function createPlanPickerQuery(line: string): PlanPickerQuery {
  return { line, keyword: '', cast: '', grade: null, status: null }
}

/** 快捷关键词优先，弹窗内的产线与浇次条件继续参与匹配。 */
export function createPlanPickerSource(
  rows: ProductionPlan[],
  initialValues: PlanPickerQuery
) {
  return createLocalDataPickerSource({
    rows,
    rowKey: 'id',
    label: row => row.planNo,
    searchText: false,
    filter: (row, filters: PlanPickerQuery | undefined, { search }) => {
      const criteria = filters ?? initialValues
      return (
        matchesProductionPlan(
          row,
          criteria,
          criteria.line,
          (search || criteria.keyword).trim().toLowerCase()
        ) && row.cast.includes(criteria.cast.trim())
      )
    },
  })
}

/** 批量核对按计划号识别粘贴内容，选中值继续使用行键。 */
export function createBatchPlanSource(rows: ProductionPlan[]) {
  return createLocalDataPickerSource<ProductionPlan, string>({
    rows,
    rowKey: 'id',
    label: row => row.planNo,
    searchText: row => `${row.planNo} ${row.customer}`,
    code: row => row.planNo,
  })
}
