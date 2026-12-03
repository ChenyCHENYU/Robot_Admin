<!--
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-02 16:18:00
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2026-12-03 00:29:08
 * @FilePath: \Robot_Admin\src\views\production-sales\replica-demo\components\ReferenceLedger\index.vue
 * @Description: 基础资料各页签复用的查询、表格和维护表单
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
-->
<template>
  <div class="reference-ledger">
    <C_FormSearch
      class="replica-search"
      :model-value="initialQuery"
      :aria-label="definition.title + '查询'"
      :form-item-list="view.searchFields"
      :config="{ ...REPLICA_SEARCH, onSearch: view.search }"
    />
    <section
      class="replica-panel reference-card"
      :aria-label="definition.listTitle"
    >
      <C_ActionBar
        class="replica-toolbar"
        :actions="view.toolbar"
        :config="REPLICA_TOOLBAR"
      />
      <h2 class="replica-heading">{{ definition.listTitle }}</h2>
      <div
        v-if="definition.picker"
        class="reference-picker"
      >
        <label :id="id + '-picker'">{{ definition.picker.label }}</label>
        <NSelect
          :value="view.picker.current"
          :options="pickerOptions"
          :aria-labelledby="id + '-picker'"
          placeholder="请选择或搜索物料"
          size="small"
          filterable
          clearable
          @update:value="view.picker.pick"
        />
      </div>
      <div
        v-if="definition.picker && view.current"
        class="reference-preview"
      >
        <span
          v-for="field in previewFields"
          :key="field.key"
          >{{ field.label }} <b>{{ view.current[field.key] || '—' }}</b></span
        >
      </div>
      <div class="replica-grid">
        <MachTable
          ref="tableRef"
          v-bind="REPLICA_GRID"
          column-layout="auto"
          :column-defs="view.columns"
          :row-data="view.rows"
          :pagination="REPLICA_PAGINATION"
          :theme="theme.isDark ? 'dark' : 'light'"
          row-selection="multiple"
          @row-clicked="view.click"
        />
      </div>
    </section>
    <C_FormModal
      :editor="editor"
      :options="editorFields"
      :config="REPLICA_EDITOR"
      :width="900"
      create-text="确定"
      save-text="确定"
    />
  </div>
</template>

<script setup lang="ts">
  import { useId } from 'vue'
  import { MachTable } from '@agile-team/mach-table-vue'
  import { s_themeStore } from '@/stores/theme'
  import {
    REPLICA_EDITOR,
    REPLICA_GRID,
    REPLICA_PAGINATION,
    REPLICA_SEARCH,
    REPLICA_TOOLBAR,
  } from '../../presentation'
  import { useReferenceLedger, type ReferenceDefinition } from './data'

  defineOptions({ name: 'ReplicaReferenceLedger' })
  const { definition } = defineProps<{ definition: ReferenceDefinition }>()
  const theme = s_themeStore()
  const id = useId()
  const { view, tableRef, initialQuery, editor, editorFields } =
    useReferenceLedger(definition)
  const previewFields = definition.fields.filter(field =>
    definition.picker?.preview.includes(field.key)
  )
  const pickerOptions = computed(() => {
    const { picker } = definition
    return picker
      ? view.picker.records.map(row => ({
          label: `${row[picker.code]} · ${row[picker.text]}`,
          value: row.id,
        }))
      : []
  })
</script>

<style scoped lang="scss">
  @use './index.scss';
</style>
