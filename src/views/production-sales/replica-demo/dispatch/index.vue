<!--
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-02 16:02:24
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2026-12-03 09:07:05
 * @FilePath: \Robot_Admin\src\views\production-sales\replica-demo\dispatch\index.vue
 * @Description: 炼钢计划查询、主从台账和调度操作
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
-->
<template>
  <main
    class="replica-page replica-page--split dispatch-page"
    :class="{ 'is-dark': theme.isDark }"
  >
    <C_FormSearch
      class="replica-search"
      v-model="view.query"
      aria-label="炼钢计划查询"
      :form-item-list="view.searchFields"
      :config="REPLICA_SEARCH"
      @search="view.search"
    />

    <div class="replica-split-scroll">
      <C_SplitPane
        direction="vertical"
        :default-size="58"
        :gutter-size="20"
        aria-label="计划信息与计划明细分栏"
      >
        <template #first>
          <section
            class="replica-panel"
            aria-labelledby="dispatch-plans"
          >
            <C_ActionBar
              class="replica-toolbar"
              :actions="view.toolbar"
              :config="toolbarConfig"
            />
            <h2
              id="dispatch-plans"
              class="replica-heading"
              >计划信息 <small>点击行查看明细，勾选后执行操作</small></h2
            >
            <div class="replica-grid">
              <MachTable
                v-bind="REPLICA_GRID"
                :ref="table.ref"
                column-layout="auto"
                :row-data="view.ledger.rows"
                :column-defs="PLAN_COLUMNS"
                :pagination="REPLICA_PAGINATION"
                :theme="theme.isDark ? 'dark' : 'light'"
                :row-style-rules="view.ledger.rowStyles"
                :row-drag-policy="view.ledger.dragPolicy"
                :apply-row-drag="false"
                row-selection="multiple"
                :select-on-row-click="false"
                row-drag
                @row-clicked="view.ledger.click"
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
            class="replica-panel dispatch-details"
            aria-labelledby="dispatch-slabs"
          >
            <h2
              id="dispatch-slabs"
              class="replica-heading"
            >
              计划明细
              <small v-if="view.ledger.active">{{
                view.ledger.active.planNo
              }}</small>
            </h2>
            <div class="replica-grid">
              <MachTable
                v-bind="REPLICA_GRID"
                :ref="detailTable.ref"
                column-layout="auto"
                :row-data="view.ledger.details"
                :column-defs="SLAB_COLUMNS"
                :pagination="REPLICA_PAGINATION"
                :theme="theme.isDark ? 'dark' : 'light'"
              />
            </div>
          </section>
        </template>
      </C_SplitPane>
    </div>

    <C_FormModal
      :editor="editor"
      :options="editFields"
      :config="REPLICA_COMPACT_EDITOR"
      :width="450"
      save-text="确定"
    />
  </main>
</template>

<script setup lang="ts">
  import { MachTable } from '@agile-team/mach-table-vue'
  import { s_themeStore } from '@/stores/theme'
  import {
    REPLICA_COMPACT_EDITOR,
    REPLICA_GRID,
    REPLICA_PAGINATION,
    REPLICA_SEARCH,
    REPLICA_TOOLBAR,
  } from '../presentation'
  import { useDispatchDemo, PLAN_COLUMNS, SLAB_COLUMNS } from './data'

  defineOptions({ name: 'ReplicaDispatch' })

  const toolbarConfig = { ...REPLICA_TOOLBAR, size: 'tiny' } as const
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
