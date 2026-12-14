<!--
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-10-29
 * @FilePath: \Robot_Admin\src\views\production-sales\shipping\index.vue
 * @Description: 发运协同 — C_Table 任务池、MachTable 库存与车辆配载
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
-->
<template>
  <main
    class="ps-page shipping-page"
    data-testid="shipping-workbench"
  >
    <C_Density density="compact">
      <header class="business-page-heading">
        <div>
          <p class="business-page-heading__eyebrow">产销业务 / 销售物流</p>
          <div class="business-page-heading__title">
            <h1>发运协同指挥台</h1>
            <NTag
              size="small"
              :bordered="false"
              round
              type="info"
              >本地数据</NTag
            >
          </div>
          <p>核对放行库存、配载重量与车辆载重，再生成装车单。</p>
        </div>
        <div class="business-page-heading__actions">
          <NButton
            size="small"
            :aria-expanded="viewsVisible"
            aria-controls="shipping-views"
            @click="viewsVisible = !viewsVisible"
          >
            <template #icon
              ><C_Icon
                name="mdi:clipboard-list-outline"
                size="1em"
                aria-hidden="true"
            /></template>
            看板与排班</NButton
          >
          <C_ActionBar
            :actions="headingActions"
            :config="{ size: 'small', wrap: true }"
          />
        </div>
      </header>
      <div
        class="shipping-stages"
        aria-label="发运阶段"
        ><button
          type="button"
          :class="{ 'is-active': view.search.stage === null }"
          :aria-pressed="view.search.stage === null"
          @click="view.search.filterStage(null)"
          ><span
            ><C_Icon
              name="mdi:clipboard-list-outline"
              size="1em"
              aria-hidden="true"
            />01 · 全部任务</span
          ><strong>{{ view.tasks.allRows.length }}<small>笔</small></strong
          ><p>当前任务池</p></button
        ><button
          v-for="(stage, index) in view.tasks.stages"
          :key="stage.key"
          type="button"
          :class="{ 'is-active': view.search.stage === stage.key }"
          :aria-pressed="view.search.stage === stage.key"
          @click="view.search.filterStage(stage.key)"
          ><span
            ><C_Icon
              :name="stage.icon"
              size="1em"
              aria-hidden="true"
            />0{{ index + 2 }} · {{ stage.label }}</span
          ><strong>{{ stage.count }}<small>笔</small></strong
          ><p>{{ STAGE_NOTES[stage.key] }}</p></button
        ></div
      >
      <C_FormSearch
        class="ps-search"
        v-model="view.search.query"
        :form-item-list="SHIPPING_FIELDS"
        :config="view.search.config"
      />
      <section
        v-if="viewsVisible"
        id="shipping-views"
        class="ps-panel shipping-views"
        aria-label="发运看板与排班"
      >
        <NSpace
          role="group"
          aria-label="切换发运视图"
          :size="8"
        >
          <NButton
            size="small"
            :type="shippingView === 'board' ? 'primary' : 'default'"
            :aria-pressed="shippingView === 'board'"
            @click="shippingView = 'board'"
          >
            <template #icon
              ><C_Icon
                name="mdi:clipboard-list-outline"
                size="1em"
                aria-hidden="true"
            /></template>
            发运看板</NButton
          >
          <NButton
            size="small"
            :type="shippingView === 'schedule' ? 'primary' : 'default'"
            :aria-pressed="shippingView === 'schedule'"
            @click="shippingView = 'schedule'"
          >
            <template #icon
              ><C_Icon
                name="mdi:history"
                size="1em"
                aria-hidden="true"
            /></template>
            装车排班</NButton
          >
        </NSpace>
        <template v-if="shippingView === 'board'">
          <p class="ps-footnote"
            >当前任务 {{ view.tasks.current?.no }} ·
            核对库存与车辆后，可在看板生成装车单或确认出厂。</p
          >
          <C_TaskBoard
            title="发运任务状态"
            :columns="view.board.columns"
            :tasks="view.board.tasks"
            :disabled="view.vehicle.busy"
            :can-move="view.board.canMove"
            draggable
            @move-request="view.board.move"
          >
            <template #card="{ task }">
              <NButton
                size="tiny"
                text
                :disabled="view.vehicle.busy"
                @click.stop="view.tasks.choose(task.key)"
              >
                <template #icon
                  ><C_Icon
                    name="mdi:clipboard-text-outline"
                    size="1em"
                    aria-hidden="true"
                /></template>
                {{ task.title }}</NButton
              >
              <span class="shipping-card-customer"
                >{{ task.shipment.customer }} ·
                {{ task.shipment.destination }}</span
              >
            </template>
          </C_TaskBoard>
        </template>
        <template v-else>
          <p class="ps-footnote">
            本地班次按北京时间显示。同一装车位的重叠预约会标记冲突，相邻时段可连续预约。选中预约可查看详情。
            <template
              v-if="view.tasks.allRows.length !== view.schedule.bookings.length"
              >{{
                view.tasks.allRows.length - view.schedule.bookings.length
              }}
              项装车窗口格式无效，未列入排班。</template
            >
          </p>
          <C_ResourceSchedule
            v-model="bookingKey"
            v-model:range="bookingRange"
            title="装车位预约"
            time-zone="Asia/Shanghai"
            :resources="view.schedule.resources"
            :bookings="view.schedule.bookings"
            navigation
          />
        </template>
      </section>
      <div class="shipping-workspace">
        <section
          class="ps-panel shipping-queue"
          aria-label="发运任务池"
          ><header class="ps-panel-heading"
            ><h2>当班发运任务池</h2
            ><span
              >{{ view.tasks.rows.length }} /
              {{ view.tasks.allRows.length }} 笔任务</span
            ></header
          ><div class="ps-toolbar"
            ><C_ActionBar :actions="view.tasks.actions" /></div
          ><C_Table
            :columns="view.tasks.columns"
            :data="view.tasks.rows"
            :active-row-key="view.tasks.currentId"
            :row-props="view.tasks.rowProps"
            :config="view.tasks.config"
            @pagination-change="view.tasks.syncPagination"
            @row-activate="row => view.tasks.choose(row.id)"
          >
            <template #empty>
              <NEmpty
                class="shipping-task-empty"
                size="small"
                :description="
                  view.tasks.allRows.length
                    ? '未找到匹配的发运任务'
                    : '暂无发运任务'
                "
              >
                <template
                  v-if="view.tasks.allRows.length"
                  #extra
                >
                  <NButton
                    size="small"
                    secondary
                    @click="view.search.clear"
                  >
                    <template #icon
                      ><C_Icon
                        name="mdi:restore"
                        size="1em"
                        aria-hidden="true"
                    /></template>
                    清除任务筛选</NButton
                  >
                </template>
              </NEmpty>
            </template> </C_Table
          ><p
            v-if="view.tasks.rows.length"
            class="ps-footnote"
            >点击行安排配载，蓝色单号查看详情；已出厂任务保留记录，便于交付追溯。</p
          ></section
        >
        <section
          v-if="view.tasks.current"
          class="ps-panel shipping-vehicle"
          aria-label="车辆安排"
          ><header class="ps-panel-heading"
            ><h2>车辆安排</h2
            ><NSpace :size="6"
              ><NButton
                size="tiny"
                :disabled="
                  view.tasks.current.status !== 'waiting' || view.vehicle.busy
                "
                @click="view.restoreVehicle"
              >
                <template #icon
                  ><C_Icon
                    name="mdi:restore"
                    size="1em"
                    aria-hidden="true"
                /></template>
                恢复车辆</NButton
              ><NTag
                :type="SHIPMENT_STATES[view.tasks.current.status].type"
                :bordered="false"
                size="small"
                >{{ SHIPMENT_STATES[view.tasks.current.status].label }}</NTag
              ></NSpace
            ></header
          ><div class="shipping-current"
            ><strong>{{ view.tasks.current.no }}</strong
            ><span
              >{{ view.tasks.current.customer }} →
              {{ view.tasks.current.destination }}</span
            ><b
              >{{ formatShippingWeight(view.tasks.current.weightKg) }}
              <small>t 计划发运</small></b
            ><p
              v-if="view.tasks.outsideFilter"
              class="shipping-context-note"
            >
              当前任务不在筛选结果中，车辆草稿仍保留。
            </p></div
          ><C_Form
            ref="form"
            v-model="view.vehicle.data"
            :options="VEHICLE_FIELDS"
            :config="view.vehicle.config"
            class="ps-form"
          /><div
            v-if="view.tasks.current.status === 'waiting'"
            class="shipping-load-check"
          >
            <strong>装车校核</strong>
            <dl>
              <div
                ><dt>放行库存</dt
                ><dd
                  >{{ formatShippingWeight(view.inventory.availableKg) }} t</dd
                ></div
              >
              <div
                ><dt>待配重量</dt
                ><dd
                  >{{
                    formatShippingWeight(view.inventory.unallocatedKg)
                  }}
                  t</dd
                ></div
              >
            </dl>
            <p
              v-if="view.inventory.missingKg"
              class="shipping-load-check__warning"
              data-testid="shipping-stock-gap"
            >
              放行库存不足，还缺
              {{ formatShippingWeight(view.inventory.missingKg) }} t
            </p>
            <p
              v-else-if="view.inventory.overloaded"
              class="shipping-load-check__warning"
            >
              已选库存超过车辆额定载重
            </p>
            <p
              v-else-if="view.inventory.excessKg"
              class="shipping-load-check__warning"
            >
              已选库存超出计划
              {{ formatShippingWeight(view.inventory.excessKg) }} t
            </p>
            <p v-else-if="view.inventory.unallocatedKg"
              >勾选库存后核对车辆载重</p
            >
            <p v-else>重量已匹配，核对车辆信息后可生成装车单</p>
            <p
              v-if="view.schedule.conflictingOrders.length"
              class="shipping-load-check__warning"
            >
              {{ view.vehicle.data.gate }} 货位与
              {{ view.schedule.conflictingOrders.join('、') }}
              的装车窗口重叠，请核对后再生成装车单。
            </p></div
          ><p
            v-else
            class="shipping-vehicle-note"
          >
            {{
              view.tasks.current.vehicle
                ? '装车单已建立，车辆资料用于交付追溯。'
                : '历史任务保留车牌，其他车辆资料未留存。'
            }}
          </p></section
        >
        <section
          v-if="view.tasks.current"
          class="ps-panel shipping-stock"
          aria-label="库存匹配"
          ><header class="ps-panel-heading"
            ><h2
              >{{ view.tasks.current.no }} ·
              {{
                view.tasks.current.status === 'waiting'
                  ? '库存匹配'
                  : '配载记录'
              }}</h2
            ><span
              >{{ view.tasks.current.grade }} /
              {{ view.tasks.current.destination }}</span
            ></header
          ><div class="ps-toolbar"
            ><NButton
              size="tiny"
              :disabled="
                !view.inventory.rows.length ||
                view.tasks.current.status !== 'waiting'
              "
              @click="view.inventory.recommend"
            >
              <template #icon
                ><C_Icon
                  name="mdi:playlist-check"
                  size="1em"
                  aria-hidden="true"
              /></template>
              推荐配载</NButton
            ><span v-if="view.tasks.current.status !== 'waiting'"
              >已配 {{ view.inventory.matchedCount }} 批 ·
              {{ formatShippingWeight(view.inventory.matchedKg) }} t</span
            ><span v-else-if="view.inventory.rows.length"
              >已选 {{ view.inventory.matchedCount }} 批 ·
              {{ formatShippingWeight(view.inventory.matchedKg) }} t / 计划
              {{ formatShippingWeight(view.tasks.current.weightKg) }}
              t</span
            ><span
              v-else
              data-testid="shipping-no-stock"
              >当前钢种暂无放行库存</span
            ></div
          ><div class="ps-grid shipping-stock-grid"
            ><MachTable
              :preset="['list', 'production-content']"
              :ref="view.inventory.grid.ref"
              :row-data="view.inventory.rows"
              :column-defs="view.inventory.columns"
              :locale="
                view.tasks.current.status === 'waiting'
                  ? STOCK_LOCALE
                  : LOAD_RECORD_LOCALE
              "
              :row-selection="
                view.tasks.current.status === 'waiting' ? 'multiple' : 'none'
              "
              :select-on-row-click="false" /></div
          ><p class="ps-footnote">{{
            view.tasks.current.status === 'waiting'
              ? '仅匹配当前单据的钢种与质量放行库存；配载数量一致后可生成装车单。'
              : '按生成装车单时记录的批次和重量显示。'
          }}</p></section
        >
      </div>
      <p
        role="status"
        class="ps-status-line"
        >{{ view.notice }}</p
      >
      <ShippingReport
        v-model:show="reportVisible"
        :rows="view.tasks.rows"
      />
      <C_FormModal
        :editor="view.tasks.editor"
        :options="SHIPMENT_EDIT_FIELDS"
        :config="{
          density: 'compact',
          layout: 'grid',
          grid: { cols: 2, minItemWidth: 250, xGap: 16 },
          labelWidth: 100,
          validateOnChange: true,
        }"
        :mask-closable="false"
        create-text="建立任务"
      />
      <NModal
        preset="card"
        size="small"
        :bordered="false"
        class="ps-detail-modal"
        style="--ps-detail-width: 920px"
        v-if="view.inspection.shipment"
        v-model:show="view.inspection.visible"
        title="发运单详情"
      >
        <div class="ps-detail-sections">
          <section
            class="ps-detail-section"
            aria-labelledby="shipping-detail-info"
          >
            <h3 id="shipping-detail-info">发运信息</h3>
            <C_Descriptions
              :data="view.inspection.details"
              :fields="SHIPMENT_DESCRIPTIONS"
              :columns="2"
              density="compact"
            >
              <template #value="{ field, record, text }">
                <NTag
                  v-if="field.key === 'status'"
                  :type="SHIPMENT_STATES[record.status].type"
                  size="small"
                  :bordered="false"
                  >{{ text }}</NTag
                >
                <span v-else>{{ text ?? '—' }}</span>
              </template>
            </C_Descriptions>
          </section>
          <section
            class="ps-detail-section ps-detail-section--progress"
            aria-labelledby="shipping-detail-progress"
          >
            <h3 id="shipping-detail-progress">交付进程</h3>
            <C_Timeline
              :items="shipmentTimeline(view.inspection.shipment.status)"
              size="small"
            />
          </section>
        </div>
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
    </C_Density>
  </main>
