/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-10-18
 * @FilePath: \Robot_Admin\src\views\demo\09-form-search\data.ts
 * @Description: 搜索演示字段、重置默认值与结果生成
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import {
  createDataPickerSearchField,
  createLocalDataPickerSource,
} from '@robot-admin/naive-ui-components/C_DataPicker'
import { defineTableColumns } from '@robot-admin/naive-ui-components/C_Table'
import type {
  FilterField,
  FilterGroup,
  FilterNode,
  SearchFormItem,
  SearchDateRangeValue,
  TabbedQueryContext,
  TabsValue,
} from '@robot-admin/naive-ui-components'
import { delayWithSignal } from '@/utils/abort'

export interface BaseFormParams {
  pageNum: number
  pageSize: number
}

export interface BasicFormParams extends BaseFormParams {
  name: string
  status: number | null
  dateRange: SearchDateRangeValue
}

export interface AdvancedFormParams extends BaseFormParams {
  keyword: string
  category: string | null
  level: string | null
  region: string
  timeRange: SearchDateRangeValue
  price: string
  tags: string
  department: string | null
  priority: string | null
  assignee: string
  project: string
  version: string
}

export interface MegaFormParams extends BaseFormParams {
  [key: `field${number}`]: string
}

export interface FormConfig<T extends BaseFormParams> {
  params: T
  items: SearchFormItem<T>[]
  historyKey: string
}

export interface SearchResult {
  id: number
  [key: string]: unknown
}

/** 搜索与表格共享密度，保留每个示例的独立草稿。 */
export const DENSITY_OPTIONS = [
  { label: '紧凑', value: 'compact' },
  { label: '标准', value: 'default' },
  { label: '舒适', value: 'comfortable' },
] as const

export interface SearchPreviewRow extends SearchResult {
  name: string
  status: number
  createdAt: number
}

/** 基础搜索使用真实可筛选的内存数据，状态 0 同样有效。 */
export const SEARCH_PREVIEW_ROWS: SearchPreviewRow[] = [
  {
    id: 1,
    name: '张三',
    status: 1,
    createdAt: new Date(2026, 9, 16, 10).getTime(),
  },
  {
    id: 2,
    name: '李四',
    status: 0,
    createdAt: new Date(2026, 9, 17, 14).getTime(),
  },
  {
    id: 3,
    name: '王五',
    status: 2,
    createdAt: new Date(2026, 9, 18, 9).getTime(),
  },
]

/** 独立建议输入复用本地业务样例，不依赖后台搜索服务。 */
export const SEARCH_NAME_SUGGESTIONS = SEARCH_PREVIEW_ROWS.map(row => row.name)

/** 根据已提交的条件筛选，输入草稿与列表查询分开。 */
export function filterSearchPreview(
  params: BasicFormParams
): SearchPreviewRow[] {
  const name = params.name.trim().toLowerCase()
  const range = params.dateRange ?? []
  const timestamps = range.map(value =>
    typeof value === 'number' ? value : new Date(value).getTime()
  )
  return SEARCH_PREVIEW_ROWS.filter(
    row =>
      (!name || row.name.toLowerCase().includes(name)) &&
      (params.status === null || row.status === params.status) &&
      (timestamps.length !== 2 ||
        !timestamps.every(Number.isFinite) ||
        (row.createdAt >= timestamps[0] && row.createdAt <= timestamps[1]))
  )
}

// 基础示例配置
export const basicFormConfig: FormConfig<BasicFormParams> = {
  params: {
    name: '',
    status: null,
    dateRange: null,
    pageNum: 1,
    pageSize: 10,
  },
  items: [
    { type: 'input', prop: 'name', placeholder: '请输入用户名称', hisList: [] },
    {
      type: 'select',
      prop: 'status',
      placeholder: '请选择状态',
      list: [
        { labelDefault: '启用', value: 1 },
        { labelDefault: '禁用', value: 0 },
        { labelDefault: '待审核', value: 2 },
      ],
    },
    { type: 'date-range', prop: 'dateRange', placeholder: '请选择时间范围' },
  ],
  historyKey: 'basic_search_history',
}

