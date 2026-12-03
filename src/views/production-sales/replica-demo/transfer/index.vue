<!--
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-02 16:17:00
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2026-12-03 00:29:08
 * @FilePath: \Robot_Admin\src\views\production-sales\replica-demo\transfer\index.vue
 * @Description: 钢水转移的来源、物耗、分摊预览和履历
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
-->
<template>
  <main
    class="replica-page transfer-page"
    :class="{ 'is-dark': theme.isDark }"
  >
    <C_FormSearch
      class="replica-search"
      :model-value="initialQuery"
      aria-label="钢水转移查询"
      :form-item-list="TRANSFER_SEARCH"
      :config="{ ...REPLICA_SEARCH, onSearch: view.search }"
    />
    <C_Tabs
      class="transfer-tabs"
      :items="TRANSFER_TABS"
      type="line"
      size="small"
      display-directive="show:lazy"
    >
      <template #pane-allocation>
        <section class="replica-panel transfer-card">
          <h2 class="replica-heading"
            >可转移源炉次
            <small>来源为炼钢进程实绩；厂别、工序分别筛选</small></h2
          >
          <div class="transfer-source-grid">
            <MachTable
              v-bind="TRANSFER_GRID"
              :row-data="view.source.rows"
              :column-defs="SOURCE_COLUMNS"
              :pagination="REPLICA_PAGINATION"
              :theme="colorMode"
              :max-body-height="240"
              row-selection="single"
              select-on-row-click
              @row-clicked="view.source.select"
            >
              <template #empty
                ><NEmpty
                  class="transfer-empty"
                  size="small"
                  :show-icon="false"
                  description="暂无符合条件的源炉次，可调整条件后搜索"
              /></template>
            </MachTable>
          </div>
        </section>
        <div
          class="transfer-context transfer-current"
          :class="{ 'has-source': view.source.active }"
        >
          <span
            >当前源炉次 <b>{{ view.source.active?.heat ?? '未选择' }}</b></span
          >
          <span
            >厂别 <b>{{ view.source.active?.factory ?? '—' }}</b></span
          >
          <span
            >工序 <b>{{ view.source.active?.process ?? '—' }}</b></span
          >
          <span
            >出钢重量
            <b>{{
              view.source.active ? view.source.active.weight + ' t' : '—'
            }}</b></span
          >
        </div>
        <div class="transfer-source-actions">
          <span>钢水量与物耗在原实绩中调整；已转移时须先取消</span>
          <NButton
            size="small"
            type="warning"
            secondary
            :render-icon="actionIcons.pencilOutline"
            :disabled="view.source.active?.status !== '可转移'"
            @click="view.source.revise"
            >调整原实绩</NButton
          >
        </div>
        <div class="transfer-pair">
          <section class="replica-panel transfer-card">
            <header class="transfer-heading"><h2>当前有效物耗</h2></header>
            <div
              v-if="view.source.active"
              class="transfer-small-grid"
            >
              <MachTable
                v-bind="TRANSFER_GRID"
                :row-data="view.source.materials"
                :column-defs="MATERIAL_COLUMNS"
                :theme="colorMode"
                :max-body-height="180"
              />
            </div>
            <NEmpty
              v-else
              class="transfer-empty"
              size="small"
              :show-icon="false"
              description="选择源炉次后查看有效物耗"
            />
          </section>
          <section class="replica-panel transfer-card">
            <header class="transfer-heading">
              <h2>目标炉次</h2>
              <form
                class="transfer-filter"
                @submit.prevent="view.target.apply"
              >
                <label id="transfer-target-label">目标炉号</label>
                <NInput
                  v-model:value="view.target.search"
                  :input-props="{ 'aria-labelledby': 'transfer-target-label' }"
                  placeholder="按炉号筛选"
                  size="small"
                  clearable
                  @clear="view.target.apply"
                />
                <NButton
                  size="small"
                  attr-type="submit"
                  ><template #icon
                    ><C_Icon
                      name="mdi:magnify"
                      aria-hidden="true" /></template
                  >查询</NButton
                >
              </form>
            </header>
            <div
              v-if="view.source.active?.status === '可转移'"
              class="transfer-small-grid"
            >
              <MachTable
                :key="view.source.active.id"
                v-bind="TRANSFER_GRID"
                :row-data="view.target.rows"
                :column-defs="TARGET_COLUMNS"
                :advanced-filter-model="view.target.filter"
                :theme="colorMode"
                row-selection="multiple"
                :row-number="false"
                :max-body-height="180"
                @selection-changed="view.target.select"
              >
                <template #empty
                  ><NEmpty
                    class="transfer-empty"
                    size="small"
                    :show-icon="false"
                    :description="view.target.hint"
                /></template>
              </MachTable>
            </div>
            <NEmpty
              v-else
              class="transfer-empty"
              size="small"
              :show-icon="false"
              :description="view.target.hint"
            />
          </section>
        </div>
        <section class="replica-panel transfer-card">
          <header class="transfer-heading">
            <h2>物料分摊预览</h2>
            <small>双击或按 Enter 编辑物耗，未手调的炉次均摊剩余物耗</small>
            <NButton
              size="small"
              secondary
              :disabled="!view.allocation.manual || view.allocation.editing"
              :render-icon="actionIcons.restore"
              @click="view.allocation.restore"
              >恢复等额</NButton
            >
          </header>
          <div class="transfer-context">
            <span
              >来源物耗 <b>{{ view.source.active?.material ?? 0 }}</b> kg</span
            >
            <span
              >已分配 <b>{{ view.allocation.assigned }}</b> kg</span
            >
            <span aria-live="polite"
              >剩余 <b>{{ view.allocation.remaining }}</b> kg</span
            >
            <span
              v-if="view.allocation.error"
              class="transfer-allocation-error"
              role="status"
              >{{ view.allocation.error }}</span
            >
          </div>
          <div
            v-if="view.allocation.rows.length"
            class="transfer-preview-grid"
          >
            <MachTable
              v-bind="TRANSFER_GRID"
              :row-data="view.allocation.rows"
              :column-defs="ALLOCATION_COLUMNS"
              :theme="colorMode"
              :max-body-height="180"
              @cell-editing-started="view.allocation.editing = true"
              @cell-editing-stopped="view.allocation.editing = false"
              @cell-value-changed="view.allocation.edit"
            />
          </div>
          <NEmpty
            v-else
            class="transfer-empty"
            size="small"
            :show-icon="false"
            :description="view.allocation.hint"
          />
          <div class="transfer-submit">
            <small>修改仅保留在当前草稿，确认后生效</small>
            <NInput
              v-model:value="view.allocation.reason"
              :input-props="{ 'aria-label': '转移原因（选填）' }"
              placeholder="转移原因（选填）"
              :maxlength="100"
              size="small"
              clearable
            />
            <NButton
              size="small"
              type="primary"
              :disabled="!view.allocation.canConfirm"
              :render-icon="actionIcons.check"
              @click="view.allocation.confirm"
              >确认分摊</NButton
            >
          </div>
        </section>
      </template>
      <template #pane-history>
        <section class="replica-panel transfer-card">
          <header class="transfer-heading">
            <h2>钢水转移物料分摊履历</h2>
            <NButton
              size="small"
              :render-icon="actionIcons.restore"
              @click="view.history.refresh"
              >刷新</NButton
            >
          </header>
          <div class="transfer-history-grid">
            <MachTable
              v-bind="TRANSFER_GRID"
              :row-data="view.history.rows"
              :column-defs="HISTORY_COLUMNS"
              :pagination="REPLICA_PAGINATION"
              :theme="colorMode"
              :max-body-height="320"
              @row-clicked="view.history.select"
            >
              <template #empty
                ><NEmpty
                  class="transfer-empty"
                  size="small"
                  :show-icon="false"
                  description="当前查询范围内暂无转移履历"
              /></template>
            </MachTable>
          </div>
          <div class="replica-actions">
            <NButton
              size="small"
              type="warning"
              secondary
              :disabled="view.history.current?.status !== '已确认'"
              :render-icon="actionIcons.close"
              @click="view.history.openCancel"
              >取消选中转移</NButton
            >
          </div>
        </section>
      </template>
    </C_Tabs>
    <C_FormModal
      :editor="actualEditor"
      :options="ACTUAL_FIELDS"
      :config="REPLICA_COMPACT_EDITOR"
      :width="550"
      save-text="保存"
    />
    <NModal
      v-bind="BUSINESS_DIALOG_BUTTONS"
      v-model:show="view.history.cancellation.open"
      preset="dialog"
      title="取消钢水转移"
      aria-label="取消钢水转移"
      style="width: min(550px, calc(100vw - 32px))"
      positive-text="确定"
      negative-text="取消"
      @positive-click="view.history.cancel"
    >
      <NFormItem
        label="取消原因"
        required
      >
        <NInput
          v-model:value="view.history.cancellation.reason"
          :input-props="{ 'aria-label': '取消原因' }"
          placeholder="请输入取消原因"
          :maxlength="100"
        />
      </NFormItem>
    </NModal>
  </main>
</template>

<script setup lang="ts">
  import { MachTable } from '@agile-team/mach-table-vue'
  import { s_themeStore } from '@/stores/theme'
  import {
    actionIcons,
    BUSINESS_DIALOG_BUTTONS,
  } from '../../shared/actionIcons'
  import {
    REPLICA_COMPACT_EDITOR,
    REPLICA_PAGINATION,
    REPLICA_SEARCH,
  } from '../presentation'
  import {
    ACTUAL_FIELDS,
    ALLOCATION_COLUMNS,
    HISTORY_COLUMNS,
    MATERIAL_COLUMNS,
    TRANSFER_GRID,
    TRANSFER_SEARCH,
    TRANSFER_TABS,
    SOURCE_COLUMNS,
    TARGET_COLUMNS,
    useSteelTransfer,
  } from './data'

  defineOptions({ name: 'ReplicaSteelTransfer' })

  const theme = s_themeStore()
  const colorMode = computed(() => (theme.isDark ? 'dark' : 'light'))
  const { view, initialQuery, actualEditor } = useSteelTransfer()
</script>

<style lang="scss" scoped>
  @use './index.scss';
</style>
