/**
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-02 16:02:24
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2026-12-03 10:37:00
 * @FilePath: \Robot_Admin\src\views\production-sales\replica-demo\ladle\data.ts
 * @Description: 钢包查询、列定义和本地维护
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import type { FormOption } from '@robot-admin/naive-ui-components/C_Form'
import type { ActionItem } from '@robot-admin/naive-ui-components/C_ActionBar'
import type { SearchFormItem } from '@robot-admin/naive-ui-components/C_FormSearch'
import {
  defineVueColumns,
  selectionColumn,
  useMachTable,
  type VueColDef,
} from '@agile-team/mach-table-vue'
import { statusTag } from '../../shared/presentation'
import { actionIcons, BUSINESS_DIALOG_BUTTONS } from '../../shared/actionIcons'
import { FACTORIES, YES_NO } from '../presentation'
import { useFormModalEditor } from '@robot-admin/naive-ui-components/C_FormModal'

const blankLadle = (factory = 'YTS0') => ({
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

type Ladle = ReturnType<typeof blankLadle>

type Field = {
  label: string
  width: number
  required?: boolean
} & (
  | {
      key: 'factory' | 'closed'
      kind: 'select'
      options: typeof FACTORIES
      readOnly?: boolean
    }
  | { key: 'onlineDate' | 'offlineDate' | 'troughDate'; kind: 'date' }
  | { key: 'uses'; kind: 'number' }
  | {
      key:
        'ladleNo' | 'campaignNo' | 'vendor' | 'demolition' | 'repair' | 'remark'
      kind?: 'input'
      maxLength: number
    }
)

const LADLE_FIELDS: Field[] = [
  {
    key: 'factory',
    label: '工厂',
    width: 112,
    kind: 'select',
    options: FACTORIES,
    required: true,
  },
  {
    key: 'ladleNo',
    label: '钢包编号',
    width: 130,
    maxLength: 30,
    required: true,
  },
  {
    key: 'campaignNo',
    label: '炉役号',
    width: 120,
    maxLength: 20,
    required: true,
  },
  { key: 'onlineDate', label: '上线日期', width: 120, kind: 'date' },
  { key: 'offlineDate', label: '下线日期', width: 120, kind: 'date' },
  { key: 'uses', label: '炉役使用次数', width: 130, kind: 'number' },
  { key: 'vendor', label: '耐材厂商', width: 140, maxLength: 50 },
  { key: 'troughDate', label: '更换出钢槽日期', width: 150, kind: 'date' },
  { key: 'demolition', label: '拆炉情况说明', width: 180, maxLength: 200 },
  { key: 'repair', label: '修炉情况说明', width: 180, maxLength: 200 },
  { key: 'remark', label: '备注', width: 140, maxLength: 200 },
  {
    key: 'closed',
    label: '炉役关闭标记',
    width: 130,
    kind: 'select',
    options: YES_NO,
    readOnly: true,
  },
]

const DATE_FORMAT = {
  valueMode: 'formatted',
  attrs: { valueFormat: 'yyyy-MM-dd' },
} as const
const INTEGER_INPUT = { min: 0, precision: 0 }

export const LADLE_EDITOR_FIELDS = LADLE_FIELDS.filter(
  field => !('readOnly' in field && field.readOnly)
).map<FormOption<Ladle>>(field => {
  const base = { prop: field.key, label: field.label, required: field.required }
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
})

export const LADLE_SEARCH = LADLE_FIELDS.map<SearchFormItem<Ladle>>(field => {
  const { label } = field
  switch (field.kind) {
    case 'date':
      return { prop: field.key, label, type: 'date', ...DATE_FORMAT }
    case 'number':
      return { prop: field.key, label, type: 'number', attrs: INTEGER_INPUT }
    case 'select': {
      const select = { label, type: 'select', list: field.options } as const
      return field.key === 'factory'
        ? {
            ...select,
            prop: 'factory',
            defaultValue: 'YTS0',
            attrs: { clearable: false },
          }
        : { ...select, prop: 'closed' }
    }
    default:
      return { prop: field.key, label, type: 'input' }
  }
})

export const LADLE_COLUMNS = defineVueColumns<Ladle>([
  selectionColumn({ width: 40 }),
  ...LADLE_FIELDS.map<VueColDef<Ladle>>(({ key, label, width }) => ({
    field: key,
    headerName: label,
    width,
    ...(key === 'factory' && {
      valueFormatter: ({ value }) =>
        FACTORIES.find(factory => factory.value === value)?.label ?? '',
    }),
    ...(key === 'uses' && {
      render: row =>
        row.uses == null ? '' : statusTag(String(row.uses), 'success'),
    }),
  })),
])

const seedLadles = (): Ladle[] =>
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

const matchesLadle = (row: Ladle, query: Ladle) =>
  LADLE_FIELDS.every(({ key }) => {
    const value = query[key]
    if (value == null || value === '') return true
    if (typeof value !== 'string' || key === 'factory' || key === 'closed') {
      return row[key] === value
    }
    const cell = row[key]
    return typeof cell === 'string' && cell.includes(value.trim())
  })

/** 查询表单、编辑表单和已应用条件分别持有，输入时不会重排列表。 */
export function useLadleDemo() {
  const message = useMessage()
  const dialog = useDialog()
  const records = ref(seedLadles())
  const query = ref(blankLadle())
  const applied = ref({ ...query.value })
  const rows = computed(() =>
    records.value.filter(row => matchesLadle(row, applied.value))
  )

  const { ref: tableRef, api } = useMachTable<Ladle>()
  const selected = () => api.value?.selection.getRows() ?? []

  /** 应用查询条件，保持编辑框的即时输入独立。 */
  function search(params: Ladle) {
    applied.value = params
  }

  /** 校验炉役标识和日期后，提交给编辑器的本地数据源。 */
  function prepareLadle(draft: Ladle): Ladle {
    const ladleNo = draft.ladleNo.trim()
    const campaignNo = draft.campaignNo.trim()
    if (!draft.factory || !ladleNo || !campaignNo)
      throw new Error('请填写工厂、钢包编号和炉役号')
    if (
      draft.onlineDate &&
      draft.offlineDate &&
      draft.offlineDate < draft.onlineDate
    )
      throw new Error('下线日期不能早于上线日期')
    if (
      records.value.some(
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

  const { editor, open } = useFormModalEditor((draft: Ladle) => {
    const row = prepareLadle(draft)
    records.value = [row, ...records.value.filter(item => item.id !== row.id)]
    message.success('钢包记录已保存')
  })

  /** 确认删除所选记录，完成后清除选择。 */
  function remove() {
    const ids = new Set(selected().map(row => row.id))
    if (!ids.size) {
      message.warning('请先勾选要删除的钢包记录')
      return
    }
    dialog.warning({
      ...BUSINESS_DIALOG_BUTTONS,
      positiveButtonProps: {
        type: 'error',
        renderIcon: actionIcons.deleteOutline,
      },
      title: '删除钢包记录',
      content: `确定删除选中的 ${ids.size} 条钢包记录吗？`,
      positiveText: '删除',
      negativeText: '取消',
      onPositiveClick: () => {
        records.value = records.value.filter(row => !ids.has(row.id))
        message.success('选中记录已删除')
      },
    })
  }

  const toolbar: ActionItem[] = [
    {
      key: 'create',
      onClick: () =>
        open(blankLadle(query.value.factory), '新增钢包', 'create'),
    },
    {
      key: 'edit',
      label: '修改',
      onClick: () => {
        const [row, ...others] = selected()
        if (!row || others.length) message.warning('请勾选一条要修改的钢包记录')
        else open(row, '修改钢包')
      },
    },
    { key: 'delete', onClick: remove },
  ]

  const view = reactive({ query, rows, toolbar, search })
  return { view, tableRef, editor }
}
