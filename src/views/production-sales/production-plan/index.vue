<!--
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-10-29
 * @FilePath: /Robot_Admin/src/views/production-sales/production-plan/index.vue
 * @Description: 智能排产 — 产线树、排产台账、炉次明细与产能协同
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
-->
<template>
  <main
    class="ps-page plan-page"
    data-testid="production-plan"
  >
    <C_Density density="compact">
      <header class="business-page-heading">
        <div>
          <p class="business-page-heading__eyebrow">业务实战 / 生产中心</p>
          <div class="business-page-heading__title">
            <h1>智能排产</h1>
            <NTag
              size="small"
              :bordered="false"
              round
              type="info"
              >本地数据</NTag
            >
          </div>
          <p>按产线编排炉次，核对班次负荷后批量下达。</p>
        </div>
        <div class="business-page-heading__actions">
          <C_ActionBar
            :actions="headingActions"
            :config="{ size: 'small', wrap: true }"
          />
        </div>
      </header>
      <dl class="ps-metrics">
        <div
          v-for="metric in metrics"
          :key="metric.label"
        >
          <dt>{{ metric.label }}</dt>
          <dd
            >{{ metric.value }}<small>{{ metric.unit }}</small></dd
          >
        </div>
      </dl>
      <C_FormSearch
        ref="ledgerSearch"
        class="ps-search"
        v-model="query"
        :form-item-list="PLAN_FIELDS"
        :config="searchConfig"
      >
        <template #actions>
          <C_DataPicker
            v-bind="pickerBindings"
            require-selection
            title="进阶查询 · 定位计划"
          >
            <template #trigger="{ open, disabled }">
              <NButton
                size="small"
                :disabled="disabled"
                @click="open"
              >
                <template #icon>
                  <C_Icon
                    name="mdi:filter-outline"
                    size="1em"
                    aria-hidden="true"
                  />
                </template>
                进阶查询
              </NButton>
            </template>
            <template #query="{ initialValues, submit }">
              <C_FormSearch
                class="plan-picker-query"
                :model-value="initialValues ?? pickerInitial"
                :form-item-list="PLAN_PICKER_FIELDS"
                :config="PLAN_PICKER_SEARCH"
                :bordered="false"
                @search="submit"
              />
            </template>
          </C_DataPicker>
        </template>
      </C_FormSearch>
      <div class="plan-workspace">
        <aside
          class="ps-panel plan-resources"
          aria-label="产线资源"
          ><header class="ps-panel-heading"
            ><h2>生产资源</h2><span>钢后 · 连铸</span></header
          >
          <C_Tree
            v-model:selected-keys="selectedLines"
            v-model:expanded-keys="expandedLines"
            :data="LINE_TREE"
            :tree-props="lineTreeProps"
            :show-toolbar="false"
            density="compact"
          />
          <div class="plan-shift"
            ><span class="plan-live-dot"></span><strong>白班调度</strong
            ><p>2026-10-29 · 08:00 — 20:00</p
            ><div><span>调度员</span><b>调度员01</b></div
            ><div><span>计划窗口</span><b>未来 24 小时</b></div></div
          >
        </aside>
        <div class="plan-main">
          <section
            class="ps-panel"
            aria-label="排产计划台账"
            ><header class="ps-panel-heading"
              ><h2
                >排产计划台账
                <span class="plan-scope">
                  {{ lineLabel }}
                  <template v-if="readyToRelease">
                    · {{ readyToRelease }} 项可下达</template
                  >
                </span></h2
              ><span
                >{{ displayedCount }} 项 · 已选
                {{ selectedPlans.length }} 项</span
              ></header
            >
            <div class="ps-toolbar plan-ledger-toolbar">
              <C_ActionBar :actions="ledgerActions" />
              <section
                class="plan-picker-tools"
                aria-label="生产计划选择"
              >
                <C_DataPicker
                  v-bind="pickerBindings"
                  :popup="{ width: 560, maxHeight: 280 }"
                  placeholder="输入计划号或客户，快速定位"
                  title="快捷计划定位"
                  presentation="popover"
                  commit-on-select
                />
                <C_DataPicker
                  v-model="batchPlanValue"
                  :source="batchPlanSource"
                  :columns="PLAN_PICKER_COLUMNS"
                  :max-selection="20"
                  title="批量核对计划编号"
                  multiple
                  batch-paste
                >
                  <template #trigger="{ open, disabled }">
                    <NButton
                      size="small"
                      :disabled="disabled"
                      @click="open"
                    >
                      <template #icon>
                        <C_Icon
                          name="mdi:clipboard-list-outline"
                          size="1em"
                          aria-hidden="true"
                        />
                      </template>
                      批量核对计划
                    </NButton>
                  </template>
                </C_DataPicker>
                <span
                  class="plan-batch-hint"
                  role="status"
                  >{{ batchHint }}</span
                >
              </section>
            </div>
            <div
              class="ps-grid plan-main-grid"
              :class="{
                'plan-main-grid--short': shortLedger,
                'plan-main-grid--empty': !displayedCount,
              }"
            >
              <MachTable
                :ref="table.ref"
                v-bind="grid.bindings.value"
                :row-data="visibleRows"
                :column-defs="planColumns"
                :dom-layout="shortLedger ? 'autoHeight' : 'normal'"
                :locale="ledgerLocale"
                :row-style-rules="rowStyles"
              />
            </div>
            <div
              v-if="!displayedCount && lineHasPlans"
              class="plan-empty-action"
            >
              <NButton
                size="small"
                secondary
                @click="clearLedgerFilters"
              >
                <template #icon>
                  <C_Icon
                    name="mdi:restore"
                    size="1em"
                    aria-hidden="true"
                  />
                </template>
                清除台账筛选
              </NButton>
            </div>
            <p
              v-if="displayedCount"
              class="ps-footnote"
              >悬停或聚焦计划量、炉数、状态表头可查看口径。点击行联动炉次，蓝色计划号查看详情。淡黄色表示已下达。未筛选时可拖动待下达计划的顺序。</p
            >
          </section>
          <section
            class="ps-panel"
            aria-label="计划协同详情"
            ><header class="ps-panel-heading"
              ><h2>{{
                currentPlan ? `${currentPlan.planNo} · 计划协同` : '计划协同'
              }}</h2
              ><span v-if="currentPlan"
                >{{ currentPlan.grade }} / {{ currentPlan.section }} mm</span
              ></header
            >
            <NTabs
              v-model:value="tab"
              type="line"
              size="small"
              class="plan-tabs"
              ><NTab name="heats">炉次编排</NTab
              ><NTab name="capacity">产能负荷</NTab></NTabs
            >
            <div
              v-if="tab === 'heats' && currentPlan"
              class="plan-heat-context"
            >
              <div class="plan-heat-meta">
                <NTag
                  size="small"
                  :bordered="false"
                  :type="PLAN_STATES[currentPlan.status].type"
                >
                  {{ PLAN_STATES[currentPlan.status].label }}
                </NTag>
                <span>{{ currentPlan.cast }} 浇次</span>
                <span>{{ currentPlan.customer }}</span>
                <span
                  >{{ currentPlan.heats }} 炉 /
                  {{ formatWeight(currentPlan.weight) }} t</span
                >
                <span
                  v-if="locatedOutsideLedger"
                  class="plan-located"
                  >已定位 · 台账未显示</span
                >
              </div>
              <NSpace :size="12">
                <NButton
                  size="small"
                  text
                  @click="openDetail(currentPlan)"
                >
                  <template #icon>
                    <C_Icon
                      name="mdi:eye-outline"
                      size="1em"
                      aria-hidden="true"
                    />
                  </template>
                  查看计划详情
                </NButton>
                <RouterLink
                  v-if="actualTarget"
                  v-slot="{ href, navigate }"
                  :to="actualTarget"
                  custom
                >
                  <NButton
                    tag="a"
                    :href="href"
                    type="primary"
                    size="small"
                    text
                    @click="navigate"
                  >
                    <template #icon>
                      <C_Icon
                        name="mdi:arrow-right"
                        size="1em"
                        aria-hidden="true"
                      />
                    </template>
                    查看同炉实绩
                  </NButton>
                </RouterLink>
              </NSpace>
            </div>
            <div
              v-if="tab === 'heats' && currentPlan"
              class="ps-grid"
              ><MachTable
                v-bind="PLAN_HEAT_GRID"
                :row-data="heatRows"
                :column-defs="HEAT_COLUMNS"
            /></div>
            <NEmpty
              v-else-if="tab === 'heats'"
              class="plan-detail-empty"
              size="small"
              description="暂无可关联的炉次编排"
            />
            <div
              v-else
              class="plan-capacity"
              ><div
                v-for="load in loads"
                :key="load.line"
                ><header
                  ><strong>{{ load.label }}</strong
                  ><span>{{ load.plans }} 项计划</span></header
                ><NProgress
                  type="line"
                  :percentage="Math.min(load.rate, 100)"
                  :show-indicator="false"
                  :height="8"
                  :status="load.indicator.status"
                /><div class="plan-capacity-amount">
                  <span
                    >{{ formatWeight(load.weight) }} /
                    {{ formatWeight(load.capacity) }} t</span
                  >
                  <strong>{{ load.rate }}%</strong>
                </div>
                <footer>
                  <span>{{ load.indicator.label }}</span>
                  <NButton
                    size="small"
                    text
                    @click="focusLine(load.line)"
                  >
                    <template #icon>
                      <C_Icon
                        name="mdi:arrow-right"
                        size="1em"
                        aria-hidden="true"
                      />
                    </template>
                    查看产线计划
                  </NButton>
                </footer>
              </div></div
            >
          </section>
        </div>
      </div>
      <p
        role="status"
        class="ps-status-line"
        >{{ notice }}</p
      >
      <C_FormModal
        :editor="editor"
        :options="PLAN_EDIT_FIELDS"
        :config="{
          density: 'compact',
          layout: 'grid',
          grid: { cols: 2, minItemWidth: 250, xGap: 16 },
          labelWidth: 100,
          validateOnChange: true,
        }"
        :mask-closable="false"
        create-text="保存计划"
      />
      <NModal
        v-model:show="confirmation.visible"
        preset="dialog"
        :type="confirmation.prompt?.type"
        :title="confirmation.prompt?.title"
        :content="confirmation.prompt?.content"
      >
        <template #action>
          <NButton
            size="small"
            ghost
            @click="confirmation.visible = false"
          >
            <template #icon>
              <C_Icon
                name="mdi:close"
                size="1em"
                aria-hidden="true"
              />
            </template>
            取消
          </NButton>
          <NButton
            v-if="confirmation.prompt"
            size="small"
            :type="confirmation.prompt.type"
            @click="confirmation.confirm"
          >
            <template #icon>
              <C_Icon
                :name="confirmation.prompt.icon"
                size="1em"
                aria-hidden="true"
              />
            </template>
            {{ confirmation.prompt.positiveText }}
          </NButton>
        </template>
      </NModal>
      <NModal
        preset="card"
        size="small"
        :bordered="false"
        class="ps-detail-modal"
        style="--ps-detail-width: 1200px"
        v-model:show="detailVisible"
        title="生产计划详情"
      >
        <C_Descriptions
          class="plan-detail-summary ps-detail-summary"
          :data="detailPlan"
          :fields="PLAN_DESCRIPTIONS"
          density="compact"
        >
          <template #value="{ field, record, text }">
            <NTag
              v-if="field.key === 'status'"
              :type="PLAN_STATES[record.status].type"
              :bordered="false"
              size="small"
              round
            >
              {{ text }}
            </NTag>
            <span v-else>{{ text ?? '—' }}</span>
          </template>
        </C_Descriptions>
        <section class="plan-detail-heats">
          <h3>炉次编排</h3>
          <MachTable
            v-bind="PLAN_HEAT_GRID"
            :row-data="detailHeatRows"
            :column-defs="detailHeatColumns"
            column-layout="fit"
            grid-aria-label="炉次编排"
          />
        </section>
        <template #footer>
          <C_ActionBar
            :actions="[
              {
                key: 'close',
                label: '关闭详情',
                onClick: () => (detailVisible = false),
              },
            ]"
            :config="{ size: 'small', align: 'right' }"
          />
        </template>
      </NModal>
    </C_Density>
  </main>
