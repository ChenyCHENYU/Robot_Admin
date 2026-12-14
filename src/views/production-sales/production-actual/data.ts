/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-11-24
 * @FilePath: \Robot_Admin\src\views\production-sales\production-actual\data.ts
 * @Description: 炉次样例、实绩测量定义、录入表单及对照表
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */

import {
  actionsColumn,
  defineVueColumns,
  indexColumn,
  type RowStyleRule,
} from '@agile-team/mach-table-vue'
import { SPEC_RULES } from '@robot-admin/form-validate'
import type {
  FormConfig,
  FormOption,
  RecordListStatusType,
} from '@robot-admin/naive-ui-components'

const DEFAULT_ACTUAL = {
  received: 122.8,
  scrap: 18.5,
  hotMetal: 104.3,
  output: 119.42,
  temperature: 1625,
  ladle: 73,
  oxygen: 5600,
  argon: 86.5,
  nitrogen: 24.8,
  electricity: 1860,
  water: 42.6,
  gas: 156,
  powerOn: 38,
  tapTime: 6.5,
  bottomFlow: 42,
  pressure: 0.82,
  lance: 1250,
  slag: 4.25,
  carbon: 0.18,
  silicon: 0.25,
  manganese: 0.92,
  phosphorus: 0.018,
  sulfur: 0.015,
}
export type ActualModel = { [K in keyof typeof DEFAULT_ACTUAL]: number | null }

type ActualFieldKey = keyof ActualModel
type Measurement = readonly [
  key: ActualFieldKey,
  label: string,
  unit: string,
  limits?: readonly [min: number, max: number],
]
interface ActualSection {
  key: string
  title: string
  caption: string
  fields: readonly Measurement[]
}

const CHEMISTRY_FIELDS = [
  ['carbon', '碳 C', '%', [0.12, 0.22]],
  ['silicon', '硅 Si', '%', [0.15, 0.4]],
  ['manganese', '锰 Mn', '%', [0.7, 1.3]],
  ['phosphorus', '磷 P', '%', [0, 0.035]],
  ['sulfur', '硫 S', '%', [0, 0.03]],
] as const satisfies readonly Measurement[]

export const ACTUAL_SECTIONS = [
  {
    key: 'charge',
    title: '原料与产出',
    caption: '物料平衡 · 重量与温度',
    fields: [
      ['received', '受钢量', 't'],
      ['scrap', '废钢量', 't'],
      ['hotMetal', '铁水量', 't'],
      ['output', '出钢量', 't'],
      ['temperature', '出钢温度', '℃'],
      ['ladle', '钢包号', '号'],
    ],
  },
  {
    key: 'energy',
    title: '能源介质',
    caption: '能耗与气体 · 实际消耗',
    fields: [
      ['oxygen', '氧气', 'Nm³'],
      ['argon', '氩气', 'Nm³'],
      ['nitrogen', '氮气', 'Nm³'],
      ['electricity', '总电耗', 'kWh'],
      ['water', '冷却水', 't'],
      ['gas', '煤气', 'Nm³'],
    ],
  },
  {
    key: 'process',
    title: '炉况参数',
    caption: '过程实绩 · 吹炼与出钢',
    fields: [
      ['powerOn', '冶炼时长', 'min'],
      ['tapTime', '出钢时长', 'min'],
      ['bottomFlow', '底吹量', 'Nm³/h'],
      ['pressure', '底吹压力', 'MPa'],
      ['lance', '氧枪高度', 'mm'],
      ['slag', '渣量', 't'],
    ],
  },
  {
    key: 'chemistry',
    title: '成分与判定',
    caption: '成分实测 · 对照内控标准',
    fields: CHEMISTRY_FIELDS,
  },
] as const satisfies readonly ActualSection[]
export type ActualSectionKey = (typeof ACTUAL_SECTIONS)[number]['key']

const scheduledHeat = {
  id: 'HEAT-SCHEDULE',
  no: 'L2610290040',
  grade: 'Q235B',
  furnace: '1# 转炉',
  time: '9:05',
  state: '待复核',
  blowDelayMinutes: 0,
}

export const SCHEDULED_HEAT_NO = scheduledHeat.no

export const HEATS = [
  ...Array.from({ length: 7 }, (_, index) => ({
    id: `HEAT-${index + 1}`,
    no: `L261029${101 + index}`,
    furnace: `${(index % 2) + 1}# 转炉`,
    grade: ['Q355B', 'Q235B', 'HRB400E'][index % 3],
    time: `${8 + index}:35`,
    state: index < 2 ? '待复核' : '已归档',
    blowDelayMinutes: index === 0 ? 3 : 0,
  })),
  scheduledHeat,
]
export type ActualHeat = (typeof HEATS)[number]

/** 炉次初始化独立快照，零值和空值保留原有语义。 */
export function createActualRecord(index = 0): ActualModel {
  return { ...DEFAULT_ACTUAL, output: DEFAULT_ACTUAL.output + index * 0.25 }
}
/** 是否偏离标准与测量是否合法分开，偏离标准的真实测量仍可以保存。 */
export function inspectChemistry(model: ActualModel) {
  return CHEMISTRY_FIELDS.map(([id, name, unit, [min, max]]) => {
    const value = model[id]
    return {
      id,
      name,
      unit,
      min,
      max,
      value,
      failed: value !== null && (value < min || value > max),
    }
  })
}

type ChemistryRow = ReturnType<typeof inspectChemistry>[number]

interface ActualComparisonRow {
  readonly id: keyof ActualModel
  readonly name: string
  readonly previous: number | null
  readonly current: number | null
}

/** 录入和对照采用相同的测量标签。 */
const measurementLabel = (label: string, unit: string) => `${label} (${unit})`

