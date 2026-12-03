<!--
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-02 16:18:00
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2026-12-02 16:18:00
 * @FilePath: \Robot_Admin\src\views\production-sales\replica-demo\material-source\index.vue
 * @Description: ID料源定义演示页面
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
-->
<template>
  <main
    class="replica-page material-source-page"
    :class="{ 'is-dark': theme.isDark }"
  >
    <ReferenceLedger :definition="MATERIAL_SOURCE" />
  </main>
</template>

<script setup lang="ts">
  import { s_themeStore } from '@/stores/theme'
  import ReferenceLedger from '../components/ReferenceLedger/index.vue'
  import { MATERIAL_SOURCE } from './data'

  defineOptions({ name: 'ReplicaMaterialSource' })

  const theme = s_themeStore()
</script>

<style lang="scss" scoped>
  @use './index.scss';
</style>
