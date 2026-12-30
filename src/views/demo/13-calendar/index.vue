<!--
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-10-18
 * @Description: 日历工作台，分类筛选、日程侧栏与本地编辑备份
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
-->
<template>
  <div class="calendar-workspace">
    <header class="calendar-heading">
      <div
        ><span class="calendar-kicker">PLAN YOUR NEXT MOVE</span
        ><h1>日程工作台</h1
        ><p>把会议、交付与专注时间，安排在同一张日历里。</p></div
      >
      <div class="calendar-heading__actions">
        <span class="calendar-storage"
          ><i :class="{ 'is-session': !storageAvailable }" />{{
            storageAvailable ? '本机自动保存' : '仅当前会话'
          }}</span
        >
        <NButton
          size="small"
          type="primary"
          :disabled="!editable"
          @click="openEditor()"
          ><template #icon><span class="i-mdi:plus" /></template
          >新建日程</NButton
        >
      </div>
    </header>
    <div class="calendar-summary"
      ><div
        ><strong>{{ stats.today }}</strong
        ><span>今日安排</span></div
      ><div
        ><strong>{{ stats.week }}</strong
        ><span>本周日程</span></div
      ><div
        ><strong>{{ stats.total }}</strong
        ><span>全部日程</span></div
      ><p>点击日期查看安排 · 支持跨日与全天日程 · 框选多天创建全天安排</p></div
    >
    <div class="calendar-layout">
      <aside class="calendar-sidebar">
        <section class="calendar-sidebar__section">
          <h2
            >我的日历
            <small>{{ categories.length }} / {{ CATEGORIES.length }}</small></h2
          >
          <button
            v-for="category in CATEGORIES"
            :key="category.value"
            class="calendar-category"
            type="button"
            :aria-pressed="categories.includes(category.value)"
            @click="toggleCategory(category.value)"
          >
            <span
              class="calendar-category__check"
              aria-hidden="true"
              :style="{ '--category-color': category.color }"
              >{{ categories.includes(category.value) ? '✓' : '' }}</span
            ><span>{{ category.label }}</span
            ><small>{{ categoryCounts.get(category.value) ?? 0 }}</small>
          </button>
        </section>
        <section class="calendar-sidebar__section calendar-agenda">
          <div class="calendar-agenda__heading"
            ><div
              ><span>当日安排</span><h2>{{ selectedDayLabel }}</h2></div
            ><strong>{{ agenda.length }}</strong></div
          >
          <div
            v-if="agenda.length"
            class="calendar-agenda__items"
          >
            <button
              v-for="event in agenda"
              :key="event.id"
              type="button"
              class="calendar-agenda__event"
              :style="{
                '--event-color': categoryMeta(event.category).color,
              }"
              @click="openEditor(event)"
            >
              <small>{{ eventTime(event) }}</small
              ><strong>{{ event.title }}</strong
              ><span>{{
                event.location || categoryMeta(event.category).label
              }}</span>
            </button>
          </div>
          <div
            v-else
            class="calendar-agenda__empty"
            ><span class="i-mdi:calendar-blank-outline" /><strong
              >留一点时间给自己</strong
            ><p>这一天没有符合筛选条件的安排</p></div
          >
        </section>
        <footer class="calendar-sidebar__footer"
          ><span>日程保存在当前浏览器</span
          ><NButton
            text
            size="tiny"
            :disabled="!editable"
            @click="restoreSamples"
            >恢复示例</NButton
          ></footer
        >
      </aside>
      <section
        class="calendar-main"
        aria-label="日历"
      >
        <div class="calendar-toolbar">
          <div class="calendar-navigation"
            ><button
              type="button"
              aria-label="上一时段"
              @click="navigate('prev')"
              >‹</button
            ><h2>{{ calendarTitle }}</h2
            ><button
              type="button"
              aria-label="下一时段"
              @click="navigate('next')"
              >›</button
            ><NButton
              size="tiny"
              @click="navigate('today')"
              >今天</NButton
            ></div
          >
          <div
            class="calendar-views"
            aria-label="日历视图"
            ><button
              v-for="item in VIEW_OPTIONS"
              :key="item.value"
              type="button"
              :aria-pressed="view === item.value"
              @click="view = item.value"
              >{{ item.label }}</button
            ></div
          >
        </div>
        <div class="calendar-filters"
          ><NInput
            v-model:value="search"
            size="small"
            clearable
            placeholder="搜索标题、地点或备注"
            :input-props="{ 'aria-label': '搜索日程' }"
            ><template #prefix><span class="i-mdi:magnify" /></template></NInput
          ><NCheckbox v-model:checked="showWeekends">显示周末</NCheckbox
          ><NCheckbox v-model:checked="editable">允许编辑</NCheckbox></div
        >
        <C_FullCalendar
          ref="calendarRef"
          :events="filteredEvents"
          :initial-view="view"
          :editable="editable"
          :config="calendarConfig"
          :show-add-dialog="false"
          :show-edit-dialog="false"
          @update:events="updateVisibleEvents"
        />
        <footer class="calendar-main__footer"
          ><span
            >{{ filteredEvents.length }} 条可见日程<span v-if="!editable">
              · 只读模式</span
            ></span
          ><div
            ><NButton
              size="tiny"
              :disabled="!editable"
              @click="fileRef?.click()"
              >导入备份</NButton
            ><NButton
              size="tiny"
              @click="exportBackup"
              >导出备份</NButton
            ></div
          ></footer
        >
      </section>
    </div>
    <input
      ref="fileRef"
      type="file"
      accept="application/json,.json"
      class="calendar-file-input"
      aria-label="选择日程备份"
      @change="importBackup"
    />
    <NModal
      v-model:show="showEditor"
      preset="card"
      :title="editable ? (draft.id ? '编辑日程' : '新建日程') : '日程详情'"
      class="calendar-editor"
      :style="{ width: 'min(560px, calc(100vw - 32px))' }"
      :bordered="false"
    >
      <template v-if="editable"
        ><C_Form
          ref="formRef"
          v-model="draft"
          :options="fields"
          :config="formConfig"
        />
        <section
          class="calendar-recurrence"
          aria-label="日程重复规则"
        >
          <C_RecurrenceEditor
            v-model="recurrence"
            density="compact"
          />
          <p>重复规则随日程保存，日历展示起始日程。</p>
          <output
            v-if="recurrenceText"
            data-testid="calendar-recurrence-rule"
            >{{ recurrenceText }}</output
          >
        </section>
        <NAlert
          v-if="conflicts.length"
          type="warning"
          :bordered="false"
          class="calendar-conflict"
          >同一时间还有 {{ conflicts.length }} 条日程：{{
            conflicts.map(event => event.title).join('、')
          }}。请确认时间安排。</NAlert
        ></template
      >
      <NDescriptions
        v-else
        label-placement="left"
        :column="1"
        bordered
        ><NDescriptionsItem label="标题">{{ draft.title }}</NDescriptionsItem
        ><NDescriptionsItem label="分类">{{
          categoryMeta(draft.category).label
        }}</NDescriptionsItem
        ><NDescriptionsItem label="日程类型">{{
          draft.allDay ? '全天日程' : '时间段日程'
        }}</NDescriptionsItem
        ><NDescriptionsItem :label="draft.allDay ? '开始日期' : '开始时间'">{{
          draftDateLabel(draft.start)
        }}</NDescriptionsItem
        ><NDescriptionsItem
          :label="draft.allDay ? '结束日期（含当天）' : '结束时间'"
          >{{ draftDateLabel(draft.end) }}</NDescriptionsItem
        ><NDescriptionsItem label="地点">{{
          draft.location || '—'
        }}</NDescriptionsItem
        ><NDescriptionsItem label="备注">{{
          draft.description || '—'
        }}</NDescriptionsItem>
        <NDescriptionsItem
          v-if="recurrenceText"
          label="重复规则"
          >{{ recurrenceText }}</NDescriptionsItem
        >
      </NDescriptions>
      <template #footer
        ><div class="calendar-editor__footer"
          ><div
            ><NButton
              v-if="draft.id && editable"
              size="small"
              type="error"
              quaternary
              @click="deleteSchedule"
              >删除</NButton
            ><NButton
              v-if="draft.id && editable"
              size="small"
              quaternary
              @click="duplicateSchedule"
              >复制日程</NButton
            ></div
          ><div
            ><NButton
              size="small"
              @click="showEditor = false"
              >{{ editable ? '取消' : '关闭' }}</NButton
            ><NButton
              v-if="editable"
              size="small"
              type="primary"
              @click="formRef?.submit()"
              >保存日程</NButton
            ></div
          ></div
        ></template
      >
    </NModal>
  </div>
