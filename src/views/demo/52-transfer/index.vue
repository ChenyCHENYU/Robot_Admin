<!--
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-10-06
 * @FilePath: \Robot_Admin\src\views\demo\52-transfer\index.vue
 * @Description: 分配工作空间，实时选择、预览与本地确认
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
-->
<template>
  <div class="assignment-workspace">
    <header class="assignment-heading">
      <div
        ><span class="eyebrow">ASSIGNMENT / C_TRANSFER</span
        ><h1>分配工作空间</h1
        ><p>从候选范围到最终组合，每一次选择都清晰可见。</p></div
      >
      <span class="demo-badge">本地交互演示</span>
    </header>
    <div class="assignment-layout">
      <aside class="assignment-context">
        <span class="eyebrow">01 / 选择场景</span>
        <button
          v-for="(scene, key) in TRANSFER_SCENES"
          :key="key"
          type="button"
          :class="{ active: activeScene === key }"
          :aria-pressed="activeScene === key"
          @click="activeScene = key"
        >
          <C_Icon
            :name="scene.icon"
            :size="21"
          /><span>{{ scene.label }}</span
          ><span class="i-mdi:chevron-right" />
        </button>
        <div class="subject"
          ><span>当前分配对象</span><strong>{{ current.subject }}</strong
          ><p>{{ current.description }}</p></div
        >
        <div class="assignment-options"
          ><label
            ><span>列表搜索</span
            ><NSwitch
              v-model:value="filterable"
              size="small" /></label
          ><label
            ><span>批量选择</span
            ><NSwitch
              v-model:value="showSelectAll"
              size="small" /></label
          ><label
            ><span>列表密度</span
            ><NSelect
              v-model:value="size"
              :options="sizes"
              size="small" /></label
        ></div>
      </aside>
      <section class="assignment-editor">
        <header
          ><div
            ><span class="eyebrow">02 / 编辑范围</span
            ><h2>{{ current.label }}</h2></div
          ><span class="selection-count"
            ><b>{{ currentSelected.length }}</b> /
            {{ current.data.length }} 已选择</span
          ></header
        >
        <C_Transfer
          v-model="currentSelected"
          :data="current.data"
          :titles="current.titles"
          :filterable="filterable"
          :filter-method="
            activeScene === 'permission' ? undefined : filterAssignmentItems
          "
          :columns="
            activeScene === 'permission' ? PERMISSION_COLUMNS : undefined
          "
          :group-by="activeScene === 'permission' ? permissionPath : undefined"
          :show-select-all="showSelectAll"
          :size="size"
          :filter-placeholder="
            activeScene === 'permission'
              ? '搜索权限、说明或分组'
              : '搜索名称或描述'
          "
          target-empty-text="从左侧选择要分配的项目"
        />
        <footer
          ><span
            ><span
              class="status-dot"
              :class="{ changed }"
            />{{ changed ? '选择已变更，等待确认' : '选择结果已确认' }}</span
          ><div
            ><NButton
              :disabled="!changed"
              @click="reset"
              >撤销修改</NButton
            ><NButton
              type="primary"
              :disabled="!changed"
              @click="confirm"
              >确认选择</NButton
            ></div
          ></footer
        >
      </section>
      <aside class="assignment-preview">
        <span class="eyebrow">03 / 结果预览</span><h2>当前组合</h2
        ><p>移动项目后实时更新</p>
        <div class="selection-meter"
          ><span
            :style="{
              width: `${(currentSelected.length / current.data.length) * 100}%`,
            }"
        /></div>
        <ul v-if="selectedItems.length"
          ><li
            v-for="item in selectedItems"
            :key="item.key"
            ><C_Icon :name="item.icon || 'mdi:check'" /><span
              >{{ item.label }}<small>{{ item.description }}</small></span
            ><span class="i-mdi:check" /></li
        ></ul>
        <p
          v-else
          class="empty"
          >尚未选择项目</p
        >
        <div class="assignment-note"
          ><span class="i-mdi:information-outline" /><p
            >这里演示选择与确认流程。结果保存在当前页面，不会更改真实角色、依赖或团队。</p
          ></div
        >
      </aside>
    </div>
  </div>
</template>
<script setup lang="ts">
  import { addCollection } from '@iconify/vue'
  import {
    PERMISSION_COLUMNS,
    TRANSFER_SCENES,
    filterAssignmentItems,
    permissionPath,
    type AssignmentItem,
    type TransferScene,
  } from './data'
  defineOptions({ name: 'Demo52Transfer' })
  addCollection(__TRANSFER_ICONS__)
  const activeScene = ref<TransferScene>('permission')
  const filterable = ref(true)
  const showSelectAll = ref(true)
  const size = ref<'small' | 'medium' | 'large'>('medium')
  const sizes = [
    { label: '紧凑', value: 'small' },
    { label: '舒适', value: 'medium' },
    { label: '宽松', value: 'large' },
  ]
  const initialSelection = () =>
    Object.fromEntries(
      Object.entries(TRANSFER_SCENES).map(([key, scene]) => [
        key,
        [...scene.defaults],
      ])
    ) as Record<TransferScene, string[]>
  const selectedMap = ref(initialSelection())
  const confirmedMap = ref(initialSelection())
  const current = computed(() => TRANSFER_SCENES[activeScene.value])
  const currentSelected = computed({
    get: () => selectedMap.value[activeScene.value],
    set: value => {
      selectedMap.value[activeScene.value] = value
    },
  })
  const selectedItems = computed(() => {
    const itemsByKey = new Map<string, AssignmentItem>(
      current.value.data.map(item => [item.key, item])
    )
    return currentSelected.value.flatMap(key => itemsByKey.get(key) ?? [])
  })
  const changed = computed(() => {
    const draft = [...currentSelected.value].sort()
    const confirmed = [...confirmedMap.value[activeScene.value]].sort()
    return (
      draft.length !== confirmed.length ||
      draft.some((key, index) => key !== confirmed[index])
    )
  })
  /** 撤销尚未确认的选择。 */
  const reset = () => {
    currentSelected.value = [...confirmedMap.value[activeScene.value]]
  }
  /** 确认当前页面的选择快照。 */
  const confirm = () => {
    confirmedMap.value[activeScene.value] = [...currentSelected.value]
  }
</script>
<style lang="scss" scoped>
  @use './index.scss';
</style>
