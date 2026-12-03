/**
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-02 16:18:00
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2026-12-03 00:29:08
 * @FilePath: \Robot_Admin\src\views\production-sales\replica-demo\components\ReferenceLedger\data.ts
 * @Description: 炼钢基础资料的通用查询和维护台账
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import type { FormOption } from '@robot-admin/naive-ui-components/C_Form'
import type { ActionItem } from '@robot-admin/naive-ui-components/C_ActionBar'
import type { SearchFormItem } from '@robot-admin/naive-ui-components/C_FormSearch'
import { actionIcons } from '../../../shared/actionIcons'
import {
  defineVueColumns,
  selectionColumn,
  type RowClickEvent,
  useMachTable,
} from '@agile-team/mach-table-vue'
import { statusTag } from '../../../shared/presentation'
import { useReplicaConfirm } from '../../useReplicaConfirm'
import { useReplicaEditor } from '../../useReplicaEditor'

type Value = string | number | null
type ReferenceRow = { id: string } & Record<string, Value>

export interface ReferenceField {
  key: string
  label: string
  tableLabel?: string
  query?: boolean
  required?: boolean
  readOnly?: boolean
  hidden?: boolean
  width?: number
  options?: { label: string; value: string }[]
  numeric?: boolean
  tag?: Record<string, 'default' | 'info' | 'success' | 'warning' | 'error'>
}

export interface ReferenceDefinition {
  key: string
  title: string
  listTitle: string
  fields: ReferenceField[]
  rows: ReferenceRow[]
  defaults?: Record<string, Value>
  toggles?: boolean
  picker?: { label: string; code: string; text: string; preview: string[] }
}

export const WORKSHOP = ['电炉', 'LC', 'LF1', 'LF2', 'LF3', 'VOD1', '连铸']
export const optionsFor = (values: readonly string[]) =>
  values.map(value => ({ label: value, value }))
export const WORKSHOP_OPTIONS = optionsFor(WORKSHOP)
export const PLANTS = optionsFor(['烟台工厂', '演示二厂'])

/** 将字段、样例和选项保持在同一页签配置中。 */
export function referenceDefinition(
  key: string,
  title: string,
  listTitle: string,
  fields: ReferenceField[],
  entries: Value[][],
  settings: Pick<ReferenceDefinition, 'defaults' | 'toggles' | 'picker'> = {}
): ReferenceDefinition {
  return {
    key,
    title,
    listTitle,
    fields,
    ...settings,
    rows: entries.map((entry, index) => ({
      ...Object.fromEntries(
        fields.map((field, position) => [field.key, entry[position] ?? ''])
      ),
      id: `reference-${index + 1}`,
    })),
  }
}

/** 页签身份来自账册键，标题仅用于展示。 */
export function defineReferenceTabs(
  definitions: readonly ReferenceDefinition[]
) {
  return {
    items: definitions.map(({ key, title }) => ({ key, label: title })),
    ledgers: Object.fromEntries(definitions.map(item => [item.key, item])),
  }
}

