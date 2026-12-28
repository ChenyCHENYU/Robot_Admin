<!--
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-02 16:18:00
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2026-12-02 18:08:38
 * @FilePath: \Robot_Admin\src\views\production-sales\manufacturing\base-master\index.vue
 * @Description: 物料档案演示页面
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
-->
<template>
  <main
    class="manufacturing-page base-master-page"
    :class="{ 'is-dark': theme.isDark }"
  >
    <C_Tabs
      class="reference-tabs"
      :items="MASTER_TABS"
    >
      <template #pane-material
        ><ReferenceLedger :definition="MATERIAL_MASTER"
      /></template>
      <template #pane-parameters>
        <C_Tabs
          class="parameter-tabs"
          :items="PARAMETER_TABS"
        >
          <template
            v-for="item in PARAMETER_TABS"
            :key="item.key"
            #[`pane-${item.key}`]
          >
            <ReferenceLedger :definition="item.definition" />
          </template>
        </C_Tabs>
      </template>
      <template #pane-ccp><ReferenceLedger :definition="CCP" /></template>
      <template #pane-downtime
        ><ReferenceLedger :definition="DOWNTIME_REASON"
      /></template>
    </C_Tabs>
  </main>
</template>

<script setup lang="ts">
  import { s_themeStore } from '@/stores/theme'
  import ReferenceLedger from '../components/ReferenceLedger/index.vue'
  import {
    CCP,
    DOWNTIME_REASON,
    MASTER_TABS,
    MATERIAL_MASTER,
    PARAMETER_TABS,
  } from './data'

  defineOptions({ name: 'ManufacturingBaseMaster' })

  const theme = s_themeStore()
</script>

<style lang="scss" scoped>
  @use './index.scss';
</style>
