/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-11-12
 * @FilePath: \Robot_Admin\src\views\production-sales\production-matrix\data.ts
 * @Description: 酸洗检测矩阵的本地工作区控制器
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import { useComponentFeedback } from '@robot-admin/naive-ui-components/config'
import {
  defineVueTableConfig,
  type GridApi,
  type GridReadyEvent,
  type GridErrorEvent,
} from '@agile-team/mach-table-vue'
import { useDictionary } from '@robot-admin/dictionary/vue'
import '@/assets/data/production-sales-icons'
import { createMatrixColumns, setMatrixRange } from './cell'
import {
  createSlots,
  createMatrixRows,
  createReport,
  MATRIX_REPORT_FIELDS,
  type MatrixRow,
  type MatrixReport,
  summarizeReadings,
} from './model'
import { downloadReportCsv, downloadReportXlsx, printReport } from './report'

export const RANGE_OPTIONS = [
  { label: '近 7 天', value: 7 },
  { label: '完整 28 天', value: 28 },
]
export const REPORT_COLUMNS = MATRIX_REPORT_FIELDS.map(field => ({
  field,
  headerName: field,
  minWidth: field === '检测项目' ? 110 : 90,
}))

/** 仅在本页维护本地记录；复合值编辑与撤销历史由 MachTable 负责。 */
export function useProductionMatrix() {
  const message = useComponentFeedback()
  const tips = useDictionary('demo-acid-pickling-header-help')
  const headerTooltips = computed(() =>
    Object.fromEntries(
      tips.options.value
        .filter(option => !option.disabled)
        .map(({ value, label }) => [String(value), label])
    )
  )
  let restoring: AbortController | undefined
  const api = shallowRef<GridApi<MatrixRow> | null>(null)
  const allSlots = createSlots(28)
  const slotIds = new Set(allSlots.map(slot => slot.id))
  const rows = createMatrixRows(allSlots)
  const days = ref(7)
  const revision = ref(0)
  const dirty = ref(false)
  const canUndo = ref(false)
  const canRedo = ref(false)
  const report = shallowRef<MatrixReport>([])
  const reportVisible = ref(false)
  const exporting = ref(false)
  const slots = computed(() => allSlots.slice(0, days.value * 3))
  const columns = createMatrixColumns(allSlots, 7)
  const statistics = computed(() => {
    void revision.value
    return summarizeReadings(rows, slots.value)
  })
  let syncQueued = false
  /** 合并同一粘贴批次的事件，并在 Core 完成历史入栈后读取撤销状态。 */
  const sync = () => {
    if (syncQueued) return
    syncQueued = true
    queueMicrotask(() => {
      syncQueued = false
      if (!api.value || api.value.isDestroyed()) return
      revision.value++
      dirty.value = api.value.editing.getDirtyRowIds().length > 0
      canUndo.value = api.value.editing.canUndo()
      canRedo.value = api.value.editing.canRedo()
    })
  }
  const grid = defineVueTableConfig<MatrixRow>({
    rowKey: 'id',
    pagination: false,
    rowNumber: true,
    domLayout: 'normal',
    rowHeight: 52,
    headerHeight: 32,
    showSummary: true,
    summaryMethod: ({ colId, values }) => {
      if (colId === 'indicator') return '已取样/总项'
      if (!slotIds.has(colId)) return ''
      // 零是有效结果；已取样口径与矩阵、报表一致。
      const sampled = values.reduce<number>(
        (count, reading) =>
          reading &&
          typeof reading === 'object' &&
          'value' in reading &&
          typeof reading.value === 'number'
            ? count + 1
            : count,
        0
      )
      return `${sampled} / ${values.length}`
    },
    defaultColDef: {
      align: 'center',
      headerAlign: 'center',
      resizable: true,
      sortable: false,
      filter: false,
    },
    enableRangeSelection: true,
    editableIndicator: 'hover',
    onGridReady: (event: GridReadyEvent<MatrixRow>) => {
      api.value = event.api
      sync()
    },
    onCellValueChanged: sync,
    onDirtyStateChanged: sync,
    onGridError: (event: GridErrorEvent) => {
      const error =
        event.error instanceof Error
          ? event.error.message
          : '请检查检测值与取样时间'
      message.warning(error)
    },
  })
  /** 编辑校验结束后，后续操作仍属于原表格实例。 */
  const commitActiveEdit = async (): Promise<boolean> => {
    const current = api.value
    if (!current) return true
    return (
      (await current.editing.commit()) &&
      api.value === current &&
      !current.isDestroyed()
    )
  }
  /** 日期范围切换先提交在编格；校验不通过时保持当前范围。 */
  const changeDays = async (value: number) => {
    if (!(await commitActiveEdit())) return
    if (api.value) setMatrixRange(api.value, allSlots, value)
    days.value = value
  }
  /** 同一表格实例负责结束编辑与修改历史。 */
  const changeHistory = async (
    operation: 'undo' | 'redo' | 'rollback',
    grid = api.value,
    signal?: AbortSignal
  ) => {
    if (!grid) return
    const isCurrent = () =>
      grid === api.value && !grid.isDestroyed() && !signal?.aborted
    if (!isCurrent()) return
    await grid.editing.stop({ cancel: true })
    if (!isCurrent()) return
    grid.editing[operation]()
    sync()
  }
  /** 保存所有已编辑日期，当前选定范围只影响查看与报表，不丢弃隐藏日期的修改。 */
  const save = async () => {
    if (!(await commitActiveEdit())) return
    api.value?.editing.markSaved()
    sync()
    message.success('检测记录已保存到当前本地工作区')
  }
  const restore = () => {
    if (restoring) return
    const grid = api.value
    restoring = new AbortController()
    const confirmed = message.confirm({
      title: '恢复检测记录',
      content: '放弃本次未保存的修改，恢复至最近一次保存的记录？',
      positiveText: '恢复记录',
      signal: restoring.signal,
      action: signal => changeHistory('rollback', grid, signal),
    })
    void Promise.resolve(confirmed).finally(() => {
      restoring = undefined
    })
  }
  /** 报表弹窗持有独立快照，导出与打印均使用这份记录，包含未取样的空记录。 */
  const openReport = async () => {
    if (!(await commitActiveEdit())) return
    report.value = createReport(rows, slots.value)
    reportVisible.value = true
  }
  const exportCsv = () => downloadReportCsv(report.value)
  const exportXlsx = async () => {
    exporting.value = true
    try {
      await downloadReportXlsx(report.value)
    } catch (error) {
      message.error(error instanceof Error ? error.message : '导出失败，请重试')
    } finally {
      exporting.value = false
    }
  }
  const print = () => {
    if (!printReport(report.value))
      message.warning('请允许本页打开打印窗口后重试')
  }
  const copy = async () => {
    if (!api.value?.selection.getRange()) {
      message.info('请先在表格中拖选需要复制的检测格')
      return
    }
    if (await api.value.io.copyRange()) message.success('已复制选中的检测记录')
  }
  const cancelRestore = () => restoring?.abort()
  onDeactivated(cancelRestore)
  onScopeDispose(() => {
    cancelRestore()
    api.value = null
  })
  return {
    rows,
    days,
    slots,
    columns,
    headerTooltips,
    grid,
    dirty,
    canUndo,
    canRedo,
    statistics,
    changeDays,
    undo: () => changeHistory('undo'),
    redo: () => changeHistory('redo'),
    save,
    restore,
    report: proxyRefs({
      rows: report,
      visible: reportVisible,
      exporting,
      open: openReport,
      exportCsv,
      exportXlsx,
      print,
    }),
    copy,
  }
}
