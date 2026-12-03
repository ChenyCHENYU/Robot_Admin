<!--
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-02 16:18:00
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2026-12-02 18:08:38
 * @FilePath: \Robot_Admin\src\views\production-sales\replica-demo\smelting-time\index.vue
 * @Description: 冶炼时间维护演示页面
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
-->
<template>
  <main
    class="replica-page smelting-time-page"
    :class="{ 'is-dark': theme.isDark }"
  >
    <C_Tabs
      class="reference-tabs"
      :items="SMELTING_TABS.items"
      type="line"
      size="small"
      display-directive="show:lazy"
    >
      <template #pane="{ item }">
        <ReferenceLedger :definition="SMELTING_TABS.ledgers[item.key]" />
      </template>
    </C_Tabs>
  </main>
</template>

<script setup lang="ts">
  import { s_themeStore } from '@/stores/theme'
  import ReferenceLedger from '../components/ReferenceLedger/index.vue'
  import { SMELTING_TABS } from './data'

  defineOptions({ name: 'ReplicaSmeltingTime' })

  const theme = s_themeStore()
</script>

<style lang="scss" scoped>
  @use './index.scss';
</style>