</template>
<script setup lang="ts">
  import '@/styles/detail-layout.scss'
  import '@/assets/data/production-sales-icons'
  import '@agile-team/mach-table-vue/styles.css'
  import '@robot-admin/naive-ui-components/C_DataPicker/style.css'
  import { MachTable, type RowStyleRule } from '@agile-team/mach-table-vue'
  import { useMachTableController } from '@agile-team/mach-table-vue/workflows'
  import { defineActions } from '@robot-admin/naive-ui-components/C_ActionBar'
  import type { FormSearchExpose } from '@robot-admin/naive-ui-components/C_FormSearch'

  import { SCHEDULED_HEAT_NO } from '../production-actual/data'
  import {
    calculateCapacityLoads,
    canReorderProductionPlan,
    createBatchPlanSource,
    createDetailHeatColumns,
    createHeatSchedule,
    createPlanColumns,
    createPlanPickerQuery,
    createPlanPickerSource,
    createProductionPlans,
    emptyPlanQuery,
    filterProductionPlans,
    formatWeight,
    HEAT_COLUMNS,
    LINE_TREE,
    PLAN_DESCRIPTIONS,
    PLAN_EDIT_FIELDS,
    PLAN_FIELDS,
    PLAN_GRID,
    PLAN_HEAT_GRID,
    PLAN_PICKER_COLUMNS,
    PLAN_PICKER_FIELDS,
    PLAN_PICKER_SEARCH,
    PLAN_SEARCH,
    PLAN_STATES,
    summarizePlans,
    type PlanQuery,
    type ProductionPlan,
  } from './data'
  import { usePlanOperations } from './usePlanOperations'

  defineOptions({ name: 'ProductionPlanWorkbench' })

  const route = useRoute()
  const { copyText } = useCopy()
  const lineTreeProps = { animated: false }
  const rows = ref(createProductionPlans())
  const ledgerSearch = ref<FormSearchExpose<PlanQuery> | null>(null)
  const query = ref(emptyPlanQuery())
  const applied = ref({ ...query.value })
  const selectedLines = ref<Array<string | number>>(['all'])
  const expandedLines = ref<Array<string | number>>(['all'])
  const currentId = ref(rows.value[0]?.id ?? '')
  const locatedId = ref<string>()
  const tab = ref('heats')
  const notice = ref('先选择计划查看炉次；待下达计划可勾选后批量下达。')
  const metrics = computed(() => summarizePlans(rows.value))
  const loads = computed(() => calculateCapacityLoads(rows.value))

  const line = computed(() => String(selectedLines.value[0] ?? 'all'))
  const lineLabel = computed(
    () =>
      LINE_TREE[0].children.find(item => item.id === line.value)?.name ??
      '全部产线'
  )
  const lineHasPlans = computed(() =>
    rows.value.some(row => line.value === 'all' || row.line === line.value)
  )

  const columnMatchIds = shallowRef<ReadonlySet<string>>()
  const firstDisplayedId = ref<string>()
  const reorderEnabled = computed(
    () =>
      line.value === 'all' &&
      !Object.values(applied.value).some(Boolean) &&
      !columnMatchIds.value
  )
  const grid = useMachTableController<ProductionPlan>({
    config: {
      ...PLAN_GRID,
      rowDragPolicy: {
        canDrag: ({ node }) => {
          if (!reorderEnabled.value) return '清除筛选后可调整排产顺序'
          return node.data?.status === 'draft' || '仅待下达计划允许调整顺序'
        },
        canDrop: ({ node, targetNode }) =>
          canReorderProductionPlan(node.data, targetNode?.data),
      },
      /** 点击行联动炉次，勾选框负责批量操作。 */
      onRowClicked({ rowNode }) {
        if (!rowNode.data) return
        locatedId.value = undefined
        currentId.value = rowNode.data.id
      },
      /** 当前计划离开结果集时，详情跟随排序后的首行。表头筛选仍覆盖全部分页。 */
      onModelUpdated({ api }) {
        firstDisplayedId.value = api.rows.getAt(0)?.data?.id
        if (!api.filtering.isPresent()) {
          columnMatchIds.value = undefined
          return
        }
        const matches = new Set<string>()
        api.rows.forEachDisplayed(node => {
          if (node.data) matches.add(node.data.id)
        })
        columnMatchIds.value = matches
      },
      /** 只在 MachTable 实际应用拖拽后更新计划顺序。 */
      onRowDragEnd({ applied: reordered, api, rowNode }) {
        if (!reordered) return
        const ordered: ProductionPlan[] = []
        api.rows.forEach(node => {
          if (node.data) ordered.push(node.data)
        })
        rows.value = ordered
        notice.value = `已调整 ${rowNode.data?.planNo} 的本地排产顺序。`
      },
    },
  })
  const { table } = grid
  const visibleRows = computed(() =>
    filterProductionPlans(rows.value, applied.value, line.value)
  )
  const filteredRows = computed(() => {
    const matches = columnMatchIds.value
    return matches
      ? visibleRows.value.filter(row => matches.has(row.id))
      : visibleRows.value
  })
  const selectedPlans = computed(() => {
    const matches = columnMatchIds.value
    const selected = grid.selectedRows.value
    return matches ? selected.filter(row => matches.has(row.id)) : selected
  })
  const locatedPlan = computed(() =>
    rows.value.find(row => row.id === locatedId.value)
  )
  const currentPlan = computed(
    () =>
      locatedPlan.value ??
      filteredRows.value.find(row => row.id === currentId.value) ??
      filteredRows.value.find(row => row.id === firstDisplayedId.value) ??
      filteredRows.value[0]
  )
  const locatedOutsideLedger = computed(
    () =>
      !!locatedPlan.value &&
      !filteredRows.value.some(row => row.id === locatedId.value)
  )
  const displayedCount = computed(() => filteredRows.value.length)
  const shortLedger = computed(
    () => displayedCount.value > 0 && displayedCount.value <= 3
  )
  const rowStyles = computed<readonly RowStyleRule<ProductionPlan>[]>(() => {
    const id = currentPlan.value?.id
    return [
      {
        when: ({ data }) => data.id === id,
        backgroundColor: 'var(--mach-row-selected-bg)',
      },
      { when: ({ data }) => data.status === 'issued', tone: 'warning' },
    ]
  })

  const {
    editor,
    confirmation,
    createPlan,
    editPlan,
    copyPlan,
    removePlan,
    releaseSelected,
    withdraw,
    readyToRelease,
    canWithdraw,
  } = usePlanOperations({ rows, currentId, line, selectedPlans, notice })
  const headingActions = defineActions([
    {
      key: 'capacity',
      label: '查看产能负荷',
      icon: 'mdi:chart-bar',
      onClick: showCapacity,
    },
    {
      key: 'release',
      label: '下达选中计划',
      type: 'primary',
      icon: 'mdi:send-outline',
      disabled: () => !readyToRelease.value,
      onClick: releaseSelected,
    },
  ])
  const ledgerActions = defineActions([
    { key: 'create', label: '新增计划', onClick: createPlan },
    {
      key: 'withdraw',
      label: '撤销下达',
      icon: 'mdi:undo-variant',
      disabled: () => !canWithdraw.value,
      onClick: withdraw,
    },
  ])

  const detailVisible = ref(false)
  const detailPlan = shallowRef<ProductionPlan | null>(null)
  const heatRows = computed(() =>
    currentPlan.value ? createHeatSchedule(currentPlan.value) : []
  )
  const detailHeatRows = computed(() =>
    detailPlan.value ? createHeatSchedule(detailPlan.value) : []
  )
  const detailHeatColumns = createDetailHeatColumns(copyText)
  const planColumns = createPlanColumns({
    openDetail,
    editPlan,
    removePlan,
    copyPlan,
  })
  const ledgerLocale = computed(() =>
    lineHasPlans.value
      ? { emptyRows: '没有符合条件的计划', emptyRowsHint: '清除筛选可恢复台账' }
      : {
          emptyRows: '当前产线暂无排产计划',
          emptyRowsHint: '新增计划后可继续编排炉次',
        }
  )
  const actualTarget = computed(() => {
    if (
      currentPlan.value?.status === 'draft' ||
      !heatRows.value.some(heat => heat.heatNo === SCHEDULED_HEAT_NO)
    )
      return undefined
    const prefix = route?.path.startsWith('/preview/') ? '/preview' : ''
    return {
      path: `${prefix}/production-sales/production-actual`,
      query: { heat: SCHEDULED_HEAT_NO },
    }
  })

  const searchConfig = { ...PLAN_SEARCH, onSearch: applyPlanQuery }
  const pickerInitial = computed(() => createPlanPickerQuery(line.value))
  const pickerBindings = computed(() => ({
    source: createPlanPickerSource(rows.value, pickerInitial.value),
    initialValues: pickerInitial.value,
    columns: PLAN_PICKER_COLUMNS,
    pageSize: 6,
    onSelect: locatePlan,
  }))
  const batchPlanValue = ref<string[]>([])
  const batchPlanSource = computed(() => createBatchPlanSource(rows.value))
  const batchHint = computed(() => {
    const numbers = new Map(rows.value.map(row => [row.id, row.planNo]))
    const labels = batchPlanValue.value
      .map(id => numbers.get(id))
      .filter(label => label !== undefined)
    if (labels.length)
      return `已核对 ${labels.length} 项 · ${labels.join('、')}`
    const example = rows.value[0]?.planNo
    return example
      ? `可复制计划号 ${example}，支持按行粘贴。`
      : '可在批量选择中按行粘贴计划号。'
  })

  watch(line, resetLedgerSelection)
  watch(currentId, id => {
    if (locatedId.value && locatedId.value !== id) locatedId.value = undefined
    revealPlan(id)
  })

  /** 刷新排产条件后回到第一页，清除上一次定位与勾选。 */
  function resetLedgerSelection() {
    locatedId.value = undefined
    grid.commands.clearSelection()
    table.api.value?.pagination.setPage(1)
  }

  /** 使用提交快照，输入中的条件不影响当前台账。 */
  function applyPlanQuery(values: PlanQuery) {
    applied.value = { ...values, keyword: values.keyword.trim() }
    resetLedgerSelection()
  }

  /** 同时清除表头筛选和搜索条件。 */
  function clearLedgerFilters() {
    table.api.value?.filtering.clear()
    ledgerSearch.value?.cleanFn()
    notice.value = `已清除筛选，显示${lineLabel.value}的计划。`
  }

  /** 点击行就近滚动，选择器定位允许表格切页。 */
  function revealPlan(id: string) {
    void nextTick(() => {
      if (id !== currentId.value) return
      grid.editing.reveal(id, {
        position: locatedId.value === id ? 'middle' : 'nearest',
        positionOnPageChange: 'middle',
      })
    })
  }

  /** 定位只切换炉次视图，保留原来的台账筛选。 */
  function locatePlan([plan]: ProductionPlan[]) {
    if (!plan) return
    const alreadyCurrent = currentId.value === plan.id
    locatedId.value = plan.id
    currentId.value = plan.id
    tab.value = 'heats'
    grid.commands.clearSelection()
    if (alreadyCurrent) revealPlan(plan.id)
    notice.value = locatedOutsideLedger.value
      ? `已打开 ${plan.planNo} 的炉次。当前台账筛选隐藏了该计划。`
      : `已定位 ${plan.planNo}，可在下方查看炉次。`
  }

  /** 打开只读快照，保持台账当前行。 */
  function openDetail(plan: ProductionPlan) {
    detailPlan.value = { ...plan }
    detailVisible.value = true
  }

  /** 切到产能页签，保留当前产线。 */
  function showCapacity() {
    tab.value = 'capacity'
  }

  /** 从产能下钻到指定产线的炉次。 */
  function focusLine(id: string) {
    selectedLines.value = [id]
    clearLedgerFilters()
    tab.value = 'heats'
  }
</script>
<style lang="scss" scoped>
  @use './index.scss';
</style>
