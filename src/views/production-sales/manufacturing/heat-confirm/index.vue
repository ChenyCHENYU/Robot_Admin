<!--
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-02 16:16:00
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2026-12-05 04:32:28
 * @FilePath: \Robot_Admin\src\views\production-sales\manufacturing\heat-confirm\index.vue
 * @Description: 炉次确认主表和表检物件明细
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
-->
<template>
  <main
    class="manufacturing-page manufacturing-page--split heat-confirm-page"
    :class="{ 'is-dark': theme.isDark }"
  >
    <C_FormSearch
      class="manufacturing-search"
      :model-value="initialQuery"
      aria-label="炉次确认查询"
      :form-item-list="HEAT_SEARCH"
      :config="{
        layout: 'grid',
        columns: 4,
        labelPlacement: 'left',
        requireValue: false,
        searchOnReset: true,
      }"
      @search="view.search"
    />
    <div class="manufacturing-split-scroll">
      <C_SplitPane
        direction="vertical"
        :default-size="51"
        :gutter-size="20"
        aria-label="炉次确认与物件明细分栏"
      >
        <template #first>
          <section
            class="manufacturing-panel"
            aria-label="炉次确认列表"
          >
            <C_ActionBar
              class="manufacturing-toolbar"
              :actions="view.master.toolbar"
              :config="{ size: 'small', wrap: true }"
            />
            <h2 class="manufacturing-heading">炉次确认列表</h2>
            <div class="manufacturing-grid">
              <MachTable
                ref="masterTable"
                :preset="['list', 'manufacturing-paged']"
                :row-data="view.master.rows"
                :column-defs="HEAT_COLUMNS"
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
            class="manufacturing-panel"
            aria-label="炉次明细列表"
          >
            <C_ActionBar
              class="manufacturing-toolbar"
              :actions="view.detail.toolbar"
              :config="{ size: 'small', wrap: true }"
            />
            <h2 class="manufacturing-heading">炉次明细列表</h2>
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
            <div class="manufacturing-grid">
              <MachTable
                ref="detailTable"
                :preset="['list', 'manufacturing']"
                :row-data="view.detail.rows"
                :column-defs="ITEM_COLUMNS"
                :row-number="false"
                row-selection="multiple"
                :select-on-row-click="false"
              />
            </div>
          </section>
        </template>
      </C_SplitPane>
    </div>
    <NModal
      :show="!!view.confirmation"
      preset="dialog"
      type="warning"
      :title="view.confirmation?.title"
      :aria-label="view.confirmation?.title"
      :content="view.confirmation?.content"
      negative-text="取消"
      positive-text="确定"
      :negative-button-props="cancelButton"
      :positive-button-props="confirmButton"
      @update:show="view.closeConfirmation"
      @positive-click="view.confirmation?.apply()"
    />
  </main>
</template>

<script setup lang="ts">
  import '@agile-team/mach-table-vue/styles.css'
  import '@/assets/data/production-sales-icons'
  import { MachTable } from '@agile-team/mach-table-vue'
  import { C_Icon } from '@robot-admin/naive-ui-components/C_Icon'
  import { s_themeStore } from '@/stores/theme'
  import {
    HEAT_SEARCH,
    HEAT_COLUMNS,
    ITEM_COLUMNS,
    useHeatConfirmation,
  } from './data'

  defineOptions({ name: 'ManufacturingHeatConfirm' })

  const theme = s_themeStore()
  const { view, initialQuery, masterTable, detailTable } = useHeatConfirmation()
  const cancelButton = {
    renderIcon: () =>
      h(C_Icon, { name: 'mdi:close', size: '1em', 'aria-hidden': 'true' }),
  }
  const confirmButton = {
    renderIcon: () =>
      h(C_Icon, { name: 'mdi:check', size: '1em', 'aria-hidden': 'true' }),
  }
</script>

<style lang="scss" scoped>
  @use './index.scss';
</style>
