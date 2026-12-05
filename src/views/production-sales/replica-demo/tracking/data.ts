/**
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-02 16:02:24
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2026-12-03 18:58:22
 * @FilePath: \Robot_Admin\src\views\production-sales\replica-demo\tracking\data.ts
 * @Description: 生产进程、炉次成分、异常和时间维护
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import type {
  ActionItem,
  FormOption,
  ResourceScheduleBookingTone,
  ResourceScheduleRange,
  SearchFormItem,
} from '@robot-admin/naive-ui-components'
import { defineVueColumns } from '@agile-team/mach-table-vue'
import { STEEL_DEMO_FACTORY_OPTIONS } from '@/config/enums'
import { useDetailRecord } from '../useDetailRecord'
import { useFormModalEditor } from '@robot-admin/naive-ui-components/workflows'

const PROCESSES = [
  '电炉',
  'LC',
  'LF1',
  'LF2',
  'LF3',
  'VOD1',
  'VOD2',
  '搅拌站',
  '连铸',
  '模铸',
] as const
type Process = (typeof PROCESSES)[number]
const PROCESS_OPTIONS = PROCESSES.map(value => ({ label: value, value }))
const RESOURCES = PROCESSES.map(process => ({ key: process, label: process }))

export const TRACK_STATUS = {
  normal: '整备',
  planned: '计划性停机',
  waiting: '制程等待',
  accident: '制程事故',
  device: '设备故障',
} as const
type TrackStatus = keyof typeof TRACK_STATUS

const BOOKING_TONES = {
  normal: 'success',
  planned: 'neutral',
  waiting: 'warning',
  accident: 'error',
  device: 'info',
} satisfies Record<TrackStatus, ResourceScheduleBookingTone>

const TRACK_REASON = {
  normal: '',
  planned: '计划内设备点检',
  waiting: '等待钢包到位',
  accident: '测温未达工艺要求',
  device: '液压设备报警',
} satisfies Record<TrackStatus, string>

interface ProgressRecord {
  id: string
  factory: string
  date: string
  heat: string
  workOrder: string
  order: string
  grade: string
  process: Process
  start: string
  end: string
  status: TrackStatus
}

export const TRACK_DATE = '2026-12-02'
export const TRACK_TIME_ZONE = 'Asia/Shanghai'
const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
const dayFormatter = new Intl.DateTimeFormat('sv-SE', {
  dateStyle: 'short',
  timeZone: TRACK_TIME_ZONE,
})
const timeFormatter = new Intl.DateTimeFormat('zh-CN', {
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: TRACK_TIME_ZONE,
})

const asTime = (minutes: number) =>
  [Math.floor(minutes / 60), minutes % 60]
    .map(value => value.toString().padStart(2, '0'))
    .join(':')

/** 将作业时刻换算成日内分钟，不受浏览器所在时区影响。 */
function asMinutes(time: string) {
  const [hour, minute] = time.split(':').map(Number)
  return hour * 60 + minute
}

/** 结束时刻早于开始时刻时，工序在次日结束。 */
function elapsed(record: ProgressRecord) {
  const minutes = asMinutes(record.end) - asMinutes(record.start)
  return minutes < 0 ? minutes + DAY / MINUTE : minutes
}

/** 生产日期使用工厂日界，结束边界为次日零点。 */
function dayRange(date: string): ResourceScheduleRange {
  const midnight = Date.parse(`${date}T00:00:00+08:00`)
  return [midnight, midnight + DAY]
}

/** 显示结束日期，避免跨午夜记录被显示为同日倒序。 */
function endStamp(row: ProgressRecord) {
  const end =
    dayRange(row.date)[0] + (asMinutes(row.start) + elapsed(row)) * MINUTE
  return `${dayFormatter.format(end)} ${row.end}`
}

