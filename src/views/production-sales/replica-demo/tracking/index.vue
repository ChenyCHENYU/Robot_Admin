<!--
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-02 16:02:24
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2026-12-03 00:29:08
 * @FilePath: \Robot_Admin\src\views\production-sales\replica-demo\tracking\index.vue
 * @Description: 生产进程查询、炉次摘要、成分表和工序时间轴
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
-->
<template>
  <main
    class="replica-page tracking-page"
    :class="{ 'is-dark': theme.isDark }"
  >
    <section class="replica-panel tracking-query">
      <C_FormSearch
        class="replica-search"
        :model-value="initialQuery"
        aria-label="作业进程查询"
        :form-item-list="TRACKING_SEARCH"
        :config="{ ...REPLICA_SEARCH, onSearch: view.search }"
      />
      <C_ActionBar
        class="replica-toolbar tracking-actions"
        :actions="view.toolbar"
        :config="REPLICA_TOOLBAR"
      />
    </section>

    <section
      class="replica-panel tracking-summary"
      aria-label="炉次摘要"
    >
      <div class="tracking-context">
        <div
          ><span>当前炉次</span><strong>{{ active?.heat ?? '—' }}</strong></div
        >
        <div
          ><span>工序</span><strong>{{ active?.process ?? '—' }}</strong></div
        >
        <div
          ><span>实际时间</span
          ><strong>{{
            active ? `${active.start} – ${active.end}` : '—'
          }}</strong></div
        >
        <div
          ><span>状态 / 时长</span
          ><strong>{{ view.timeline.statusLabel }}</strong></div
        >
        <p>单击切换炉次，双击异常时间块或按 Enter 查看明细。</p>
      </div>
      <dl class="replica-fields tracking-values">
        <div
          v-for="field in view.summary"
          :key="field.label"
          class="replica-field"
        >
          <dt>{{ field.label }}</dt>
          <dd>{{ field.value === '' ? '—' : (field.value ?? '—') }}</dd>
        </div>
      </dl>
    </section>

    <section
      class="replica-panel tracking-chemistry"
      aria-label="炉次成分"
    >
      <div
        v-for="table in chemistryTables"
        :key="table.title"
        class="chemistry-group"
      >
        <h2>{{ table.title }}</h2>
        <div class="replica-grid">
          <MachTable
            v-bind="REPLICA_GRID"
            :row-data="table.rows"
            :column-defs="table.columns"
            :theme="theme.isDark ? 'dark' : 'light'"
          />
        </div>
      </div>
    </section>

    <section class="replica-panel tracking-timeline">
      <div class="tracking-legend">
        <span
          v-for="(label, status) in TRACK_STATUS"
          :key="status"
        >
          <i
            :data-status="status"
            aria-hidden="true"
          />{{ label }}
        </span>
      </div>
      <C_ResourceSchedule
        v-if="view.timeline.bookings.length"
        class="tracking-schedule"
        title="工序时间轴"
        :range="TRACK_RANGE"
        :axis-ticks="TRACK_TICKS"
        :format-tick="formatTrackTick"
        :resources="view.timeline.resources"
        :bookings="view.timeline.bookings"
        :model-value="active?.id ?? null"
        :booking-tone="view.timeline.tone"
        :booking-label="view.timeline.label"
        :activatable="view.timeline.activatable"
        time-zone="Asia/Shanghai"
        density="compact"
        hide-details
        @update:model-value="view.timeline.select"
        @activate="view.timeline.activate"
      >
        <template #booking="{ booking }">
          {{ booking.label }}
          <i
            v-if="view.timeline.activatable(booking)"
            class="tracking-exception-marker"
            aria-hidden="true"
          />
        </template>
      </C_ResourceSchedule>
      <NEmpty
        v-else
        class="tracking-empty"
        description="暂无匹配的生产进程"
      />
    </section>

    <C_FormModal
      :editor="workEditor"
      :options="workFields"
      :config="REPLICA_COMPACT_EDITOR"
      :width="510"
      save-text="确定"
    />

    <NModal
      v-model:show="view.exception.panel.open"
      preset="card"
      :title="view.exception.panel.title"
      style="width: min(1100px, calc(100vw - 32px))"
    >
      <NInput
        v-if="!view.exception.panel.recordId"
        v-model:value="view.exception.panel.heat"
        placeholder="请输入炉次号"
        aria-label="筛选异常炉次"
        size="small"
        clearable
      />
      <div class="tracking-exception-grid">
        <MachTable
          v-bind="REPLICA_GRID"
          :row-data="view.exception.rows"
          :column-defs="EXCEPTION_COLUMNS"
          :theme="theme.isDark ? 'dark' : 'light'"
        />
      </div>
      <template #footer>
        <NSpace justify="end">
          <NButton
            size="small"
            :render-icon="actionIcons.close"
            @click="view.exception.panel.open = false"
            >关闭</NButton
          >
        </NSpace>
      </template>
    </NModal>
  </main>
</template>

<script setup lang="ts">
  import { MachTable } from '@agile-team/mach-table-vue'
  import { s_themeStore } from '@/stores/theme'
  import { actionIcons } from '../../shared/actionIcons'
  import {
    REPLICA_COMPACT_EDITOR,
    REPLICA_GRID,
    REPLICA_SEARCH,
    REPLICA_TOOLBAR,
  } from '../presentation'
  import {
    EXCEPTION_COLUMNS,
    LIMIT_COLUMNS,
    TRACKING_SEARCH,
    SAMPLE_COLUMNS,
    TRACK_RANGE,
    TRACK_STATUS,
    TRACK_TICKS,
    formatTrackTick,
    useTrackingDemo,
  } from './data'

  defineOptions({ name: 'ReplicaTracking' })

  const theme = s_themeStore()
  const { view, initialQuery, workEditor, workFields } = useTrackingDemo()
  const active = computed(() => view.timeline.active)
  const chemistryTables = computed(() => [
    {
      title: '成分上下限',
      rows: view.chemistry.limits,
      columns: LIMIT_COLUMNS,
    },
    {
      title: '各工序最新成分信息',
      rows: view.chemistry.samples,
      columns: SAMPLE_COLUMNS,
    },
  ])
</script>

<style lang="scss" scoped>
  @use './index.scss';
</style>
