<!--
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-02 16:02:24
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2026-12-05 15:45:40
 * @FilePath: \Robot_Admin\src\views\production-sales\manufacturing\ladle\index.vue
 * @Description: 生产器具管理查询、台账和维护弹窗
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
-->
<template>
  <main
    class="manufacturing-page ladle-page"
    :class="{ 'is-dark': theme.isDark }"
  >
    <C_FormSearch
      class="manufacturing-search"
      v-model="query"
      aria-label="钢包查询"
      :form-item-list="LADLE_SEARCH"
      :config="{
        layout: 'grid',
        columns: 4,
        fieldMinWidth: 215,
        labelPlacement: 'left',
        labelWidth: 96,
        foldThreshold: 4,
        requireValue: false,
        searchOnReset: true,
      }"
      @search="applied = $event"
    />

    <section
      class="manufacturing-panel"
      aria-labelledby="ladle-heading"
    >
      <C_ActionBar
        class="manufacturing-toolbar"
        :actions="actions"
        :config="{ size: 'small', wrap: true }"
      />
      <h2
        id="ladle-heading"
        class="manufacturing-heading"
        >生产器具管理列表</h2
      >
      <div class="manufacturing-grid">
        <MachTable
          ref="tableRef"
          :preset="['list', 'manufacturing-paged']"
          :column-defs="LADLE_COLUMNS"
          :row-data="rows"
          row-selection="multiple"
        />
      </div>
    </section>

    <C_FormModal
      :editor="editor"
      :options="LADLE_EDITOR_FIELDS"
      :config="{
        layout: 'grid',
        labelWidth: 100,
        validateOnChange: true,
        grid: { cols: 3, minItemWidth: 248, xGap: 12 },
      }"
      :width="1020"
      create-text="确定"
      save-text="确定"
    />
  </main>
</template>

<script setup lang="ts">
  import '@agile-team/mach-table-vue/styles.css'
  import '@/assets/data/production-sales-icons'
  import { MachTable, useMachTable } from '@agile-team/mach-table-vue'
  import { defineActions } from '@robot-admin/naive-ui-components/C_ActionBar'
  import { useComponentFeedback } from '@robot-admin/naive-ui-components/config'
  import { useFormModalEditor } from '@robot-admin/naive-ui-components/workflows'
  import { s_themeStore } from '@/stores/theme'
  import {
    LADLE_COLUMNS,
    LADLE_SEARCH,
    LADLE_EDITOR_FIELDS,
    blankLadle,
    matchesLadle,
    prepareLadle,
    seedLadles,
    type Ladle,
  } from './data'

  defineOptions({ name: 'ManufacturingLadle' })

  const theme = s_themeStore()
  const message = useComponentFeedback()
  const records = ref(seedLadles())
  const query = ref(blankLadle())
  const applied = ref({ ...query.value })
  const rows = computed(() =>
    records.value.filter(row => matchesLadle(row, applied.value))
  )
  const {
    ref: tableRef,
    api,
    selectedRows,
  } = useMachTable<Ladle>({
    selection: true,
  })
  const { editor, open } = useFormModalEditor(async (draft: Ladle) => {
    const row = await prepareLadle(draft, records.value)
    records.value = [row, ...records.value.filter(item => item.id !== row.id)]
    message.success('钢包记录已保存')
  })

  const actions = defineActions([
    {
      key: 'create',
      onClick: () =>
        open(blankLadle(query.value.factory), '新增钢包', 'create'),
    },
    {
      key: 'edit',
      label: '修改',
      disabled: () => selectedRows.value.length !== 1,
      onClick: () => {
        if (selectedRows.value.length === 1)
          open(selectedRows.value[0], '修改钢包')
      },
    },
    {
      key: 'delete',
      disabled: () => selectedRows.value.length === 0,
      onClick: remove,
    },
  ])

  /** 确认删除所选记录，完成后清除选择。 */
  async function remove() {
    const ids = new Set(selectedRows.value.map(row => row.id))
    if (!ids.size) return
    const confirmed = await message.confirm({
      type: 'error',
      title: '删除钢包记录',
      content: `确定删除选中的 ${ids.size} 条钢包记录吗？`,
      positiveText: '删除',
    })
    if (!confirmed) return

    const remaining = records.value.filter(row => !ids.has(row.id))
    if (remaining.length === records.value.length) return
    records.value = remaining
    api.value?.selection.clear()
    message.success('选中记录已删除')
  }
</script>

<style lang="scss" scoped>
  @use './index.scss';
</style>
