<!--
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-02 16:18:00
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2026-12-02 18:08:38
 * @FilePath: \Robot_Admin\src\views\production-sales\manufacturing\smelting-time\index.vue
 * @Description: 工艺工时维护演示页面
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
-->
<template>
  <main
    class="manufacturing-page smelting-time-page"
    :class="{ 'is-dark': theme.isDark }"
  >
    <C_Tabs
      class="reference-tabs"
      :items="SMELTING_PANES"
    >
      <template
        v-for="item in SMELTING_PANES"
        :key="item.key"
        #[`pane-${item.key}`]
      >
        <ReferenceLedger :definition="item.definition" />
      </template>
    </C_Tabs>
  </main>
</template>

<script setup lang="ts">
  import { s_themeStore } from '@/stores/theme'
  import ReferenceLedger from '../components/ReferenceLedger/index.vue'
  import { SMELTING_PANES } from './data'

  defineOptions({ name: 'ManufacturingSmeltingTime' })

  const theme = s_themeStore()
</script>

<style lang="scss" scoped>
  @use './index.scss';
</style>
