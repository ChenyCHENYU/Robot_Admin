<!--
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-11-12
 * @FilePath: \Robot_Admin\src\views\production-sales\remote-workbench\index.vue
 * @Description: 远程数据工作台：独立分页主从、字段方案与可恢复的本地异步接口
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
-->
<template>
  <main
    ref="container"
    class="ps-page remote-page"
    :class="{
      'remote-page--stacked': view.layout.stacked,
      'remote-page--preview': view.isPreview,
    }"
    data-testid="remote-workbench"
  >
    <header class="business-page-heading">
      <div>
        <p class="business-page-heading__eyebrow">业务实战 / 销售中心</p>
        <div class="business-page-heading__title">
          <h1>远程数据工作台</h1>
          <NTag
            size="small"
            :bordered="false"
            round
            type="info"
            >{{ view.remote ? '业务查询 · 只读' : '本地示例' }}</NTag
          >
        </div>
        <p>点击订单行查看明细，点击单号打开详情。</p>
      </div>
      <div class="business-page-heading__actions">
        <NPopover
          v-if="!view.remote"
          trigger="click"
          placement="bottom-end"
          :width="320"
        >
          <template #trigger
            ><NButton size="small">
              <template #icon
                ><C_Icon
                  name="mdi:alert-circle-outline"
                  size="1em"
                  aria-hidden="true"
              /></template>
              异常演练</NButton
            ></template
          >
          <section
            class="remote-exercises"
            aria-label="异常演练"
          >
            <strong>本地接口演练</strong
            ><p>只影响本页下一次指定查询，无真实业务写入。</p>
            <NButton
              size="small"
              @click="view.exercises.run('slow')"
              :disabled="!view.editor.order"
            >
              <template #icon
                ><C_Icon
                  name="mdi:history"
                  size="1em"
                  aria-hidden="true"
              /></template>
              慢速明细后切换订单</NButton
            >
            <NButton
              size="small"
              @click="view.exercises.run('orders')"
              :disabled="view.ledger.query.loading.value"
            >
              <template #icon
                ><C_Icon
                  name="mdi:alert-circle-outline"
                  size="1em"
                  aria-hidden="true"
              /></template>
              订单查询失败一次</NButton
            >
            <NButton
              size="small"
              @click="view.exercises.run('details')"
              :disabled="!view.editor.order || view.details.query.loading.value"
            >
              <template #icon
                ><C_Icon
                  name="mdi:alert-circle-outline"
                  size="1em"
                  aria-hidden="true"
              /></template>
              明细查询失败一次</NButton
            >
            <NButton
              size="small"
              @click="view.exercises.run('empty')"
              :disabled="!view.editor.order || view.details.query.loading.value"
            >
              <template #icon
                ><C_Icon
                  name="mdi:inbox-outline"
                  size="1em"
                  aria-hidden="true"
              /></template>
              返回空明细</NButton
            >
            <NButton
              size="small"
              @click="view.exercises.run('dictionary')"
              :disabled="view.dictionary.status.loading.value"
            >
              <template #icon
                ><C_Icon
                  name="mdi:book-open-variant-outline"
                  size="1em"
                  aria-hidden="true"
              /></template>
              状态字典失败一次</NButton
            >
          </section>
        </NPopover>
      </div>
    </header>
    <C_FormSearch
      class="ps-search"
      v-model="view.search.model"
      :form-item-list="view.search.fields"
      :config="view.search.config"
      :loading="view.ledger.query.loading.value"
    />
    <div
      v-if="
        view.dictionary.status.loading.value ||
        view.dictionary.urgent.loading.value ||
        view.dictionary.status.error.value
      "
      class="remote-dictionary"
      role="status"
      aria-live="polite"
    >
      <span v-if="view.dictionary.status.error.value"
        >状态字典暂不可用，保留已有翻译和原始值。</span
      ><span v-else>字典同步中 · 订单和明细可正常查看，翻译稍后自动补齐。</span>
      <NButton
        v-if="view.dictionary.status.error.value"
        text
        size="small"
        :loading="view.dictionary.status.loading.value"
        @click="view.dictionary.retry"
      >
        <template #icon
          ><C_Icon
            name="mdi:refresh"
            size="1em"
            aria-hidden="true"
        /></template>
        重载字典</NButton
      >
    </div>
    <div class="remote-workspace">
      <C_SplitPane
        class="remote-main-split"
        :direction="view.layout.stacked ? 'vertical' : 'horizontal'"
        :default-size="36"
        :min-first-size="view.layout.stacked ? 240 : 360"
        :min-second-size="view.layout.stacked ? 550 : 520"
        :gutter-size="10"
        aria-label="订单列表与单据协同分栏"
      >
        <template #first>
          <section
            class="ps-panel remote-orders"
            aria-label="远程订单列表"
          >
            <header class="ps-panel-heading">
              <div class="remote-panel-title">
                <h2>订单台账</h2>
                <span>{{ view.ledger.query.total.value }} 笔订单</span>
              </div>
              <NButton
                size="small"
                :loading="view.ledger.query.loading.value"
                @click="view.ledger.query.retry"
              >
                <template #icon
                  ><C_Icon
                    name="mdi:refresh"
                    size="1em"
                    aria-hidden="true"
                /></template>
                {{
                  view.ledger.query.error.value ? '重试订单' : '刷新订单'
                }}</NButton
              >
            </header>
            <div class="ps-grid remote-order-grid">
              <MachTable
                :ref="view.ledger.grid.ref"
                :preset="['list', 'production-remote']"
                v-bind="view.ledger.query.bindings.value"
                :column-defs="view.ledger.columns"
                :row-style-rules="view.ledger.rowStyles"
                @row-clicked="view.ledger.select"
              />
            </div>
          </section>
        </template>
        <template #second>
          <C_SplitPane
            class="remote-detail-stack"
            direction="vertical"
            :default-size="45"
            :min-first-size="220"
            :min-second-size="260"
            :gutter-size="10"
            aria-label="订单主档与商品明细分栏"
          >
            <template #first>
              <section
                class="ps-panel remote-document"
                aria-label="当前订单草稿"
              >
                <header class="ps-panel-heading"
                  ><h2 data-testid="remote-active-order">{{
                    view.editor.order?.orderNo ?? '选择一笔订单'
                  }}</h2
                  ><NTag
                    v-if="view.editor.order"
                    :type="view.editor.dirty ? 'warning' : 'success'"
                    size="small"
                    :bordered="false"
                    >{{ view.editor.dirty ? '未保存' : '已保存' }}</NTag
                  ></header
                >
                <template v-if="view.editor.order">
                  <div class="remote-document-body">
                    <p
                      v-if="view.ledger.currentOutsidePage"
                      class="remote-current-note"
                      role="status"
                      >当前单据不在本页查询结果中，仍保留右侧协同与草稿。</p
                    >
                    <div class="remote-document-context"
                      ><strong>{{ view.editor.order.customer }}</strong
                      ><span>交付日期 {{ view.editor.order.delivery }}</span
                      ><span
                        >订货量
                        {{ view.editor.order.weight.toFixed(3) }} t</span
                      ></div
                    >
                    <div class="remote-form"
                      ><C_Form
                        ref="form"
                        v-model="view.editor.draft"
                        :options="view.editor.fields"
                        :config="view.editor.config"
                    /></div>
                  </div>
                  <div
                    v-if="!view.remote"
                    class="remote-document-actions"
                  >
                    <C_ActionBar
                      :actions="draftActions"
                      :config="{ size: 'small', wrap: true }"
                    />
                  </div>
                </template>
                <div
                  v-else
                  class="remote-document-body remote-await"
                  >{{
                    view.ledger.query.loading.value
                      ? '正在查询订单…'
                      : '从左侧订单台账选择一笔订单'
                  }}</div
                >
              </section>
            </template>
            <template #second>
              <section
                class="ps-panel remote-lines"
                aria-label="远程商品明细"
              >
                <header class="ps-panel-heading remote-lines-heading">
                  <div class="remote-panel-title">
                    <h2>商品明细</h2>
                    <span aria-live="polite"
                      >{{ view.details.query.total.value }} 项 · 已选
                      {{ view.details.query.selectedKeys.value.length }}
                      项</span
                    >
                  </div>
                  <div class="remote-detail-tools">
                    <NSelect
                      v-model:value="view.details.variant"
                      :options="VARIANTS"
                      size="small"
                      :disabled="!view.editor.order"
                      aria-label="明细字段方案"
                    />
                    <NButton
                      size="small"
                      :loading="view.details.query.loading.value"
                      :disabled="!view.editor.order"
                      @click="view.details.query.retry"
                    >
                      <template #icon
                        ><C_Icon
                          name="mdi:refresh"
                          size="1em"
                          aria-hidden="true"
                      /></template>
                      {{
                        view.details.query.error.value ? '重试明细' : '刷新明细'
                      }}</NButton
                    >
                  </div>
                </header>
                <p
                  v-if="view.details.variant !== view.details.acceptedVariant"
                  class="remote-schema-note"
                  role="status"
                >
                  当前显示{{
                    view.details.acceptedVariant === 'quality'
                      ? '质量追溯'
                      : '交付明细'
                  }}
                </p>
                <div class="ps-grid remote-detail-grid"
                  ><MachTable
                    :ref="view.details.grid.ref"
                    :preset="[
                      'list',
                      'production-remote',
                      'compact-pagination',
                    ]"
                    v-bind="view.details.query.bindings.value"
                    :column-defs="view.details.columns"
                    row-selection="multiple"
                    :select-on-row-click="false"
                /></div>
              </section>
            </template>
          </C_SplitPane>
        </template>
      </C_SplitPane>
    </div>
    <NModal
      preset="card"
      size="small"
      :bordered="false"
      class="ps-detail-modal remote-order-modal"
      style="--ps-detail-width: 720px"
      v-model:show="view.inspection.visible"
      title="销售订单详情"
    >
      <C_Descriptions
        class="ps-detail-summary"
        :data="view.inspection.record"
        :fields="ORDER_DESCRIPTIONS"
        :columns="2"
        density="compact"
      />
      <template #footer>
        <C_ActionBar
          :actions="[
            {
              key: 'close',
              label: '关闭详情',
              onClick: () => (view.inspection.visible = false),
            },
          ]"
          :config="{ size: 'small', align: 'right' }"
        />
      </template>
    </NModal>
  </main>
</template>
<script setup lang="ts">
  import '@/styles/detail-layout.scss'
  import '@/assets/data/production-sales-icons'
  import '@agile-team/mach-table-vue/styles.css'
  import { defineActions } from '@robot-admin/naive-ui-components/C_ActionBar'
  import { VARIANTS, ORDER_DESCRIPTIONS } from './data'
  import { useRemoteWorkbench } from './useRemoteWorkbench'

  defineOptions({ name: 'RemoteOrderWorkbench' })
  const controller = useRemoteWorkbench()
  const view = proxyRefs(controller)
  const { container, form } = controller

  const draftDisabled = () => !view.editor.dirty || view.editor.busy
  const draftActions = defineActions([
    {
      key: 'restore',
      label: '恢复草稿',
      icon: 'mdi:restore',
      disabled: draftDisabled,
      onClick: view.editor.restore,
    },
    {
      key: 'save',
      label: '保存当前订单',
      icon: 'mdi:content-save-outline',
      disabled: draftDisabled,
      loading: () => view.editor.saving,
      onClick: view.editor.save,
    },
  ])
</script>
<style lang="scss" scoped>
  @use './index.scss';
</style>
