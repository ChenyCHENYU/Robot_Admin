/**
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-02 16:02:24
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2026-12-05 15:45:40
 * @FilePath: \Robot_Admin\src\views\production-sales\replica-demo\ladle\data.ts
 * @Description: 钢包查询、列定义和本地维护
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import type {
  FormOption,
  SearchFormItem,
} from '@robot-admin/naive-ui-components'
import {
  defineVueColumns,
  selectionColumn,
  type VueColDef,
} from '@agile-team/mach-table-vue'
import { STEEL_DEMO_FACTORY_OPTIONS } from '@/config/enums'
import {
  SPEC_RULES,
  compareWithSpec,
  validateValue,
  type RuleSpec,
} from '@robot-admin/form-validate'

export const blankLadle = (factory = 'YTS0') => ({
  id: '',
  factory,
  ladleNo: '',
  campaignNo: '',
  onlineDate: null as string | null,
  offlineDate: null as string | null,
  uses: null as number | null,
  vendor: '',
  troughDate: null as string | null,
  demolition: '',
  repair: '',
  remark: '',
  closed: null as string | null,
})

export type Ladle = ReturnType<typeof blankLadle>

type LadleField = Exclude<keyof Ladle, 'id'>

type Field = { label: string; rules?: RuleSpec[] } & (
  | { kind: 'select'; options: typeof STEEL_DEMO_FACTORY_OPTIONS }
  | { kind: 'date' }
  | { kind: 'number' }
  | { kind?: 'input'; maxLength: number }
)

const LADLE_FIELDS = {
  factory: {
    label: '工厂',
    kind: 'select',
    options: STEEL_DEMO_FACTORY_OPTIONS,
    rules: [SPEC_RULES.requiredText('请选择工厂')],
  },
  ladleNo: {
    label: '钢包编号',
    maxLength: 30,
    rules: [SPEC_RULES.requiredText('请填写钢包编号')],
  },
  campaignNo: {
    label: '炉役号',
    maxLength: 20,
    rules: [SPEC_RULES.requiredText('请填写炉役号')],
  },
  onlineDate: { label: '上线日期', kind: 'date' },
  offlineDate: { label: '下线日期', kind: 'date' },
  uses: { label: '炉役使用次数', kind: 'number' },
  vendor: { label: '耐材厂商', maxLength: 50 },
  troughDate: { label: '更换出钢槽日期', kind: 'date' },
  demolition: { label: '拆炉情况说明', maxLength: 200 },
  repair: { label: '修炉情况说明', maxLength: 200 },
  remark: { label: '备注', maxLength: 200 },
  closed: {
    label: '炉役关闭标记',
    kind: 'select',
    options: ['是', '否'].map(value => ({ label: value, value })),
  },
} satisfies Record<LadleField, Field>

const EDITOR_FIELDS = [
  'factory',
  'ladleNo',
  'campaignNo',
  'onlineDate',
  'offlineDate',
  'uses',
  'vendor',
  'troughDate',
  'demolition',
  'repair',
  'remark',
] satisfies LadleField[]

const TABLE_FIELDS = [
  ['factory', 112],
  ['ladleNo', 130],
  ['campaignNo', 120],
  ['onlineDate', 120],
  ['offlineDate', 120],
  ['uses', 130],
  ['vendor', 140],
  ['troughDate', 150],
  ['demolition', 180],
  ['repair', 180],
  ['remark', 140],
  ['closed', 130],
] satisfies [LadleField, number][]

const DATE_FORMAT = {
  valueMode: 'formatted',
  attrs: { valueFormat: 'yyyy-MM-dd' },
} as const
const INTEGER_INPUT = { min: 0, precision: 0 }

export const LADLE_EDITOR_FIELDS = EDITOR_FIELDS.map<FormOption<Ladle>>(
  prop => {
    const field: Field = LADLE_FIELDS[prop]
    const base = { prop, label: field.label, rules: field.rules }
    switch (field.kind) {
      case 'date':
        return { ...base, type: 'datePicker', ...DATE_FORMAT }
      case 'number':
        return {
          ...base,
          type: 'inputNumber',
          attrs: { ...INTEGER_INPUT, max: 9999999999 },
        }
      case 'select':
        return {
          ...base,
          type: 'select',
          children: field.options,
          attrs: { clearable: false },
        }
      default:
        return {
          ...base,
          type: 'input',
          attrs: {
            maxlength: field.maxLength,
            inputProps: { 'aria-label': field.label },
          },
        }
    }
  }
)

const SEARCH_FIELDS = [
  {
    prop: 'factory',
    type: 'select',
    list: LADLE_FIELDS.factory.options,
    defaultValue: 'YTS0',
    attrs: { clearable: false },
  },
  { prop: 'ladleNo', type: 'input' },
  { prop: 'campaignNo', type: 'input' },
  { prop: 'onlineDate', type: 'date', ...DATE_FORMAT },
  { prop: 'offlineDate', type: 'date', ...DATE_FORMAT },
  { prop: 'uses', type: 'number', attrs: INTEGER_INPUT },
  { prop: 'vendor', type: 'input' },
  { prop: 'troughDate', type: 'date', ...DATE_FORMAT },
  { prop: 'demolition', type: 'input' },
  { prop: 'repair', type: 'input' },
  { prop: 'remark', type: 'input' },
  { prop: 'closed', type: 'select', list: LADLE_FIELDS.closed.options },
] as const

export const LADLE_SEARCH = SEARCH_FIELDS.map<SearchFormItem<Ladle>>(field => ({
  ...field,
  label: LADLE_FIELDS[field.prop].label,
}))

export const LADLE_COLUMNS = defineVueColumns<Ladle>([
  selectionColumn({ width: 40 }),
  ...TABLE_FIELDS.map<VueColDef<Ladle>>(([key, width]) => ({
    field: key,
    headerName: LADLE_FIELDS[key].label,
    width,
    ...(key === 'factory' && {
      valueFormatter: ({ value }) =>
        STEEL_DEMO_FACTORY_OPTIONS.find(factory => factory.value === value)
          ?.label ?? '',
    }),
    ...(key === 'uses' && {
      render: row =>
        row.uses == null
          ? ''
          : h(
              NTag,
              { size: 'small', type: 'success', bordered: false, round: true },
              () => String(row.uses)
            ),
    }),
  })),
])

export const seedLadles = (): Ladle[] =>
  Array.from({ length: 16 }, (_, index) => {
    const factory = index < 13 ? 'YTS0' : 'DEMO2'
    const sequence = index + 1
    const closed = index % 5 === 4
    return {
      ...blankLadle(factory),
      id: `ladle-${sequence}`,
      ladleNo: `GB-${sequence.toString().padStart(2, '0')}`,
      campaignNo: `LY26-${(160 + sequence).toString()}`,
      onlineDate: `2026-11-${(10 + sequence).toString()}`,
      offlineDate: closed ? '2026-11-30' : null,
      uses: 42 + index * 3,
      vendor: ['华东耐材', '海川耐材', '北方耐材'][index % 3],
      troughDate: index % 3 === 0 ? '2026-11-28' : null,
      demolition: closed ? '寿命到期，按计划拆除' : '',
      repair: index % 3 === 0 ? '更换渣线砖' : '',
      remark: closed ? '本轮炉役结束' : '',
      closed: closed ? '是' : '否',
    }
  })

export const matchesLadle = (row: Ladle, query: Ladle) =>
  SEARCH_FIELDS.every(({ prop: key }) => {
    const value = query[key]
    if (value == null || value === '') return true
    if (typeof value !== 'string' || key === 'factory' || key === 'closed') {
      return row[key] === value
    }
    const cell = row[key]
    return typeof cell === 'string' && cell.includes(value.trim())
  })

/** 校验炉役标识和日期后，提交给编辑器的本地数据源。 */
export async function prepareLadle(
  draft: Ladle,
  records: readonly Ladle[]
): Promise<Ladle> {
  const ladleNo = draft.ladleNo.trim()
  const campaignNo = draft.campaignNo.trim()
  if (draft.onlineDate) {
    const error = await validateValue(draft.offlineDate, [
      compareWithSpec(
        '下线日期',
        () => draft.onlineDate,
        'gte',
        '下线日期不能早于上线日期'
      ),
    ])
    if (error) throw new Error(error)
  }
  if (
    records.some(
      row =>
        row.id !== draft.id &&
        row.factory === draft.factory &&
        row.ladleNo === ladleNo &&
        row.campaignNo === campaignNo
    )
  )
    throw new Error('当前工厂下已存在相同的钢包编号和炉役号')

  return {
    ...draft,
    id: draft.id || crypto.randomUUID(),
    ladleNo,
    campaignNo,
    closed: draft.closed || '否',
  }
}
