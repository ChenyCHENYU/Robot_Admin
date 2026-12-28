<!--
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-02 16:18:00
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2026-12-03 10:37:00
 * @FilePath: \Robot_Admin\src\views\production-sales\manufacturing\components\ReferenceLedger\index.vue
 * @Description: 基础资料各页签复用的查询、表格和维护表单
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
-->
<template>
  <div class="reference-ledger">
    <C_FormSearch
      class="manufacturing-search"
      :model-value="initialQuery"
      :aria-label="definition.title + '查询'"
      :form-item-list="view.searchFields"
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
    <section
      class="manufacturing-panel reference-card"
      :aria-label="definition.listTitle"
    >
      <C_ActionBar
        class="manufacturing-toolbar"
        :actions="view.toolbar"
        :config="{ size: 'small', wrap: true }"
      />
      <h2 class="manufacturing-heading">{{ definition.listTitle }}</h2>
      <div
        v-if="definition.picker"
        class="reference-picker"
      >
        <label :id="id + '-picker'">{{ definition.picker.label }}</label>
        <NSelect
          :value="view.picker.id"
          :options="view.picker.options"
          :aria-labelledby="id + '-picker'"
          placeholder="请选择或搜索物料"
          size="small"
          filterable
          clearable
          @update:value="view.picker.pick"
        />
      </div>
      <C_Descriptions
        v-if="view.picker.current && view.picker.fields.length"
        class="reference-preview"
        :data="view.picker.current"
        :fields="view.picker.fields"
        :columns="view.picker.fields.length"
        density="compact"
      />
      <div class="manufacturing-grid">
        <MachTable
          ref="tableRef"
          :preset="['list', 'manufacturing-paged']"
          :column-defs="view.columns"
          :row-data="view.rows"
          row-selection="multiple"
          @row-clicked="view.click"
        />
      </div>
    </section>
    <C_FormModal
      :editor="editor"
      :options="editorFields"
      :config="{
        layout: 'grid',
        labelWidth: 100,
        validateOnChange: true,
        grid: { cols: 3, minItemWidth: 248, xGap: 12 },
      }"
      :width="900"
      create-text="确定"
      save-text="确定"
    />
  </div>
</template>

<script setup lang="ts">
  import '@agile-team/mach-table-vue/styles.css'
  import '@/assets/data/production-sales-icons'
  import { useId } from 'vue'
  import { MachTable } from '@agile-team/mach-table-vue'
  import { useReferenceLedger, type ReferenceDefinition } from './data'

  defineOptions({ name: 'ManufacturingReferenceLedger' })
  const { definition } = defineProps<{ definition: ReferenceDefinition }>()
  const id = useId()
  const { view, tableRef, initialQuery, editor, editorFields } =
    useReferenceLedger(definition)
</script>

<style scoped lang="scss">
  @use './index.scss';
</style>
