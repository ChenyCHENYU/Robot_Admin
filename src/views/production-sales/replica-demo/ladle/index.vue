<!--
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-02 16:02:24
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2026-12-03 00:29:08
 * @FilePath: \Robot_Admin\src\views\production-sales\replica-demo\ladle\index.vue
 * @Description: 钢包管理查询、台账和维护弹窗
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
-->
<template>
  <main
    class="replica-page ladle-page"
    :class="{ 'is-dark': theme.isDark }"
  >
    <C_FormSearch
      class="replica-search"
      v-model="view.query"
      aria-label="钢包查询"
      :form-item-list="LADLE_SEARCH"
      :config="{ ...REPLICA_SEARCH, foldThreshold: 4 }"
      @search="view.search"
    />

    <section
      class="replica-panel"
      aria-labelledby="ladle-heading"
    >
      <C_ActionBar
        class="replica-toolbar"
        :actions="view.toolbar"
        :config="REPLICA_TOOLBAR"
      />
      <h2
        id="ladle-heading"
        class="replica-heading"
        >钢包管理列表</h2
      >
      <div class="replica-grid">
        <MachTable
          ref="tableRef"
          v-bind="REPLICA_GRID"
          :column-defs="LADLE_COLUMNS"
          :row-data="view.rows"
          :pagination="REPLICA_PAGINATION"
          :theme="theme.isDark ? 'dark' : 'light'"
          row-selection="multiple"
        />
      </div>
    </section>

    <C_FormModal
      :editor="editor"
      :options="LADLE_EDITOR_FIELDS"
      :config="REPLICA_EDITOR"
      :width="1020"
      create-text="确定"
      save-text="确定"
    />
  </main>
</template>

<script setup lang="ts">
  import { MachTable } from '@agile-team/mach-table-vue'
  import { s_themeStore } from '@/stores/theme'
  import {
    REPLICA_EDITOR,
    REPLICA_GRID,
    REPLICA_PAGINATION,
    REPLICA_SEARCH,
    REPLICA_TOOLBAR,
  } from '../presentation'
  import {
    LADLE_COLUMNS,
    LADLE_SEARCH,
    LADLE_EDITOR_FIELDS,
    useLadleDemo,
  } from './data'

  defineOptions({ name: 'ReplicaLadle' })

  const theme = s_themeStore()
  const { view, tableRef, editor } = useLadleDemo()
</script>

<style lang="scss" scoped>
  @use './index.scss';
</style>
