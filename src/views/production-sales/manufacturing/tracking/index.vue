<!--
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-02 16:02:24
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2026-12-03 18:58:22
 * @FilePath: \Robot_Admin\src\views\production-sales\manufacturing\tracking\index.vue
 * @Description: 生产进程查询、炉次摘要、成分表和工序时间轴
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
-->
<template>
  <main
    class="manufacturing-page tracking-page"
    :class="{ 'is-dark': theme.isDark }"
  >
    <section class="manufacturing-panel tracking-query">
      <C_FormSearch
        class="manufacturing-search"
        :model-value="view.initialQuery"
        aria-label="作业进程查询"
        :form-item-list="TRACKING_SEARCH"
        :config="{
          layout: 'grid',
          columns: 4,
          fieldMinWidth: 215,
          labelPlacement: 'left',
          labelWidth: 96,
          requireValue: false,
          searchOnReset: true,
        }"
        @search="view.search"
      />
      <C_ActionBar
        class="manufacturing-toolbar tracking-actions"
        :actions="view.toolbar"
        :config="{ size: 'small', wrap: true }"
      />
    </section>

    <section
      class="manufacturing-panel tracking-summary"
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
        <p>单击下方时间块切换炉次信息，双击异常时间块查看异常明细。</p>
      </div>
      <C_Descriptions
        class="detail-fields"
        :data="view.summary"
        :fields="SUMMARY_FIELDS"
        :columns="4"
        density="compact"
      />
    </section>

    <section
      class="manufacturing-panel tracking-chemistry"
      aria-label="炉次成分"
    >
      <div
        v-for="table in chemistryTables"
        :key="table.title"
        class="chemistry-group"
      >
        <h2>{{ table.title }}</h2>
        <div class="manufacturing-grid">
          <MachTable
            :preset="['list', 'manufacturing']"
            :row-data="table.rows"
            :column-defs="table.columns"
          />
        </div>
      </div>
    </section>

    <div class="manufacturing-panel tracking-timeline">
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
        <time :datetime="view.timeline.dateLabel">{{
          view.timeline.dateLabel
        }}</time>
      </div>
      <C_ResourceSchedule
        v-if="view.timeline.bookings.length"
        class="tracking-schedule"
        v-model:range="view.timeline.range"
        title="工序时间轴"
        :resources="view.timeline.resources"
        :bookings="view.timeline.bookings"
        :model-value="active?.id ?? null"
        :time-zone="TRACK_TIME_ZONE"
        :axis-ticks="view.timeline.axisTicks"
        :format-tick="view.timeline.formatTick"
        :booking-tone="view.timeline.tone"
        :booking-label="view.timeline.bookingLabel"
        :activatable="view.timeline.activatable"
        density="compact"
        hide-details
        navigation
        @update:model-value="view.timeline.select"
        @activate="view.timeline.activate"
      />
      <NEmpty
        v-else
        class="tracking-empty"
        description="暂无匹配的生产进程"
      />
    </div>

    <C_FormModal
      :editor="workEditor"
      :options="workFields"
      :config="{
        layout: 'grid',
        labelWidth: 100,
        validateOnChange: true,
        grid: { cols: 1 },
      }"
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
          :preset="['list', 'manufacturing']"
          :row-data="view.exception.rows"
          :column-defs="EXCEPTION_COLUMNS"
        />
      </div>
      <template #footer>
        <C_ActionBar
          :actions="[
            {
              key: 'close',
              onClick: () => (view.exception.panel.open = false),
            },
          ]"
          :config="{ size: 'small', align: 'right' }"
        />
      </template>
    </NModal>
  </main>
</template>

<script setup lang="ts">
  import '@/styles/detail-layout.scss'
  import '@agile-team/mach-table-vue/styles.css'
  import '@/assets/data/production-sales-icons'
  import { MachTable } from '@agile-team/mach-table-vue'
  import { s_themeStore } from '@/stores/theme'
  import {
    EXCEPTION_COLUMNS,
    LIMIT_COLUMNS,
    TRACKING_SEARCH,
    SAMPLE_COLUMNS,
    SUMMARY_FIELDS,
    TRACK_STATUS,
    TRACK_TIME_ZONE,
    useTrackingDemo,
  } from './data'

  defineOptions({ name: 'ManufacturingTracking' })

  const theme = s_themeStore()
  const { view, workEditor, workFields } = useTrackingDemo()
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
