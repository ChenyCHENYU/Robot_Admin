/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-11-12
 * @FilePath: \Robot_Admin\src\views\production-sales\remote-workbench\data.ts
 * @Description: 远程订单工作台静态表格和表单配置
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import { SPEC_RULES } from '@robot-admin/form-validate'
import { createNumberCodec } from '@robot-admin/naive-ui-components/data'
import type {
  DescriptionField,
  FormOption,
} from '@robot-admin/naive-ui-components'
import type { OrderDraft, RemoteOrder } from './api'

export const { format: formatOrderWeight } = createNumberCodec({
  fractionDigits: 3,
  useGrouping: true,
})
export const ORDER_STATUS_TONES = {
  0: 'info',
  1: 'warning',
  2: 'success',
} as const

export const ORDER_DESCRIPTIONS = [
  { key: 'orderNo', label: '订单编号' },
  { key: 'statusLabel', label: '计划状态' },
  { key: 'customer', label: '订货客户' },
  { key: 'owner', label: '业务人员' },
  { key: 'delivery', label: '交付日期' },
  { key: 'urgentLabel', label: '交付要求' },
  { key: 'weight', label: '订货量 (t)', format: row => row.weight.toFixed(3) },
  { key: 'note', label: '订单备注', format: row => row.note || '—' },
] satisfies DescriptionField<
  RemoteOrder & { statusLabel: string; urgentLabel: string }
>[]

export const VARIANTS = [
  { value: 'delivery', label: '交付明细' },
  { value: 'quality', label: '质量追溯' },
]
export const DRAFT_FIELDS: FormOption<OrderDraft>[] = [
  {
    prop: 'owner',
    label: '业务人员',
    type: 'input',
    rules: [SPEC_RULES.requiredText('请填写业务人员', 'blur')],
    attrs: { maxlength: 30, inputProps: { 'aria-label': '订单业务人员' } },
  },
  {
    prop: 'urgent',
    label: '交付要求',
    type: 'select',
    attrs: { clearable: false, 'aria-label': '订单交付要求' },
  },
  {
    prop: 'note',
    label: '订单备注',
    type: 'input',
    attrs: { maxlength: 200, inputProps: { 'aria-label': '订单备注' } },
  },
]