// 高级示例配置
export const advancedFormConfig: FormConfig<AdvancedFormParams> = {
  params: {
    keyword: '',
    category: null,
    level: null,
    region: '',
    timeRange: null,
    price: '',
    tags: '',
    department: null,
    priority: null,
    assignee: '',
    project: '',
    version: '',
    pageNum: 1,
    pageSize: 20,
  },
  items: [
    {
      type: 'input',
      prop: 'keyword',
      placeholder: '请输入关键词搜索',
      hisList: [],
    },
    {
      type: 'select',
      prop: 'category',
      placeholder: '请选择分类',
      list: [
        { labelDefault: '科技', value: '科技' },
        { labelDefault: '教育', value: '教育' },
        { labelDefault: '娱乐', value: '娱乐' },
      ],
    },
    {
      type: 'select',
      prop: 'level',
      placeholder: '请选择级别',
      list: [
        { labelDefault: '初级', value: '初级' },
        { labelDefault: '中级', value: '中级' },
        { labelDefault: '高级', value: '高级' },
      ],
    },
    { type: 'input', prop: 'region', placeholder: '请输入地区', hisList: [] },
    { type: 'date-range', prop: 'timeRange', placeholder: '请选择时间范围' },
    { type: 'input', prop: 'price', placeholder: '请输入价格', hisList: [] },
    { type: 'input', prop: 'tags', placeholder: '请输入标签', hisList: [] },
    {
      type: 'select',
      prop: 'department',
      placeholder: '请选择部门',
      list: [
        { labelDefault: '技术部', value: '技术部' },
        { labelDefault: '产品部', value: '产品部' },
        { labelDefault: '运营部', value: '运营部' },
      ],
    },
    {
      type: 'select',
      prop: 'priority',
      placeholder: '请选择优先级',
      list: [
        { labelDefault: '高', value: '高' },
        { labelDefault: '中', value: '中' },
        { labelDefault: '低', value: '低' },
      ],
    },
    {
      type: 'input',
      prop: 'assignee',
      placeholder: '请输入负责人',
      hisList: [],
    },
    {
      type: 'input',
      prop: 'project',
      placeholder: '请输入项目名称',
      hisList: [],
    },
    {
      type: 'input',
      prop: 'version',
      placeholder: '请输入版本号',
      hisList: [],
    },
  ],
  historyKey: 'advanced_search_history',
}

/** 生成同名的空白查询字段和初始模型，用于演示折叠后的大量字段。 */
function createMegaFormConfig(fieldCount = 16): FormConfig<MegaFormParams> {
  const params: MegaFormParams = {
    pageNum: 1,
    pageSize: 50,
    ...Object.fromEntries(
      Array.from({ length: fieldCount }, (_, i) => [`field${i + 1}`, ''])
    ),
  }

  const items = Array.from(
    { length: fieldCount },
    (_, i): SearchFormItem<MegaFormParams> => ({
      type: 'input',
      prop: `field${i + 1}`,
      placeholder: `请输入字段${i + 1}`,
      hisList: [],
    })
  )

  return { params, items, historyKey: 'mega_search_history' }
}

export const megaFormConfig = createMegaFormConfig()

// 模拟数据生成器
const mockDataGenerators = {
  basic: (params: Partial<BasicFormParams>) => [
    {
      id: 1,
      name: params.name || '用户1',
      status: params.status ?? '启用',
    },
    {
      id: 2,
      name: params.name || '用户2',
      status: params.status ?? '禁用',
    },
  ],
  advanced: (params: Partial<AdvancedFormParams>) => [
    {
      id: 1,
      keyword: params.keyword || '关键词1',
      category: params.category || '科技',
    },
    {
      id: 2,
      keyword: params.keyword || '关键词2',
      category: params.category || '教育',
    },
  ],
  mega: (params: object) => [
    { id: 1, type: '超多字段测试', fields: Object.keys(params).length },
  ],
} as const

// 生成模拟搜索结果
/**
 *
 */
export function generateMockResults(
  type: keyof typeof mockDataGenerators,
  params: Partial<BasicFormParams> & Partial<AdvancedFormParams>
): SearchResult[] {
  return mockDataGenerators[type]?.(params) || []
}

/** 选择条件直接保留业务模型，不继承组件库的开放索引。 */
export interface SelectionSearchParams {
  statuses: number[]
  enabled: boolean | null
}

/** 使用组件原生字段契约；多选和布尔值无需页面自行编码。 */
export const SELECTION_SEARCH_FIELDS: SearchFormItem<SelectionSearchParams>[] =
  [
    {
      type: 'select',
      prop: 'statuses',
      placeholder: '可多选账号状态',
      attrs: { multiple: true },
      list: [
        { label: '启用', value: 1 },
        { label: '禁用', value: 0 },
        { label: '待审核', value: 2 },
      ],
    },
    {
      type: 'select',
      prop: 'enabled',
      placeholder: '是否可用',
      // 清空代表不限；重置恢复页面默认的「不可用」。
      defaultValue: false,
      list: [
        { label: '可用', value: true },
        { label: '不可用', value: false },
      ],
    },
  ]

/** 两组条件取交集；空多选和清空布尔条件分别代表不限。 */
export function filterSelectionPreview(
  params: SelectionSearchParams
): SearchPreviewRow[] {
  const { statuses } = params
  return SEARCH_PREVIEW_ROWS.filter(
    row =>
      (statuses.length === 0 || statuses.includes(row.status)) &&
      (params.enabled === null || (row.status === 1) === params.enabled)
  )
}

