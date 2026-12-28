<!--
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-02 16:02:24
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2026-12-04 15:57:49
 * @FilePath: \Robot_Admin\src\views\production-sales\manufacturing\dispatch\index.vue
 * @Description: 炼钢计划查询、主从台账和调度操作
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
-->
<template>
  <main
    class="manufacturing-page manufacturing-page--split dispatch-page"
    :class="{ 'is-dark': theme.isDark }"
  >
    <C_FormSearch
      class="manufacturing-search"
      v-model="view.query"
      aria-label="炼钢计划查询"
      :form-item-list="view.searchFields"
      :config="{
        layout: 'grid',
        columns: 4,
        fieldMinWidth: 215,
        labelPlacement: 'left',
        labelWidth: 96,
        foldThreshold: 8,
        requireValue: false,
        searchOnReset: true,
      }"
      @search="view.search"
    />

    <div class="manufacturing-split-scroll">
      <C_SplitPane
        direction="vertical"
        :default-size="58"
        :gutter-size="20"
        aria-label="计划信息与计划明细分栏"
      >
        <template #first>
          <section
            class="manufacturing-panel"
            aria-labelledby="dispatch-plans"
          >
            <C_ActionBar
              class="manufacturing-toolbar"
              :actions="view.toolbar"
              :config="{ size: 'small', wrap: true }"
            />
            <h2
              id="dispatch-plans"
              class="manufacturing-heading"
              >计划信息 <small>点击行查看明细，勾选后执行操作</small></h2
            >
            <div class="manufacturing-grid">
              <MachTable
                :ref="table.ref"
                :preset="['list', 'manufacturing-paged']"
                :row-data="view.ledger.rows"
                :column-defs="PLAN_COLUMNS"
                :row-style-rules="view.ledger.rowStyles"
                :row-drag-policy="PLAN_DRAG_POLICY"
                :apply-row-drag="false"
                row-selection="multiple"
                :select-on-row-click="false"
                @row-clicked="view.ledger.select"
                @row-drag-end="view.ledger.reorder"
              />
            </div>
            <p
              v-if="view.ledger.selection.length"
              class="dispatch-selection"
              aria-live="polite"
            >
              已选 {{ view.ledger.selection.length }} 条，支数
              {{ view.ledger.selectedTotals.count }}，重量
              {{ view.ledger.selectedTotals.weight.toFixed(2) }} t
            </p>
          </section>
        </template>
        <template #second>
          <section
            class="manufacturing-panel dispatch-details"
            aria-labelledby="dispatch-slabs"
          >
            <h2
              id="dispatch-slabs"
              class="manufacturing-heading"
            >
              计划明细
              <small v-if="view.ledger.active">{{
                view.ledger.active.planNo
              }}</small>
            </h2>
            <div class="manufacturing-grid">
              <MachTable
                :ref="detailTable.ref"
                :preset="['list', 'manufacturing-paged']"
                :row-data="view.detailRows"
                :column-defs="SLAB_COLUMNS"
              />
            </div>
          </section>
        </template>
      </C_SplitPane>
    </div>

    <C_FormModal
      :editor="editor"
      :options="editFields"
      :config="{
        layout: 'grid',
        labelWidth: 100,
        validateOnChange: true,
        grid: { cols: 1 },
      }"
      :width="450"
      save-text="确定"
    />
  </main>
</template>

<script setup lang="ts">
  import '@agile-team/mach-table-vue/styles.css'
  import '@/assets/data/production-sales-icons'
  import { MachTable } from '@agile-team/mach-table-vue'
  import { s_themeStore } from '@/stores/theme'
  import {
    PLAN_COLUMNS,
    PLAN_DRAG_POLICY,
    SLAB_COLUMNS,
    useDispatchDemo,
  } from './data'

  defineOptions({ name: 'ManufacturingDispatch' })

  const theme = s_themeStore()
  const {
    table,
    detailTable,
    page: view,
    editor,
    editFields,
  } = useDispatchDemo()
</script>

<style lang="scss" scoped>
  @use './index.scss';
</style>
