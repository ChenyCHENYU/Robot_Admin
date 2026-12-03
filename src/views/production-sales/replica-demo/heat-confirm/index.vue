<!--
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-02 16:16:00
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2026-12-03 10:37:00
 * @FilePath: \Robot_Admin\src\views\production-sales\replica-demo\heat-confirm\index.vue
 * @Description: 炉次确认主表和表检物件明细
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
-->
<template>
  <main
    class="replica-page replica-page--split heat-confirm-page"
    :class="{ 'is-dark': theme.isDark }"
  >
    <C_FormSearch
      class="replica-search"
      :model-value="initialQuery"
      aria-label="炉次确认查询"
      :form-item-list="HEAT_SEARCH"
      :config="REPLICA_SEARCH"
      @search="view.search"
    />
    <div class="replica-split-scroll">
      <C_SplitPane
        direction="vertical"
        :default-size="51"
        :gutter-size="20"
        aria-label="炉次确认与物件明细分栏"
      >
        <template #first>
          <section
            class="replica-panel"
            aria-label="炉次确认列表"
          >
            <C_ActionBar
              class="replica-toolbar"
              :actions="view.master.toolbar"
              :config="REPLICA_TOOLBAR"
            />
            <h2 class="replica-heading">炉次确认列表</h2>
            <div class="replica-grid">
              <MachTable
                ref="masterTable"
                v-bind="REPLICA_GRID"
                column-layout="auto"
                :row-data="view.master.rows"
                :column-defs="HEAT_COLUMNS"
                :pagination="REPLICA_PAGINATION"
                :theme="colorMode"
                :row-number="false"
                row-selection="multiple"
                :select-on-row-click="false"
                @row-clicked="view.master.click"
              />
            </div>
          </section>
        </template>
        <template #second>
          <section
            class="replica-panel"
            aria-label="炉次明细列表"
          >
            <C_ActionBar
              class="replica-toolbar"
              :actions="view.detail.toolbar"
              :config="REPLICA_TOOLBAR"
            />
            <h2 class="replica-heading">炉次明细列表</h2>
            <div
              v-if="view.master.active"
              class="heat-context"
            >
              <span
                >选中炉号 <b>{{ view.master.active.heat }}</b></span
              >
              <span
                >钢种 <b>{{ view.master.active.grade }}</b></span
              >
              <span
                >计划状态 <b>{{ view.master.active.planStatus }}</b></span
              >
            </div>
            <div class="replica-grid">
              <MachTable
                ref="detailTable"
                v-bind="REPLICA_GRID"
                column-layout="auto"
                :row-data="view.detail.rows"
                :column-defs="ITEM_COLUMNS"
                :theme="colorMode"
                :row-number="false"
                row-selection="multiple"
                :select-on-row-click="false"
              />
            </div>
          </section>
        </template>
      </C_SplitPane>
    </div>
  </main>
</template>

<script setup lang="ts">
  import { MachTable } from '@agile-team/mach-table-vue'
  import { s_themeStore } from '@/stores/theme'
  import {
    REPLICA_GRID,
    REPLICA_PAGINATION,
    REPLICA_SEARCH,
    REPLICA_TOOLBAR,
  } from '../presentation'
  import {
    HEAT_SEARCH,
    HEAT_COLUMNS,
    ITEM_COLUMNS,
    useHeatConfirmation,
  } from './data'

  defineOptions({ name: 'ReplicaHeatConfirm' })

  const theme = s_themeStore()
  const colorMode = computed(() => (theme.isDark ? 'dark' : 'light'))
  const { view, initialQuery, masterTable, detailTable } = useHeatConfirmation()
</script>

<style lang="scss" scoped>
  @use './index.scss';
</style>
