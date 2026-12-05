<!--
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-11-12
 * @FilePath: \Robot_Admin\src\views\production-sales\production-matrix\index.vue
 * @Description: 酸洗检测矩阵：日期班次、复合结果录入与检测报表
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
-->
<template>
  <main
    class="ps-page matrix-page"
    :class="{ 'matrix-page--preview': isPreview }"
    data-testid="production-matrix"
  >
    <C_Density density="compact">
      <header class="business-page-heading">
        <div>
          <p class="business-page-heading__eyebrow">产销业务 / 质量中心</p>
          <div class="business-page-heading__title">
            <h1>酸洗检测矩阵</h1>
            <NTag
              size="small"
              :bordered="false"
              round
              type="info"
              >本地业务演示</NTag
            >
          </div>
          <p>按槽位与班次连续记录检测结果，核对内控范围并追溯取样时间。</p>
        </div>
        <div class="business-page-heading__actions">
          <NTag
            size="small"
            :bordered="false"
            :type="view.dirty ? 'warning' : 'success'"
            >{{ view.dirty ? '有未保存记录' : '已保存' }}</NTag
          >
          <C_ActionBar
            :actions="recordActions"
            :config="toolbarConfig"
          />
        </div>
      </header>
      <dl class="ps-metrics matrix-metrics">
        <div
          ><dt>检测范围</dt
          ><dd>{{ view.days }}<small>天 · 每天 3 班</small></dd></div
        >
        <div
          ><dt>已取样</dt
          ><dd
            >{{ view.statistics.sampled
            }}<small>/ {{ view.statistics.total }} 项</small></dd
          ></div
        >
        <div
          ><dt>待取样</dt
          ><dd
            >{{ view.statistics.total - view.statistics.sampled
            }}<small>项</small></dd
          ></div
        >
        <div :class="{ 'has-warning': view.statistics.warning > 0 }"
          ><dt>超出内控</dt
          ><dd>{{ view.statistics.warning }}<small>项 · 请复核</small></dd></div
        >
      </dl>
      <section
        class="ps-panel matrix-panel"
        aria-label="检测矩阵工作区"
      >
        <header class="ps-panel-heading"
          ><h2
            >槽液检测记录
            <NTag
              size="small"
              :bordered="false"
              type="info"
              >酸洗一线</NTag
            ></h2
          ><span
            >结果 / 取样时间 · {{ view.slots[0]?.date }} 至
            {{ view.slots.at(-1)?.date }}</span
          ></header
        >
        <div class="matrix-toolbar">
          <div class="matrix-toolbar__group"
            ><span class="matrix-field-label">检测周期</span
            ><NSelect
              :value="view.days"
              :options="RANGE_OPTIONS"
              size="small"
              class="matrix-period"
              aria-label="检测周期"
              @update:value="view.changeDays"
            />
            <C_ActionBar
              :actions="historyActions"
              :config="toolbarConfig"
            />
          </div>
          <C_ActionBar
            :actions="inspectionActions"
            :config="toolbarConfig"
          />
        </div>
        <div
          class="matrix-grid"
          data-testid="matrix-grid"
          ><MachTable
            v-bind="view.grid"
            :row-data="view.rows"
            :column-defs="view.columns"
            :header-tooltips="view.headerTooltips"
            grid-aria-label="酸洗槽检测结果与取样时间矩阵"
        /></div>
        <footer class="matrix-help"
          ><div
            ><span class="matrix-legend-dot"></span>正常
            <span class="matrix-legend-dot is-warning"></span>超出内控
            <span class="matrix-legend-dot is-empty"></span>未取样</div
          ><span
            >双击录入 · Tab 切换结果与时间 · Esc 取消 · 粘贴格式：52.50 @
            08:30</span
          ></footer
        >
      </section>
      <NModal
        v-model:show="view.report.visible"
        preset="card"
        title="检测报表"
        size="small"
        :bordered="false"
        :style="{
          width: 'min(1120px, calc(100vw - 32px))',
          maxHeight: 'calc(100dvh - 48px)',
        }"
        class="matrix-report-modal"
      >
        <p class="matrix-report-context"
          >{{ view.days }} 天 · {{ view.report.rows.length }} 条记录 ·
          包含未取样项，数值与取样时间分别列示</p
        >
        <div class="matrix-report-grid"
          ><MachTable
            preset="detail"
            :pagination="{ ...TABLE_PAGINATION, pageSize: 20 }"
            :row-data="view.report.rows"
            :column-defs="REPORT_COLUMNS"
            :row-height="30"
            grid-aria-label="检测报表明细"
        /></div>
        <template #footer>
          <C_ActionBar
            :actions="reportActions"
            :config="{ size: 'small', align: 'right', wrap: true }"
          />
        </template>
      </NModal>
    </C_Density>
  </main>
</template>
<script setup lang="ts">
  import '@agile-team/mach-table-vue/styles.css'
  import { defineActions } from '@robot-admin/naive-ui-components/C_ActionBar'
  import { MachTable } from '@agile-team/mach-table-vue'
  import { TABLE_PAGINATION } from '@/config/table-pagination'
  import { RANGE_OPTIONS, REPORT_COLUMNS, useProductionMatrix } from './data'

  defineOptions({ name: 'ProductionMatrixWorkbench' })
  const route = useRoute()
  const isPreview = computed(() => route.path.startsWith('/preview/'))
  const view = proxyRefs(useProductionMatrix())

  const toolbarConfig = { size: 'small', wrap: true } as const
  const recordActions = defineActions([
    {
      key: 'restore',
      label: '恢复记录',
      icon: 'mdi:restore',
      disabled: () => !view.dirty,
      onClick: view.restore,
    },
    {
      key: 'save',
      label: '保存检测',
      icon: 'mdi:content-save-outline',
      onClick: view.save,
    },
  ])
  const historyActions = defineActions([
    {
      key: 'undo',
      label: '撤销',
      icon: 'mdi:undo-variant',
      disabled: () => !view.canUndo,
      onClick: view.undo,
    },
    {
      key: 'redo',
      label: '重做',
      icon: 'mdi:redo',
      disabled: () => !view.canRedo,
      onClick: view.redo,
    },
  ])
  const inspectionActions = defineActions([
    {
      key: 'copy',
      label: '复制选区',
      icon: 'mdi:content-copy',
      onClick: view.copy,
    },
    {
      key: 'report',
      label: '检测报表',
      icon: 'mdi:clipboard-list-outline',
      onClick: view.report.open,
    },
  ])
  const reportActions = defineActions([
    {
      key: 'close',
      label: '关闭',
      icon: 'mdi:close',
      onClick: () => {
        view.report.visible = false
      },
    },
    {
      key: 'print',
      label: '打印',
      icon: 'mdi:printer',
      onClick: view.report.print,
    },
    {
      key: 'export-csv',
      label: '导出 CSV',
      icon: 'mdi:download',
      onClick: view.report.exportCsv,
    },
    {
      key: 'export-xlsx',
      label: '导出 Excel',
      icon: 'mdi:download',
      type: 'primary',
      loading: () => view.report.exporting,
      onClick: view.report.exportXlsx,
    },
  ])
</script>
<style lang="scss" scoped>
  @use './index.scss';
</style>