/** 构造可联动的炉次工序，时间全部在同一演示日。 */
function createProgress(): ProgressRecord[] {
  const shifts = [150, 265, 365, 470, 610, 720, 840, 950, 1060, 1160]
  const durations = [66, 60, 52, 62, 107, 72, 56, 64, 86, 61]
  const statuses: TrackStatus[] = [
    'normal',
    'normal',
    'waiting',
    'normal',
    'device',
    'normal',
    'planned',
    'normal',
    'accident',
    'normal',
  ]
  return shifts.flatMap((start, index) => {
    const heat = `L261202-${(41 + index).toString()}`
    const route: readonly Process[] =
      index % 3 === 0
        ? ['电炉', 'LF1', 'VOD1', '连铸']
        : index % 3 === 1
          ? ['电炉', 'LC', 'LF2', '搅拌站', '连铸']
          : ['电炉', 'LF3', 'VOD2', '模铸']

    return route.map((process, step) => {
      const processStart = start + step * 62
      return {
        id: `${heat}-${process}`,
        factory: index < 8 ? 'YTS0' : 'DEMO2',
        date: TRACK_DATE,
        heat,
        workOrder: `WO261202-0${Math.floor(index / 3) + 1}`,
        order: `SO261127-${200 + index}`,
        grade: index % 3 === 0 ? 'Q355B' : '42CrMo',
        process,
        start: asTime(processStart),
        end: asTime(processStart + (step ? 50 : durations[index])),
        status: step === 0 ? statuses[index] : 'normal',
      }
    })
  })
}

const ELEMENTS = {
  C: '碳',
  Si: '硅',
  Mn: '锰',
  P: '磷',
  S: '硫',
  Cr: '铬',
  Ni: '镍',
  Mo: '钼',
  Cu: '铜',
  Al: '铝',
  V: '钒',
  Nb: '铌',
  Ti: '钛',
  B: '硼',
  N: '氮',
  O: '氧',
} as const
type Element = keyof typeof ELEMENTS
type Chemistry = { id: string; label: string; sample?: string } & Record<
  Element,
  string
>

const chemistryFields = Object.entries(ELEMENTS).map(([element, label]) => ({
  field: element as Element,
  headerName: `${element}（${label}）`,
  width: 88,
}))

export const LIMIT_COLUMNS = defineVueColumns<Chemistry>([
  { field: 'label', headerName: '限值类型', pinned: 'left', width: 106 },
  ...chemistryFields,
])

export const SAMPLE_COLUMNS = defineVueColumns<Chemistry>([
  { field: 'label', headerName: '试样类型', pinned: 'left', width: 106 },
  { field: 'sample', headerName: '样号', pinned: 'left', width: 155 },
  ...chemistryFields,
])

/** 生成对应钢种的成分限值或炉次试样。 */
function chemistryValues(
  grade: string,
  ratio: number
): Record<Element, string> {
  const low = [
    0.12, 0.2, 1.2, 0.014, 0.006, 0.18, 0.045, 0.008, 0.045, 0.018, 0.01, 0.025,
    0.012, 0.001, 0.006, 0.003,
  ]
  const high = [
    0.2, 0.5, 1.65, 0.031, 0.018, 0.3, 0.2, 0.03, 0.17, 0.04, 0.07, 0.06, 0.04,
    0.005, 0.01, 0.008,
  ]
  if (grade === '42CrMo') {
    Object.assign(low, { 0: 0.38, 2: 0.5, 5: 0.9, 7: 0.15 })
    Object.assign(high, { 0: 0.45, 2: 0.8, 5: 1.2, 7: 0.25 })
  }
  // 含量统一以质量分数百分比显示，微量元素保留四位小数。
  return Object.fromEntries(
    Object.keys(ELEMENTS).map((element, index) => [
      element,
      (low[index] + (high[index] - low[index]) * ratio).toFixed(
        index > 12 ? 4 : 3
      ),
    ])
  ) as Record<Element, string>
}

const emptyQuery = () => ({
  factory: 'YTS0',
  date: TRACK_DATE as string | null,
  heat: '',
  process: null as Process | null,
})

/** 摘要无记录时仍保留原字段顺序，由描述组件渲染空值。 */
function summarize(
  row?: ProgressRecord
): Record<string, string | number | undefined> {
  const { heat, workOrder, order, grade, process } = row ?? {}
  const minutes = row && elapsed(row)
  return {
    炉次号: heat,
    工单号: workOrder,
    订单号: order,
    钢种: grade,
    当前工序: process,
    工序次数: row && 1,
    实际开始: row && `${row.date} ${row.start}`,
    实际结束: row && endStamp(row),
    '花费时间(min)': minutes,
    '标准时长(min)': row && 60,
    '超时时长(min)':
      minutes === undefined ? undefined : Math.max(0, minutes - 60),
    最近异常原因: row && TRACK_REASON[row.status],
  }
}

export const SUMMARY_FIELDS = Object.keys(summarize()).map(label => ({
  key: label,
  label,
}))

