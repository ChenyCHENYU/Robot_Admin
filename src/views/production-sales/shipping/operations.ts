/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-10-29
 * @FilePath: \Robot_Admin\src\views\production-sales\shipping\operations.ts
 * @Description: 发运任务编制弹窗与按状态开放的操作栏
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import { createSpec, SPEC_RULES } from '@robot-admin/form-validate'
import type { Ref } from 'vue'
import type { ActionItem, FormOption } from '@robot-admin/naive-ui-components'
import { useFormModalEditor } from '@robot-admin/naive-ui-components/C_FormModal'
import { useComponentFeedback } from '@robot-admin/naive-ui-components/config'

import { parseShippingWindow, type Shipment } from './data'

const SHIPPING_WINDOW_ERROR =
  '请填写有效的装车窗口，结束时间须晚于开始时间（如 09:00 — 10:00）'

export const SHIPMENT_EDIT_FIELDS: FormOption<Shipment>[] = [
  { prop: 'no', label: '发运单号', type: 'input', readonly: true },
  {
    prop: 'customer',
    label: '客户',
    type: 'input',
    rules: [SPEC_RULES.requiredText('请填写客户')],
  },
  {
    prop: 'grade',
    label: '钢种',
    type: 'select',
    children: ['Q355B', 'Q235B', 'HRB400E'].map(value => ({
      value,
      label: value,
    })),
    rules: [SPEC_RULES.requiredText('请选择钢种')],
  },
  {
    prop: 'destination',
    label: '目的地',
    type: 'select',
    children: ['南京港', '无锡库', '南通港'].map(value => ({
      value,
      label: value,
    })),
    rules: [SPEC_RULES.requiredText('请选择目的地')],
  },
  {
    prop: 'weightKg',
    label: '计划量 (kg)',
    type: 'inputNumber',
    attrs: { min: 1, precision: 0, showButton: false },
    rules: [
      SPEC_RULES.requiredNumber(
        { kind: 'integer', min: 1 },
        '请填写正整数公斤数'
      ),
    ],
  },
  {
    prop: 'window',
    label: '装车窗口',
    type: 'input',
    placeholder: '09:00 — 10:00',
    rules: [
      {
        ...createSpec(
          [],
          value => parseShippingWindow(value) !== null,
          SHIPPING_WINDOW_ERROR
        ),
        required: true,
      },
    ],
  },
]

/** 任务编制与车辆安排共用当前任务；已开始装车的任务禁止重写计划。 */
export function useShipmentOperations(context: {
  rows: Ref<Shipment[]>
  currentId: Ref<string>
  notice: Ref<string>
  activate: (id: string) => void
  vehicleDirty: () => boolean
}) {
  const { rows, currentId, notice, activate, vehicleDirty } = context
  const message = useComponentFeedback()
  const detailVisible = ref(false)
  const detailShipment = shallowRef<Shipment | null>(null)
  const openDetail = (row: Shipment) => {
    detailShipment.value = {
      ...row,
      vehicle: row.vehicle && { ...row.vehicle },
    }
    detailVisible.value = true
  }
  let sequence = rows.value.length
  const { editor, open: openEditor } = useFormModalEditor<Shipment>(
    (row, mode) => {
      if (
        mode === 'edit' &&
        rows.value.find(item => item.id === row.id)?.status !== 'waiting'
      )
        throw new Error('任务已开始装车，不能变更计划')
      if (!parseShippingWindow(row.window))
        throw new Error(SHIPPING_WINDOW_ERROR)

      rows.value =
        mode === 'create'
          ? [...rows.value, { ...row, status: 'waiting', plate: '' }]
          : rows.value.map(item =>
              item.id === row.id ? { ...row, status: 'waiting' } : item
            )
      activate(row.id)
      notice.value =
        mode === 'create'
          ? `${row.no} 已建立，接下来核对库存与车辆。`
          : `${row.no} 已更新，库存勾选已清空，请重新核对配载。`
      message.success(mode === 'create' ? '新增成功' : '更新成功')
    }
  )
  const open = (row?: Shipment) => {
    if (vehicleDirty()) {
      notice.value = '当前车辆安排有未保存修改，请先生成装车单或恢复车辆安排。'
      return
    }
    if (row) {
      const target = rows.value.find(item => item.id === row.id)
      if (target?.status === 'waiting')
        openEditor(target, `编辑发运任务 · ${target.no}`)
      return
    }
    const number = ++sequence
    openEditor(
      {
        id: `SHIP-${number}`,
        no: `DN-261029-${String(number).padStart(3, '0')}`,
        customer: '',
        grade: 'Q355B',
        destination: '南京港',
        weightKg: 22800,
        window: '15:00 — 16:00',
        plate: '',
        status: 'waiting',
      },
      '新增发运任务',
      'create'
    )
  }
  const remove = (target: Shipment) => {
    if (target.status !== 'waiting' || vehicleDirty()) return
    void message.confirm({
      type: 'error',
      title: '删除待配载任务',
      content: `确认删除 ${target.no}？已开始装车和已出厂任务保留追溯记录。`,
      positiveText: '确认删除',
      action: () => {
        if (
          vehicleDirty() ||
          rows.value.find(row => row.id === target.id)?.status !== 'waiting'
        )
          return
        rows.value = rows.value.filter(row => row.id !== target.id)
        if (currentId.value === target.id) activate(rows.value[0]?.id ?? '')
        notice.value = `${target.no} 已删除（本地演示）。`
      },
    })
  }
  const actions = computed<ActionItem[]>(() => [
    {
      key: 'create',
      label: '新增发运任务',
      icon: 'mdi:plus',
      onClick: () => open(),
    },
  ])
  return {
    taskEditor: editor,
    taskActions: actions,
    detailVisible,
    detailShipment,
    openDetail,
    editShipment: open,
    removeShipment: remove,
  }
}
