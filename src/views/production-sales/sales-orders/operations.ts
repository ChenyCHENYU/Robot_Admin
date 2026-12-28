/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-10-29
 * @FilePath: \Robot_Admin\src\views\production-sales\sales-orders\operations.ts
 * @Description: 销售订单编制与明细弹窗，沿用现有整单草稿和提交边界
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import { createSpec, SPEC_RULES } from '@robot-admin/form-validate'
import type { Ref } from 'vue'
import type { ActionItem, FormOption } from '@robot-admin/naive-ui-components'
import { useFormModalEditor } from '@robot-admin/naive-ui-components/C_FormModal'
import { useComponentFeedback } from '@robot-admin/naive-ui-components/config'

import { useAbortableConfirmation } from '../useAbortableConfirmation'
import type { BusinessOrder, OrderHeader, OrderLine } from './data'

/** 明细保持最多三位的精确十进制字符串；零值有效，不经 Number 转换。 */
export const isLineDecimal = (value: unknown): boolean =>
  typeof value === 'string' && /^(?:0|[1-9]\d*)(?:\.\d{1,3})?$/.test(value)
export const ORDER_CREATE_FIELDS: FormOption<OrderHeader>[] = [
  { prop: 'orderNo', label: '订单编号', type: 'input', readonly: true },
  {
    prop: 'customer',
    label: '订货客户',
    type: 'customer',
    attrs: { presentation: 'inline' },
    layout: { span: 2 },
    focusTarget: ({ element }) => element?.querySelector('button') ?? null,
    rules: [SPEC_RULES.requiredText('请选择客户')],
  },
  {
    prop: 'contractNo',
    label: '合同编号',
    type: 'input',
    rules: [SPEC_RULES.requiredText('请填写合同编号')],
  },
  {
    prop: 'owner',
    label: '业务人员',
    type: 'input',
    rules: [SPEC_RULES.requiredText('请填写业务人员')],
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
    prop: 'section',
    label: '规格 (mm)',
    type: 'input',
    rules: [SPEC_RULES.requiredText('请填写规格')],
  },
  {
    prop: 'region',
    label: '区域',
    type: 'select',
    children: ['华东', '华南', '华北'].map(value => ({ value, label: value })),
    rules: [SPEC_RULES.requiredText('请选择区域')],
  },
  {
    prop: 'targetWeight',
    label: '合同量 (t)',
    type: 'inputNumber',
    attrs: { min: 0.001, precision: 3, showButton: false },
    rules: [SPEC_RULES.requiredNumber({ min: 0.001 }, '合同量必须大于零')],
  },
  {
    prop: 'delivery',
    label: '交货日期',
    type: 'datePicker',
    valueMode: 'formatted',
    attrs: { format: 'yyyy-MM-dd' },
    required: true,
  },
  { prop: 'note', label: '订单备注', type: 'input' },
]
export const ORDER_LINE_FIELDS: FormOption<OrderLine>[] = [
  {
    prop: 'product',
    label: '商品名称',
    type: 'input',
    rules: [SPEC_RULES.requiredText('请填写商品名称')],
  },
  {
    prop: 'quantity',
    label: '数量',
    type: 'input',
    placeholder: '非负数，最多三位小数',
    rules: [
      createSpec([], isLineDecimal, '请填写非负数量，最多三位小数（零有效）'),
    ],
  },
  {
    prop: 'amount',
    label: '金额',
    type: 'input',
    placeholder: '原始金额，最多三位小数',
    rules: [createSpec([], isLineDecimal, '请填写非负金额，最多三位小数')],
  },
  { prop: 'unit', label: '单位', type: 'input', readonly: true },
  { prop: 'currency', label: '币种', type: 'input', readonly: true },
  { prop: 'note', label: '备注', type: 'input' },
]

