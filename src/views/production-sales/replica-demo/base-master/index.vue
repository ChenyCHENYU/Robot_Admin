<!--
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-02 16:18:00
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2026-12-02 18:08:38
 * @FilePath: \Robot_Admin\src\views\production-sales\replica-demo\base-master\index.vue
 * @Description: 基础资料维护演示页面
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
-->
<template>
  <main
    class="replica-page base-master-page"
    :class="{ 'is-dark': theme.isDark }"
  >
    <C_Tabs
      class="reference-tabs"
      :items="MASTER_TABS"
      type="line"
      size="small"
      display-directive="show:lazy"
    >
      <template #pane-material
        ><ReferenceLedger :definition="MATERIAL_MASTER"
      /></template>
      <template #pane-parameters>
        <C_Tabs
          class="parameter-tabs"
          :items="PARAMETER_TABS.items"
          type="line"
          size="small"
          display-directive="show:lazy"
        >
          <template #pane="{ item }">
            <ReferenceLedger :definition="PARAMETER_TABS.ledgers[item.key]" />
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

  defineOptions({ name: 'ReplicaBaseMaster' })

  const theme = s_themeStore()
</script>

<style lang="scss" scoped>
  @use './index.scss';
</style>
