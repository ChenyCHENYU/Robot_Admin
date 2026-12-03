<!--
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-02 16:02:24
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2026-12-03 00:29:08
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
      :config="{ ...REPLICA_SEARCH, onSearch: view.search }"
    />

    <div class="replica-split-scroll">
      <C_SplitPane
        direction="vertical"
        :default-size="54"
        :gutter-size="20"
        aria-label="计划信息与计划明细分栏"
      >
        <template #first>
          <ReplicaTablePanel
            title="计划信息"
            subtitle="点击行查看明细，勾选后执行操作"
            :actions="view.toolbar"
          >
            <MachTable
              v-bind="REPLICA_GRID"
              column-layout="auto"
              :row-data="view.ledger.rows"
              :column-defs="PLAN_COLUMNS"
              :pagination="REPLICA_PAGINATION"
              :theme="colorMode"
              :row-style-rules="PLAN_ROW_STYLES"
              :row-drag-policy="view.ledger.dragPolicy"
              :apply-row-drag="false"
              row-selection="multiple"
              :select-on-row-click="false"
              row-drag
              @row-clicked="view.ledger.click"
              @selection-changed="view.ledger.select"
              @row-drag-end="view.ledger.reorder"
            />
            <template #footer>
              <p
                v-if="view.ledger.selection.length"
                class="dispatch-selection"
                aria-live="polite"
              >
                已选 {{ view.ledger.selection.length }} 条，支数
                {{ view.ledger.selectedTotals.count }}，重量
                {{ view.ledger.selectedTotals.weight.toFixed(2) }} t
              </p>
            </template>
          </ReplicaTablePanel>
        </template>
        <template #second>
          <ReplicaTablePanel
            title="计划明细"
            :subtitle="view.ledger.active?.planNo"
          >
            <MachTable
              v-bind="REPLICA_GRID"
              column-layout="auto"
              :row-data="view.ledger.details"
              :column-defs="SLAB_COLUMNS"
              :theme="colorMode"
            />
          </ReplicaTablePanel>
        </template>
      </C_SplitPane>
    </div>

    <NModal
      v-bind="BUSINESS_DIALOG_BUTTONS"
      v-model:show="view.edit.open"
      preset="dialog"
      :title="view.editPrompt.title"
      :aria-label="view.editPrompt.title"
      style="width: min(450px, calc(100vw - 32px))"
      positive-text="确定"
      negative-text="取消"
      @positive-click="view.saveEdit"
    >
      <NFormItem
        :label="view.editPrompt.label"
        required
      >
        <NSelect
          v-model:value="view.edit.value"
          :aria-label="view.editPrompt.label"
          :options="view.editPrompt.options"
          :virtual-scroll="false"
          :filterable="view.editPrompt.filterable"
          :clearable="view.editPrompt.filterable"
          :placeholder="view.editPrompt.placeholder"
        />
      </NFormItem>
    </NModal>
  </main>
</template>

<script setup lang="ts">
  import { MachTable } from '@agile-team/mach-table-vue'
  import { s_themeStore } from '@/stores/theme'
  import { BUSINESS_DIALOG_BUTTONS } from '../../shared/actionIcons'
  import ReplicaTablePanel from '../components/ReplicaTablePanel/index.vue'
  import {
    REPLICA_GRID,
    REPLICA_PAGINATION,
    REPLICA_SEARCH,
  } from '../presentation'
  import {
    useDispatchDemo,
    PLAN_COLUMNS,
    PLAN_ROW_STYLES,
    SLAB_COLUMNS,
  } from './data'

  defineOptions({ name: 'ReplicaDispatch' })

  const theme = s_themeStore()
  const colorMode = computed(() => (theme.isDark ? 'dark' : 'light'))
  const view = useDispatchDemo()
</script>

<style lang="scss" scoped>
  @use './index.scss';
</style>