/** 弹窗仅写本页草稿；已有订单明细仍由原整单校验和保存入口提交。 */
export function useSalesOperations(context: {
  orders: Ref<BusinessOrder[]>
  header: Ref<OrderHeader>
  lines: Ref<OrderLine[]>
  activeId: Ref<string>
  notice: Ref<string>
  dirty: Readonly<Ref<boolean>>
  blocked: () => boolean
  activate: (id: string) => void
  requestOrder: (id: string, after?: () => void) => Promise<void>
  commitCell: () => Promise<boolean>
  selectedKeys: () => string[]
  resetLineState: () => void
}) {
  const {
    orders,
    header,
    lines,
    activeId,
    notice,
    dirty,
    blocked,
    activate,
    requestOrder,
    commitCell,
    selectedKeys,
    resetLineState,
  } = context
  const { success } = useComponentFeedback()
  const confirm = useAbortableConfirmation()
  let confirmationScope = new AbortController()
  let copying = false
  onActivated(() => {
    if (confirmationScope.signal.aborted)
      confirmationScope = new AbortController()
  })
  const cancelConfirmations = () => confirmationScope.abort()
  onDeactivated(cancelConfirmations)
  onScopeDispose(cancelConfirmations)

  const detailVisible = ref(false)
  const detailOrder = shallowRef<BusinessOrder | null>(null)
  const lineDetail = shallowRef<OrderLine | null>(null)
  const openDetail = async (row: OrderHeader) => {
    if (row.id === activeId.value && !(await commitCell())) return
    const source = orders.value.find(order => order.header.id === row.id)
    if (!source) return
    detailOrder.value = {
      header: { ...(row.id === activeId.value ? header.value : source.header) },
      lines: (row.id === activeId.value ? lines.value : source.lines).map(
        line => ({ ...line })
      ),
    }
    detailVisible.value = true
  }
  const openLineDetail = async (row: OrderLine) => {
    if (!(await commitCell())) return
    const target = lines.value.find(line => line.id === row.id)
    if (target) lineDetail.value = { ...target }
  }
  const persistedStatus = computed(
    () =>
      orders.value.find(row => row.header.id === activeId.value)?.header.status
  )
  let sequence = orders.value.length
  let lineSequence = 0
  let lineOwner = ''
  /** 新增与复制共用持久化边界，明细仅作为当前命令参数，不存跨弹窗共享草稿。 */
  const appendNewOrder = (
    row: OrderHeader,
    sourceLines: readonly OrderLine[] = []
  ) => {
    orders.value = [
      ...orders.value,
      {
        header: { ...row, status: 0, progress: 0 },
        lines: sourceLines.map((line, index) => ({
          ...line,
          id: `${row.id}-L${String(index + 1).padStart(2, '0')}`,
        })),
      },
    ]
    activate(row.id)
    notice.value = `${row.orderNo} 已建立，请完善商品明细后保存整单。`
  }
  const createDraft = (): OrderHeader => {
    let number: number
    let orderNo: string
    do {
      number = ++sequence
      orderNo = `SO-2026-${String(number).padStart(3, '0')}`
    } while (
      orders.value.some(
        order =>
          order.header.id === `ORDER-${number}` ||
          order.header.orderNo === orderNo
      )
    )
    return {
      id: `ORDER-${number}`,
      orderNo,
      customer: null,
      status: 0,
      owner: '业务员01',
      note: null,
      contractNo: '',
      grade: 'Q355B',
      section: '',
      region: '华东',
      delivery: '2026-11-01',
      targetWeight: 1,
      progress: 0,
    }
  }
  const { editor: orderEditor, open: openOrderEditor } =
    useFormModalEditor<OrderHeader>((row, mode) => {
      if (mode === 'create') {
        appendNewOrder(row)
        success('新增成功')
        return
      }
      if (persistedStatus.value !== 0 || row.id !== activeId.value || blocked())
        throw new Error('当前订单不允许变更主档')
      header.value = { ...row }
      notice.value = '订单主档已更新到草稿，请保存整单。'
      success('更新成功')
    })
  const openOrder = async () => {
    if (blocked() || !(await commitCell())) return
    if (dirty.value) {
      notice.value = '请先保存或恢复当前订单，再新增或复制订单。'
      return
    }
    openOrderEditor(createDraft(), '新增销售订单', 'create')
  }
  const canStartCopy = () =>
    !confirmationScope.signal.aborted &&
    !copying &&
    !blocked() &&
    !orderEditor.visible.value
  /** 确认后直接新增整单副本，明细重建身份，状态与履约进度重新开始。 */
  const copyOrder = async (row: OrderHeader) => {
    if (!canStartCopy() || !(await commitCell())) return
    // 单元格提交期间可能切换上下文或收到第二次点击，入口条件必须重新确认。
    if (!canStartCopy()) return
    if (dirty.value) {
      notice.value = '请先保存或恢复当前订单，再新增或复制订单。'
      return
    }
    const source = orders.value.find(order => order.header.id === row.id)
    if (!source) return
    copying = true
    void confirm(
      {
        type: 'info',
        title: '复制销售订单',
        content: `将 ${source.header.orderNo} 及商品明细复制为一份新的草稿订单，自动生成新订单号。原订单保持不变，履约进度归零，需要调整时可编辑新订单。`,
        positiveText: '确认复制',
      },
      confirmationScope.signal,
      () => {
        if (blocked() || dirty.value || orderEditor.visible.value) {
          notice.value = '请先保存或恢复当前订单，再新增或复制订单。'
          return
        }
        const latest = orders.value.find(
          order => order.header.id === source.header.id
        )
        if (!latest) {
          notice.value = '原订单已不存在，无法复制。'
          return
        }
        const identity = createDraft()
        appendNewOrder(
          { ...latest.header, id: identity.id, orderNo: identity.orderNo },
          latest.lines
        )
        notice.value = `已将 ${latest.header.orderNo} 复制为 ${identity.orderNo}，新订单为草稿状态，履约进度归零（本地演示）。`
      }
    ).finally(() => {
      copying = false
    })
  }
  const editOrder = async (row: OrderHeader) => {
    if (row.status !== 0 || blocked()) return
    await requestOrder(row.id, () =>
      openOrderEditor(header.value, `编辑订单 · ${header.value.orderNo}`)
    )
  }
  const removeOrder = (row: OrderHeader) => {
    const target = orders.value.find(item => item.header.id === row.id)
    if (!target || target.header.status !== 0 || blocked()) return
    void confirm(
      {
        title: '删除草稿订单',
        content: `确认删除 ${target.header.orderNo} 及其商品明细？未保存修改会一起放弃。执行中和已完成的订单不能删除。`,
        positiveText: '确认删除',
      },
      confirmationScope.signal,
      () => {
        if (
          orders.value.find(item => item.header.id === target.header.id)?.header
            .status !== 0 ||
          blocked()
        )
          return
        orders.value = orders.value.filter(
          row => row.header.id !== target.header.id
        )
        if (activeId.value === target.header.id)
          activate(orders.value[0].header.id)
        notice.value = `${target.header.orderNo} 已删除（本地示例）。`
      }
    )
  }
  const persistLine = (row: OrderLine, create: boolean) => {
    if (activeId.value !== lineOwner || blocked())
      throw new Error('订单上下文已变化，请重新打开明细')
    if (!isLineDecimal(row.quantity) || !isLineDecimal(row.amount))
      throw new Error('明细数量或金额不合法')
    lines.value = create
      ? [...lines.value, { ...row }]
      : lines.value.map(item => (item.id === row.id ? { ...row } : item))
    resetLineState()
    notice.value = `${create ? '已新增' : '已更新'}商品明细，请保存整单。`
  }
  const { editor: lineEditor, open: openLineEditor } =
    useFormModalEditor<OrderLine>((row, mode) => {
      persistLine(row, mode === 'create')
      success(mode === 'create' ? '新增成功' : '更新成功')
    })
  const openLine = async (target?: OrderLine) => {
    if (blocked() || !(await commitCell())) return
    lineOwner = activeId.value
    if (target) {
      const row = lines.value.find(item => item.id === target.id)
      if (row) openLineEditor(row, `编辑明细 · ${row.product}`)
      return
    }
    openLineEditor(
      {
        id: `${activeId.value}-LINE-${++lineSequence}`,
        product: '',
        quantity: '0',
        amount: '0',
        currency: 'CNY',
        unit: 't',
        note: null,
      },
      '新增商品明细',
      'create'
    )
  }
  const removeLines = async (targetIds?: string[]) => {
    if (blocked() || !(await commitCell())) return
    const owner = activeId.value
    const ids = targetIds ?? selectedKeys()
    if (!ids.length) return
    void confirm(
      {
        title: targetIds ? '删除商品明细' : '删除选中明细',
        content: targetIds
          ? `确认删除 ${ids[0]} · ${lines.value.find(row => row.id === ids[0])?.product ?? ''}？保存整单后生效。`
          : `将从当前草稿移除 ${ids.length} 条明细，保存整单后生效。`,
        positiveText: '删除明细',
      },
      confirmationScope.signal,
      () => {
        if (activeId.value !== owner || blocked()) return
        lines.value = lines.value.filter(row => !ids.includes(row.id))
        resetLineState()
        notice.value = `已移除 ${ids.length} 条明细，请保存整单。`
      }
    )
  }
  const orderActions = computed<ActionItem[]>(() => [
    {
      key: 'create',
      label: '新增订单',
      icon: 'mdi:plus',
      disabled: blocked(),
      onClick: () => openOrder(),
    },
  ])
  const lineActions = computed<ActionItem[]>(() => [
    {
      key: 'create',
      label: '新增明细',
      icon: 'mdi:plus',
      disabled: blocked(),
      onClick: () => openLine(),
    },
    {
      key: 'delete',
      label: '删除选中明细',
      icon: 'mdi:delete-outline',
      cooldownMs: 0,
      disabled: blocked() || !selectedKeys().length,
      onClick: () => removeLines(),
    },
  ])
  return {
    orderEditor,
    lineEditor,
    orderActions,
    lineActions,
    detailVisible,
    detailOrder,
    lineDetail,
    openDetail,
    openLineDetail,
    editOrder,
    copyOrder,
    removeOrder,
    editLine: openLine,
    removeLine: (row: OrderLine) => removeLines([row.id]),
  }
}