// 订单的页签、组合筛选和分页模拟接口共用同一套数据。
export const ORDER_TABS = [
  { key: 'pending', label: '待处理' },
  { key: 'done', label: '已处理' },
] as const

const customers = [
  { id: '0001', name: '云岭装备', region: '华东' },
  { id: '0002', name: '越泽新材', region: '华北' },
  { id: '0003', name: '启越制造', region: '华南' },
  { id: '0004', name: '海川工业', region: '西南' },
]

const priorities = [
  { value: 'normal', label: '普通' },
  { value: 'urgent', label: '加急' },
] as const

const currency = new Intl.NumberFormat('zh-CN', {
  style: 'currency',
  currency: 'CNY',
})

const orders = ORDER_TABS.flatMap(tab =>
  Array.from({ length: 24 }, (_, index) => {
    const customer = customers[index % customers.length]
    const priority =
      priorities[Math.floor(index / customers.length) % priorities.length]
    return {
      id: `${tab.key === 'pending' ? 'PD' : 'DN'}-${String(index + 1).padStart(3, '0')}`,
      tab: tab.key,
      status: tab.label,
      customerId: customer.id,
      customerName: customer.name,
      amount: 3600 + index * 600,
      priority: priority.value,
      priorityLabel: priority.label,
    }
  })
)

type Order = (typeof orders)[number]
type OrderFilterField = 'amount' | 'priority'

export interface OrderSearch {
  customerId: string | null
}

export interface OrderQuery extends OrderSearch {
  filter: FilterGroup<OrderFilterField>
}

export const ORDER_COLUMNS = defineTableColumns<Order>([
  { key: 'id', title: '订单号', minWidth: 100 },
  { key: 'customerName', title: '客户', minWidth: 120 },
  { key: 'status', title: '办理状态', minWidth: 100 },
  { key: 'priorityLabel', title: '优先级', minWidth: 90 },
  {
    key: 'amount',
    title: '订单金额',
    minWidth: 110,
    render: row => currency.format(row.amount),
  },
])

export const ORDER_SEARCH_FIELDS: SearchFormItem<OrderSearch>[] = [
  {
    prop: 'customerId',
    label: '客户',
    type: 'custom',
    defaultValue: null,
    render: createDataPickerSearchField({
      source: createLocalDataPickerSource({
        rows: customers,
        rowKey: 'id',
        label: row => `${row.id} · ${row.name}`,
        searchText: row => `${row.id} ${row.name} ${row.region}`,
      }),
      columns: [
        { key: 'id', title: '客户编码', width: 90 },
        { key: 'name', title: '客户名称', minWidth: 100 },
        { key: 'region', title: '区域', width: 70 },
      ],
      presentation: 'popover',
      commitOnSelect: true,
      placeholder: '选择客户（支持编号、名称搜索）',
      popup: { width: 460, maxHeight: 230 },
    }),
  },
]

export const ORDER_FILTER_FIELDS: readonly FilterField<OrderFilterField>[] = [
  {
    key: 'amount',
    label: '订单金额',
    type: 'number',
    operators: ['gte', 'lte'],
  },
  {
    key: 'priority',
    label: '优先级',
    type: 'select',
    operators: ['eq'],
    options: priorities,
  },
]

/** 只解释本演示公开的金额和优先级操作符。 */
function matchesFilter(
  order: Order,
  condition: FilterNode<OrderFilterField>
): boolean {
  if (condition.type === 'group') {
    if (condition.operator === 'and')
      return condition.children.every(child => matchesFilter(order, child))
    return condition.children.some(child => matchesFilter(order, child))
  }
  switch (condition.operator) {
    case 'eq':
      return order[condition.field] === condition.value
    case 'gte':
      return (
        typeof condition.value === 'number' && order.amount >= condition.value
      )
    case 'lte':
      return (
        typeof condition.value === 'number' && order.amount <= condition.value
      )
    default:
      return false
  }
}

/** 两个页签速度不同，便于观察快速切换时当前结果仍只属于活动页签。 */
export async function requestDemoOrders({
  tab,
  query,
  page,
  pageSize,
  signal,
}: TabbedQueryContext<TabsValue, OrderQuery>) {
  await delayWithSignal(tab === 'pending' ? 260 : 80, signal)
  signal.throwIfAborted()
  const matches = orders.filter(
    order =>
      order.tab === tab &&
      (!query.customerId || order.customerId === query.customerId) &&
      matchesFilter(order, query.filter)
  )
  const start = (page - 1) * pageSize
  return { data: matches.slice(start, start + pageSize), total: matches.length }
}