</template>
<script setup lang="ts">
  import { downloadBlob } from '@robot-admin/file-utils'
  import type {
    CalendarEvent,
    CalendarExpose,
    CalendarProps,
    CalendarViewType,
    FormConfig,
    FormInstance,
  } from '@robot-admin/naive-ui-components'
  import type { DateClickArg } from '@fullcalendar/interaction'
  import {
    parseRecurrenceRule,
    tryFormatRecurrenceRule,
    type RecurrenceRule,
  } from '@robot-admin/naive-ui-components/C_RecurrenceEditor'
  import {
    CALENDAR_STORAGE_KEY,
    CATEGORIES,
    createScheduleEvents,
    createScheduleFields,
    buildScheduleEvent,
    editScheduleDraft,
    mergeScheduleChanges,
    localDay,
    eventDate,
    shiftCalendarDay,
    occursOnDay,
    parseScheduleBackup,
    type ScheduleEvent,
    type ScheduleDraft,
    type ScheduleCategory,
  } from './data'

  defineOptions({ name: 'Demo13Calendar' })
  const VIEW_OPTIONS: Array<{ label: string; value: CalendarViewType }> = [
    { label: '月', value: 'dayGridMonth' },
    { label: '周', value: 'dayGridWeek' },
    { label: '日', value: 'dayGridDay' },
    { label: '日程', value: 'listWeek' },
  ]

  const message = useMessage()
  const dialog = useDialog()
  const calendarRef = ref<CalendarExpose | null>(null)
  const formRef = ref<FormInstance<ScheduleDraft> | null>(null)
  const fileRef = ref<HTMLInputElement | null>(null)
  const events = ref<ScheduleEvent[]>(createScheduleEvents())
  const storageAvailable = ref(true)
  try {
    const saved = localStorage.getItem(CALENDAR_STORAGE_KEY)
    if (saved) events.value = parseScheduleBackup(saved)
  } catch {
    storageAvailable.value = false
  }
  const persist = () => {
    try {
      localStorage.setItem(
        CALENDAR_STORAGE_KEY,
        JSON.stringify({ schemaVersion: 1, events: events.value })
      )
      storageAvailable.value = true
    } catch {
      storageAvailable.value = false
    }
  }
  watch(events, persist, { deep: true })
  const editable = ref(true)
  const showWeekends = ref(true)
  const search = ref('')
  const categories = ref<ScheduleCategory[]>(CATEGORIES.map(item => item.value))
  const selectedDay = ref(localDay(new Date()))
  const view = ref<CalendarViewType>('dayGridMonth')
  const calendarTitle = ref('')
  const showEditor = ref(false)
  const recurrence = ref<RecurrenceRule | null>(null)
  const recurrenceText = computed(
    () => tryFormatRecurrenceRule(recurrence.value) ?? ''
  )
  const draft = ref<ScheduleDraft>({
    id: '',
    title: '',
    category: 'meeting',
    start: null,
    end: null,
    allDay: false,
    location: '',
    description: '',
  })
  const filteredEvents = computed(() =>
    events.value.filter(
      item =>
        categories.value.includes(item.category) &&
        `${item.title} ${item.location} ${item.description}`
          .toLowerCase()
          .includes(search.value.trim().toLowerCase())
    )
  )
  const categoryCounts = computed(() => {
    const counts = new Map<ScheduleCategory, number>()
    for (const { category } of events.value) {
      counts.set(category, (counts.get(category) ?? 0) + 1)
    }
    return counts
  })
  const agenda = computed(() =>
    filteredEvents.value
      .filter(item => occursOnDay(item, selectedDay.value))
      .sort(
        (a, b) => eventDate(a.start).getTime() - eventDate(b.start).getTime()
      )
  )
  const selectedDayLabel = computed(() =>
    eventDate(selectedDay.value).toLocaleDateString('zh-CN', {
      month: 'long',
      day: 'numeric',
      weekday: 'long',
    })
  )
  const stats = computed(() => {
    const today = localDay(new Date())
    const week = new Date()
    week.setHours(0, 0, 0, 0)
    week.setDate(week.getDate() - ((week.getDay() + 6) % 7))
    const end = new Date(week)
    end.setDate(end.getDate() + 7)
    return {
      today: events.value.filter(event => occursOnDay(event, today)).length,
      week: events.value.filter(
        event =>
          eventDate(event.start) < end &&
          eventDate(event.end ?? event.start) > week
      ).length,
      total: events.value.length,
    }
  })
  const fields = computed(() => createScheduleFields(draft.value.allDay))
  const categoryMeta = (category: ScheduleCategory) =>
    CATEGORIES.find(item => item.value === category)!
  const eventTime = (event: ScheduleEvent) =>
    event.allDay
      ? '全天'
      : `${eventDate(event.start).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false })} – ${eventDate(event.end ?? event.start).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false })}`
  const draftDateLabel = (value: number | null) => {
    if (value === null) return '—'
    const date = new Date(value)
    return draft.value.allDay
      ? date.toLocaleDateString('zh-CN')
      : date.toLocaleString('zh-CN', { hour12: false })
  }
  const toggleCategory = (category: ScheduleCategory) => {
    categories.value = categories.value.includes(category)
      ? categories.value.filter(item => item !== category)
      : [...categories.value, category]
  }
  const openEditor = (event?: ScheduleEvent, start?: Date, end?: Date) => {
    if (!event && !editable.value) return
    recurrence.value = event?.recurrence
      ? parseRecurrenceRule(event.recurrence)
      : null
    const initial = start ?? eventDate(selectedDay.value)
    const begin = new Date(initial)
    if (!start) begin.setHours(9, 0, 0, 0)
    const finish = end ?? new Date(begin.getTime() + 3600000)
    draft.value = event
      ? editScheduleDraft(event)
      : {
          id: '',
          title: '',
          category: 'meeting',
          start: begin.getTime(),
          end: finish.getTime(),
          allDay: false,
          location: '',
          description: '',
        }
    showEditor.value = true
  }
  const saveSchedule = (value: ScheduleDraft) => {
    if (!editable.value) throw new Error('当前为只读模式')
    const item = buildScheduleEvent(value, recurrence.value)
    events.value = value.id
      ? events.value.map(event => (event.id === value.id ? item : event))
      : [...events.value, item]
    const start = eventDate(item.start)
    selectedDay.value = localDay(start)
    calendarRef.value?.getApi()?.gotoDate(start)
    showEditor.value = false
  }
  const formConfig: FormConfig<ScheduleDraft> = {
    density: 'compact',
    labelPlacement: 'top',
    showActions: false,
    submitSuccessText: '日程已保存',
    onSubmit: ({ model }) => saveSchedule(model),
  }
  const conflicts = computed(() => {
    const { start, end } = draft.value
    if (start === null || end === null || draft.value.allDay) return []
    return events.value.filter(
      event =>
        event.id !== draft.value.id &&
        !event.allDay &&
        eventDate(event.start).getTime() < end &&
        eventDate(event.end ?? event.start).getTime() > start
    )
  })
  const deleteSchedule = () => {
    if (!editable.value || !draft.value.id) return
    dialog.warning({
      title: '删除日程',
      content: `确认删除「${draft.value.title}」？`,
      positiveText: '删除',
      negativeText: '取消',
      onPositiveClick: () => {
        events.value = events.value.filter(event => event.id !== draft.value.id)
        showEditor.value = false
        message.success('日程已删除')
      },
    })
  }
  const duplicateSchedule = () => {
    if (!editable.value) return
    draft.value = {
      ...draft.value,
      id: '',
      title: `${draft.value.title}（副本）`.slice(0, 120),
    }
  }
  const updateVisibleEvents = (value: CalendarEvent[]) => {
    events.value = mergeScheduleChanges(events.value, value)
  }
  const calendarConfig = computed<NonNullable<CalendarProps['config']>>(() => {
    const day = selectedDay.value
    return {
      headerToolbar: false,
      height: 'auto',
      firstDay: 1,
      weekends: showWeekends.value,
      fixedWeekCount: false,
      dayMaxEvents: 3,
      selectable: editable.value,
      selectMirror: true,
      eventDisplay: 'block',
      displayEventEnd: false,
      eventTimeFormat: { hour: '2-digit', minute: '2-digit', hour12: false },
      dayCellClassNames: info =>
        localDay(info.date) === day ? ['calendar-selected-day'] : [],
      datesSet: info => {
        calendarTitle.value = info.view.title
      },
      dateClick: (info: DateClickArg) => {
        selectedDay.value = localDay(info.date)
      },
      select: info => {
        if (editable.value) {
          const end = shiftCalendarDay(info.end, -1)
          const startDay = localDay(info.start)
          selectedDay.value = startDay
          if (startDay === localDay(end)) {
            calendarRef.value?.getApi()?.unselect()
            return
          }
          openEditor(undefined, info.start, end)
          draft.value.allDay = true
        }
        calendarRef.value?.getApi()?.unselect()
      },
      eventClick: info => {
        info.jsEvent.preventDefault()
        const event = events.value.find(item => item.id === info.event.id)
        if (event) openEditor(event)
      },
    }
  })
  const navigate = (direction: 'prev' | 'next' | 'today') => {
    const api = calendarRef.value?.getApi()
    if (api) {
      api[direction]()
      if (direction === 'today') selectedDay.value = localDay(new Date())
    }
  }
  const exportBackup = () => {
    const blob = new Blob(
      [JSON.stringify({ schemaVersion: 1, events: events.value }, null, 2)],
      { type: 'application/json' }
    )
    downloadBlob(blob, `robot-calendar-${localDay(new Date())}.json`)
  }
  const importBackup = async (event: Event) => {
    const input = event.target as HTMLInputElement
    const file = input.files?.[0]
    input.value = ''
    if (!file || !editable.value) return
    if (file.size > 2 * 1024 * 1024) {
      message.error('备份文件不能超过 2 MB')
      return
    }
    try {
      const restored = parseScheduleBackup(await file.text())
      dialog.warning({
        title: '导入日程备份',
        content: `将用 ${restored.length} 条日程替换本机现有记录，建议先导出现有备份。`,
        positiveText: '确认导入',
        negativeText: '取消',
        onPositiveClick: () => {
          events.value = restored
          message.success('日程已导入')
        },
      })
    } catch (error) {
      message.error(error instanceof Error ? error.message : '读取备份失败')
    }
  }
  const restoreSamples = () => {
    if (!editable.value) return
    dialog.warning({
      title: '恢复示例日程',
      content: '将替换当前本机日程，可先导出备份保存自己的安排。',
      positiveText: '恢复示例',
      negativeText: '取消',
      onPositiveClick: () => {
        events.value = createScheduleEvents()
        search.value = ''
        categories.value = CATEGORIES.map(item => item.value)
        navigate('today')
      },
    })
  }
  onMounted(() => {
    const api = calendarRef.value?.getApi()
    if (api) calendarTitle.value = api.view.title
  })
</script>
<style lang="scss" scoped>
  @use './index.scss';
</style>
