<!--
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-03 10:18:24
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2026-12-03 10:18:24
 * @FilePath: \\Robot_Admin\\src\\views\\production-sales\\components\\DetailDialog.vue
 * @Description: 产销工作区只读详情的统一尺寸、滚动和关闭入口
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
-->
<template>
  <NModal
    v-model:show="show"
    preset="card"
    size="small"
    :title="title"
    :bordered="false"
    :style="{
      width: `min(${width}px, calc(100vw - 32px))`,
      maxHeight: 'calc(100dvh - 48px)',
    }"
    v-bind="BUSINESS_DETAIL_DIALOG"
    class="ps-detail-modal"
  >
    <slot />
    <template #footer>
      <NButton
        size="small"
        :render-icon="actionIcons.close"
        @click="show = false"
      >
        {{ closeText }}
      </NButton>
    </template>
  </NModal>
</template>

<script setup lang="ts">
  import { actionIcons } from '../shared/actionIcons'
  import { BUSINESS_DETAIL_DIALOG } from '../shared/presentation'

  defineOptions({ name: 'ProductionDetailDialog' })
  const show = defineModel<boolean>('show', { required: true })
  withDefaults(
    defineProps<{ title: string; width: number; closeText?: string }>(),
    {
      closeText: '关闭详情',
    }
  )
</script>