/** 当前实绩和上一炉快照直接生成同一份对照数据，分组表与参考弹窗共用行。 */
export function createActualComparison(
  current: Readonly<ActualModel>,
  previous?: Readonly<ActualModel>
) {
  const groups = ACTUAL_SECTIONS.map(group => ({
    key: group.key,
    title: group.title,
    rows: group.fields.map<ActualComparisonRow>(([key, label, unit]) => ({
      id: key,
      name: measurementLabel(label, unit),
      current: current[key],
      previous: previous?.[key] ?? null,
    })),
  }))
  return {
    groups: groups.filter(group => group.key !== 'chemistry'),
    rows: previous ? groups.flatMap(group => group.rows) : [],
  }
}

const wholeNumberFields = new Set(['temperature', 'ladle', 'lance'])
const threeDecimalUnits = new Set(['%', 't', 'MPa'])

/** 同一份测量定义直接适配 C_Form。 */
function measurementInput(field: Measurement): FormOption<ActualModel> {
  const [prop, label, unit] = field
  return {
    prop,
    label: measurementLabel(label, unit),
    type: 'inputNumber',
    layout: { grid: { span: 4 } },
    attrs: {
      min: 0,
      precision: wholeNumberFields.has(prop)
        ? 0
        : threeDecimalUnits.has(unit)
          ? 3
          : 2,
      showButton: false,
    },
    rules: [SPEC_RULES.requiredNumber({ min: 0 }, `请填写非负的${label}`)],
  }
}

const entryGroups = ACTUAL_SECTIONS.map(({ fields, ...section }) => ({
  ...section,
  fields: fields.map(measurementInput),
}))

const sectionNavItems = ACTUAL_SECTIONS.map(({ key, title }) => ({
  key,
  label: title,
}))

const entryFormConfig: FormConfig<ActualModel> = {
  density: 'compact',
  layout: 'grid',
  labelPlacement: 'left',
  labelWidth: 128,
  grid: { cols: 12, minItemWidth: 270, xGap: 16 },
  showActions: false,
}

export const entryOptions = {
  groups: entryGroups,
  sections: sectionNavItems,
  config: entryFormConfig,
}

const HEAT_STATUS_TONES = new Map<string, RecordListStatusType>([
  ['待复核', 'warning'],
  ['退回补录', 'error'],
  ['已复核', 'success'],
  ['已归档', 'success'],
])
const describeHeat = (heat: ActualHeat) => ({
  title: heat.no,
  description: `${heat.time} · ${heat.furnace} · ${heat.grade}`,
  status: {
    label: heat.state,
    type: HEAT_STATUS_TONES.get(heat.state) ?? 'default',
  },
})

export const heatListOptions = {
  key: (heat: ActualHeat) => heat.id,
  describe: describeHeat,
}

const comparisonNumber = ({ value }: { value: unknown }) =>
  value === null ? '—' : String(value)

/** 三张小表共用业务列；表头、密度和布局由内置 detail 场景提供。 */
const summaryColumns = defineVueColumns<ActualComparisonRow>([
  { field: 'name', headerName: '实绩项目', minWidth: 88 },
  {
    field: 'current',
    headerName: '当前值',
    width: 88,
    minWidth: 64,
    valueFormatter: comparisonNumber,
  },
  {
    field: 'previous',
    headerName: '上炉值',
    width: 88,
    minWidth: 64,
    valueFormatter: comparisonNumber,
  },
])

const referenceColumns = defineVueColumns<ActualComparisonRow>([
  indexColumn({ headerName: '序号', width: 46 }),
  { field: 'name', headerName: '实绩项目', minWidth: 160 },
  { field: 'previous', headerName: '上一炉已保存值', width: 160 },
  { field: 'current', headerName: '当前炉次值', width: 150 },
])

export const comparisonOptions = {
  summaryColumns,
  columns: referenceColumns,
}

const chemistryRowStyles: readonly RowStyleRule<ChemistryRow>[] = [
  { when: ({ data }) => data.failed, tone: 'danger' },
]
const chemistryLocale = {
  emptyRows: '当前炉次无超限实测项',
  emptyRowsHint: '可切回全部项目，继续核对实测值与待检测项',
}

/** 注入锁定状态和定位操作，列配置不读取页面状态。 */
export function createChemistryOptions(
  isLocked: () => boolean,
  locate: (field: ChemistryRow['id']) => void
) {
  const columns = defineVueColumns<ChemistryRow>([
    indexColumn({ headerName: '序号', width: 46 }),
    { field: 'name', headerName: '检测项目' },
    { field: 'unit', headerName: '单位', width: 80 },
    { field: 'min', headerName: '内控下限', width: 130 },
    { field: 'max', headerName: '内控上限', width: 130 },
    {
      field: 'value',
      headerName: '实测值',
      width: 130,
      valueFormatter: ({ value }) =>
        value === null ? '—' : Number(value).toFixed(3),
    },
    {
      colId: 'result',
      headerName: '核对结果',
      width: 130,
      valueGetter: ({ data }) => {
        if (!data) return undefined
        if (data.value === null) return '待检测'
        return data.failed ? '偏差待复核' : '范围内'
      },
      status: { 待检测: 'neutral', 偏差待复核: 'danger', 范围内: 'success' },
    },
    actionsColumn<ChemistryRow>({
      width: 66,
      actions: [
        {
          icon: 'edit',
          label: '定位实测录入',
          disabled: isLocked,
          onClick: ({ data }) => data && locate(data.id),
        },
      ],
    }),
  ])
  return { columns, rowStyles: chemistryRowStyles, locale: chemistryLocale }
}