/** 每个页签持有独立表单和数据，切换时由缓存保留原输入。 */
export function useReferenceLedger(definition: ReferenceDefinition) {
  const message = useMessage()
  const confirm = useReplicaConfirm()
  const records = ref(definition.rows.map(row => ({ ...row })))
  const newRow = (): ReferenceRow => ({
    ...Object.fromEntries(
      definition.fields.map(field => [field.key, field.numeric ? null : ''])
    ),
    ...definition.defaults,
    id: '',
  })
  const queryFields = definition.fields.filter(field => field.query)
  const searchFields: SearchFormItem<ReferenceRow>[] = queryFields.map(
    field => ({
      prop: field.key,
      label: field.label,
      type: field.options ? 'select' : field.numeric ? 'number' : 'input',
      list: field.options,
      defaultValue: definition.defaults?.[field.key],
    })
  )
  const editFields = definition.fields.filter(field => !field.readOnly)
  const editorFields: FormOption<ReferenceRow>[] = editFields.map(field => ({
    prop: field.key,
    label: field.label,
    type: field.options ? 'select' : field.numeric ? 'inputNumber' : 'input',
    required: field.required,
    children: field.options,
    attrs: {
      ...(field.numeric && { precision: 4 }),
      inputProps: { 'aria-label': field.label },
    },
  }))
  const initialQuery = newRow()
  const applied = ref(newRow())
  const currentId = ref('')
  const picker = ref(null as string | null)

  const rows = computed(() =>
    records.value.filter(row =>
      queryFields.every(field => {
        const value = applied.value[field.key]
        if (value == null || value === '') return true
        const actual = row[field.key]
        if (field.options || typeof value === 'number') return actual === value
        return typeof actual === 'string' && actual.includes(value.trim())
      })
    )
  )
  const current = computed(() =>
    records.value.find(row => row.id === currentId.value)
  )
  const { ref: tableRef, api } = useMachTable<ReferenceRow>()
  const selected = () => api.value?.selection.getRows() ?? []

  const columns = defineVueColumns<ReferenceRow>([
    selectionColumn({ width: 40 }),
    ...definition.fields
      .filter(field => !field.hidden)
      .map(field => ({
        field: field.key,
        headerName: field.tableLabel ?? field.label,
        width: field.width ?? 116,
        ...(field.tag && {
          render: (row: ReferenceRow) => {
            const value = row[field.key]
            return typeof value === 'string' && value
              ? statusTag(value, field.tag?.[value] ?? 'default')
              : ''
          },
        }),
      })),
  ])

  /** 编辑只读字段的值随原记录展示，保存时保留。 */
  function prepareRow(draft: ReferenceRow): ReferenceRow {
    const missing = editFields.find(
      ({ key, required }) =>
        required &&
        (draft[key] == null ||
          (typeof draft[key] === 'string' && !draft[key].trim()))
    )
    if (missing) throw new Error(`请填写${missing.label}`)
    if (draft.id) return draft
    const row = { ...draft, id: crypto.randomUUID() }
    return definition.toggles
      ? {
          ...row,
          creator: '演示操作员',
          created: new Date().toLocaleString('sv-SE'),
        }
      : row
  }

  const editor = useReplicaEditor({
    createNewRow: newRow,
    editor: {
      createTitle: `新增${definition.title}`,
      editTitle: `修改${definition.title}`,
      prepareSubmit: prepareRow,
    },
    mutations: {
      create: async row => {
        records.value = [row, ...records.value]
        message.success('记录已保存')
      },
      update: async row => {
        records.value = records.value.map(item =>
          item.id === row.id ? row : item
        )
        message.success('记录已保存')
      },
    },
    onError: error => {
      message.warning(error.message)
    },
  })

  /** 用下拉选料直接定位并维护原物料主档。 */
  function pick(id: string | null) {
    picker.value = id
    const row = records.value.find(item => item.id === id)
    if (!row) return
    currentId.value = row.id
    editor.openEdit(row)
  }

  /** 删除和状态切换使用同一个确认入口。 */
  async function batch(label: '删除' | '启用' | '停用') {
    const rows = selected()
    if (!rows.length) {
      message.warning(`请先勾选要${label}的记录`)
      return
    }
    const eligible =
      label === '删除' ? rows : rows.filter(row => row.enabled !== label)
    if (!eligible.length) {
      message.warning(`选中的记录已全部${label}`)
      return
    }
    const ids = new Set(eligible.map(row => row.id))
    const accepted = await confirm({
      title: label,
      content: `确定${label}选中的 ${ids.size} 条记录吗？`,
    })
    if (!accepted) return
    records.value =
      label === '删除'
        ? records.value.filter(row => !ids.has(row.id))
        : records.value.map(row =>
            ids.has(row.id) ? { ...row, enabled: label } : row
          )
    message.success(`${label}完成`)
  }

  const toolbar: ActionItem[] = [
    { key: 'create', onClick: editor.openCreate },
    {
      key: 'edit',
      label: definition.toggles ? '编辑' : '修改',
      onClick: () => {
        const [row, ...others] = selected()
        if (!row || others.length) message.warning('请勾选一条要修改的记录')
        else editor.openEdit(row)
      },
    },
    { key: 'delete', onClick: () => batch('删除') },
    {
      key: 'enable',
      label: '启用',
      type: 'success',
      show: Boolean(definition.toggles),
      buttonProps: { renderIcon: actionIcons.check, secondary: true },
      onClick: () => batch('启用'),
    },
    {
      key: 'disable',
      label: '停用',
      type: 'warning',
      show: Boolean(definition.toggles),
      buttonProps: { renderIcon: actionIcons.close, secondary: true },
      onClick: () => batch('停用'),
    },
  ]

  const view = reactive({
    searchFields,
    toolbar,
    rows,
    columns,
    current,
    search: (params: ReferenceRow) => {
      applied.value = params
    },
    click: ({ rowNode }: RowClickEvent<ReferenceRow>) => {
      currentId.value = rowNode.data?.id ?? ''
    },
    picker: { current: picker, records, pick },
  })
  return { view, tableRef, initialQuery, editor, editorFields }
}