export const TRACKING_SEARCH: SearchFormItem<ReturnType<typeof emptyQuery>>[] =
  [
    {
      prop: 'factory',
      type: 'select',
      label: '工厂',
      defaultValue: 'YTS0',
      list: STEEL_DEMO_FACTORY_OPTIONS,
      attrs: { clearable: false },
    },
    {
      prop: 'date',
      type: 'date',
      label: '日期',
      defaultValue: TRACK_DATE,
      valueMode: 'formatted',
      attrs: { valueFormat: 'yyyy-MM-dd' },
    },
    { prop: 'heat', type: 'input', label: '炉次号' },
    { prop: 'process', type: 'select', label: '工序', list: PROCESS_OPTIONS },
  ]

/** 将标记为异常的工序整理为明细表行。 */
function toException(row: ProgressRecord) {
  const minutes = elapsed(row)
  return {
    id: row.id,
    date: row.date,
    heat: row.heat,
    process: row.process,
    type: TRACK_STATUS[row.status],
    reason: TRACK_REASON[row.status],
    start: `${row.date} ${row.start}`,
    end: endStamp(row),
    minutes,
    delay: Math.max(0, minutes - 60),
    handled: row.status === 'waiting' ? '待处理' : '已记录',
  }
}

export const EXCEPTION_COLUMNS = defineVueColumns<
  ReturnType<typeof toException>
>([
  { field: 'heat', headerName: '炉次号', width: 140 },
  { field: 'process', headerName: '工序', width: 92 },
  { field: 'type', headerName: '异常类型', width: 128 },
  { field: 'reason', headerName: '异常原因', width: 175 },
  { field: 'start', headerName: '实际开始时间', width: 150 },
  { field: 'end', headerName: '实际结束时间', width: 150 },
  { field: 'minutes', headerName: '实际作业时间', width: 116 },
  { field: 'delay', headerName: '延误时间', width: 96 },
  { field: 'handled', headerName: '处理状态', width: 94 },
])

const hasException = (row: ProgressRecord) =>
  row.status === 'waiting' ||
  row.status === 'device' ||
  row.status === 'accident'

/** 保留原始记录供时间轴事件联动，不再由页面计算像素或百分比。 */
function toBooking(row: ProgressRecord) {
  const start = dayRange(row.date)[0] + asMinutes(row.start) * MINUTE
  return {
    key: row.id,
    resourceKey: row.process,
    label: row.heat,
    start,
    end: start + elapsed(row) * MINUTE,
    tone: BOOKING_TONES[row.status],
    exception: hasException(row),
    row,
  }
}

type TrackingBooking = ReturnType<typeof toBooking>

/** 工厂当天末端仍标为 24:00，避免与起点 00:00 混淆。 */
function formatTick(time: number, end: number) {
  return time === end ? '24:00' : timeFormatter.format(time)
}

/** 鼠标提示与读屏均包含业务状态及异常详情入口。 */
function bookingLabel({ row, exception }: TrackingBooking) {
  const label = `${row.heat} · ${row.process} · ${row.start}–${row.end} · ${TRACK_STATUS[row.status]}`
  return exception ? `${label} · 双击或按 Enter 查看异常明细` : label
}