</template>
<script setup lang="ts">
  import '@/styles/detail-layout.scss'
  import '@/assets/data/production-sales-icons'
  import { defineActions } from '@robot-admin/naive-ui-components/C_ActionBar'
  import '@agile-team/mach-table-vue/styles.css'
  import { MachTable } from '@agile-team/mach-table-vue'
  import { SHIPMENT_EDIT_FIELDS } from './operations'
  import {
    formatShippingWeight,
    shipmentTimeline,
    SHIPMENT_DESCRIPTIONS,
    SHIPMENT_STATES,
    SHIPPING_FIELDS,
    VEHICLE_FIELDS,
    STAGE_NOTES,
    STOCK_LOCALE,
    LOAD_RECORD_LOCALE,
    SHIPPING_SHIFT,
  } from './data'
  import { useShippingWorkbench } from './useShippingWorkbench'

  import ShippingReport from './components/ShippingReport/index.vue'
  defineOptions({ name: 'ShippingCollaborationWorkbench' })
  const reportVisible = ref(false)
  const viewsVisible = ref(false)
  const shippingView = ref('board')
  const bookingKey = ref<string | null>(null)
  const bookingRange = ref(SHIPPING_SHIFT)
  const controller = useShippingWorkbench()
  const view = proxyRefs(controller)
  const { form } = controller

  const headingActions = defineActions([
    {
      key: 'report',
      label: '发运汇总',
      icon: 'mdi:chart-box-outline',
      onClick: () => {
        reportVisible.value = true
      },
    },
    {
      key: 'confirm',
      label: '确认出厂',
      icon: 'mdi:truck-check-outline',
      type: 'default',
      disabled: () => view.tasks.current?.status !== 'loading',
      onClick: view.depart,
    },
    {
      key: 'submit',
      label: '生成装车单',
      type: 'primary',
      icon: 'mdi:clipboard-text-outline',
      cooldownMs: 0, // 校验结束后可立即修正再提交，执行期间仍互斥。
      disabled: () =>
        view.tasks.current?.status !== 'waiting' ||
        view.inventory.missingKg > 0,
      onClick: view.vehicle.assign,
    },
  ])
</script>
<style lang="scss" scoped>
  @use './index.scss';
</style>
