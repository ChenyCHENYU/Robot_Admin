<!--
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-03 12:00:00
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2026-12-03 12:00:00
 * @FilePath: \Robot_Admin\src\views\production-sales\replica-demo\components\ReplicaTablePanel\index.vue
 * @Description: 复刻分栏面板的标题、操作栏和滚动边界
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
-->
<template>
  <section
    class="replica-panel"
    :aria-labelledby="headingId"
  >
    <C_ActionBar
      v-if="actions?.length"
      class="replica-toolbar"
      :actions="actions"
      :config="REPLICA_TOOLBAR"
    />
    <h2 class="replica-heading">
      <span :id="headingId">{{ title }}</span>
      <small v-if="subtitle">{{ subtitle }}</small>
    </h2>
    <slot name="context" />
    <div class="replica-grid">
      <slot />
    </div>
    <slot name="footer" />
  </section>
</template>

<script setup lang="ts">
  import { useId } from 'vue'
  import type { ActionItem } from '@robot-admin/naive-ui-components/C_ActionBar'
  import { REPLICA_TOOLBAR } from '../../presentation'

  defineOptions({ name: 'ReplicaTablePanel' })

  defineProps<{ title: string; subtitle?: string; actions?: ActionItem[] }>()
  const headingId = useId()
</script>

<style lang="scss" scoped>
  @use './index.scss';
</style>