/** 同一炉次在时间轴、摘要和成分表中共享选择，维护弹窗保留独立草稿。 */
export function useTrackingDemo() {
  const message = useMessage()
  const records = ref(createProgress())
  const initialQuery = emptyQuery()
  const applied = ref(initialQuery)
  const range = ref(dayRange(TRACK_DATE))
  const matches = computed(() =>
    records.value.filter(
      row =>
        row.factory === applied.value.factory &&
        (!applied.value.date || row.date === applied.value.date) &&
        row.heat.includes(applied.value.heat.trim()) &&
        (!applied.value.process || row.process === applied.value.process)
    )
  )
  const { active, showDetail } = useDetailRecord(matches)

  const bookings = computed(() => matches.value.map(toBooking))
  const axisTicks = computed(() =>
    Array.from({ length: 25 }, (_, hour) => range.value[0] + hour * HOUR)
  )

  const summary = computed(() => summarize(active.value))
  const limits = computed((): Chemistry[] => {
    if (!active.value) return []
    const { grade } = active.value
    return [
      { id: 'low', label: '下限', ...chemistryValues(grade, 0) },
      { id: 'high', label: '上限', ...chemistryValues(grade, 1) },
    ]
  })

  const samples = computed((): Chemistry[] => {
    if (!active.value) return []
    const { heat, grade } = active.value
    const sameHeat = records.value.filter(row => row.heat === heat)
    return sameHeat.map((row, index) => ({
      id: row.id,
      label: row.process,
      sample: `${heat}-${index + 1}`,
      ...chemistryValues(
        grade,
        0.35 + 0.08 * ((Number(heat.slice(-2)) + index) % 6)
      ),
    }))
  })

  /** 应用当前查询，并以首条匹配工序作为起点。 */
  function search(params: typeof initialQuery) {
    applied.value = params
    range.value = dayRange(params.date ?? matches.value[0]?.date ?? TRACK_DATE)
    showDetail()
  }

  const workFields = computed<FormOption<ProgressRecord>[]>(() => [
    {
      prop: 'id',
      label: '炉次 / 工序',
      type: 'select',
      required: true,
      children: matches.value.map(row => ({
        label: `${row.heat} / ${row.process}`,
        value: row.id,
      })),
      attrs: { filterable: true, 'aria-label': '炉次 / 工序' },
    },
    ...(['start', 'end'] as const).map<FormOption<ProgressRecord>>(prop => {
      const label = prop === 'start' ? '实际开始时间' : '实际结束时间'
      return {
        prop,
        label,
        type: 'timePicker',
        valueMode: 'formatted',
        required: true,
        placeholder: label,
        attrs: { format: 'HH:mm', inputProps: { 'aria-label': label } },
      }
    }),
  ])
  const { editor: workEditor, open: openWorkEditor } = useFormModalEditor(
    ({ id, start, end }: ProgressRecord) => {
      if (!start || !end || start === end)
        throw new Error('实际开始和结束时间必须填写，且不能相同')
      records.value = records.value.map(row =>
        row.id === id ? { ...row, start, end } : row
      )
      showDetail(id)
      message.success('作业时间已保存')
    }
  )
  watch(
    () => workEditor.model.value?.id,
    id => {
      const row = records.value.find(record => record.id === id)
      if (row) workEditor.setModel(row)
    }
  )

  const exception = reactive({ open: false, recordId: '', title: '', heat: '' })
  const exceptionRows = computed(() =>
    records.value
      .filter(
        row =>
          row.factory === applied.value.factory &&
          hasException(row) &&
          (!applied.value.date || row.date === applied.value.date) &&
          (!exception.recordId || row.id === exception.recordId) &&
          row.heat.includes(exception.heat.trim())
      )
      .map(toException)
  )

  /** 打开查询日期的异常列表，或定位到单个异常工序。 */
  function openExceptions(row?: ProgressRecord) {
    if (row && !hasException(row)) return
    Object.assign(exception, {
      open: true,
      recordId: row?.id ?? '',
      title: row ? `工序异常明细（${row.heat} / ${row.process}）` : '生产异常',
      heat: row ? '' : applied.value.heat,
    })
  }

  const toolbar: ActionItem[] = [
    {
      key: 'edit-time',
      label: '作业时间维护',
      type: 'warning',
      disabled: () => !active.value,
      icon: 'mdi:pencil-outline',
      buttonProps: { secondary: true },
      onClick: () => {
        if (active.value) openWorkEditor(active.value, '作业时间维护')
      },
    },
    {
      key: 'exceptions',
      label: '生产异常',
      type: 'error',
      icon: 'mdi:alert-circle-outline',
      onClick: () => openExceptions(),
    },
  ]

  const view = reactive({
    initialQuery,
    search,
    timeline: {
      resources: RESOURCES,
      bookings,
      range,
      axisTicks,
      dateLabel: computed(() => dayFormatter.format(range.value[0])),
      formatTick: (time: number) => formatTick(time, range.value[1]),
      bookingLabel,
      tone: (booking: TrackingBooking) => booking.tone,
      activatable: (booking: TrackingBooking) => booking.exception,
      active,
      statusLabel: computed(() =>
        active.value
          ? `${TRACK_STATUS[active.value.status]} / ${elapsed(active.value)} min`
          : '—'
      ),
      activate: (booking: TrackingBooking) => openExceptions(booking.row),
      select: showDetail,
    },
    chemistry: { limits, samples },
    summary,
    toolbar,
    exception: {
      panel: exception,
      rows: exceptionRows,
    },
  })
  return { view, workEditor, workFields }
}
