<!--
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-10-29
 * @FilePath: \Robot_Admin\src\views\production-sales\production-actual\index.vue
 * @Description: 炉次实绩工作台 — 炉次切换、密集表单、成分对标与过程时间线
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
-->
<template>
  <main
    ref="container"
    class="ps-page actual-page"
    data-testid="production-actual"
  >
    <C_Density density="compact">
      <header class="business-page-heading">
        <div>
          <p class="business-page-heading__eyebrow">产销业务 / 生产中心</p>
          <div class="business-page-heading__title">
            <h1>炉次实绩记录</h1>
            <NTag
              size="small"
              :bordered="false"
              round
              type="info"
              >本地数据</NTag
            >
          </div>
          <p>按炉次录入实绩，核对成分偏差并完成复核追溯。</p>
        </div>
        <div class="business-page-heading__actions">
          <NTag
            :type="entry.dirty ? 'warning' : 'success'"
            size="small"
            :bordered="false"
            >{{ entry.dirty ? '有未保存实绩' : '已保存' }}</NTag
          >
          <C_ActionBar
            v-if="!trace.visible"
            :actions="entryActions"
            :config="{ size: 'small', wrap: true }"
          />
        </div>
      </header>
      <div class="ps-panel ps-toolbar"
        ><C_ActionBar
          :actions="review.reviewActions"
          :config="{ size: 'small' }"
        /><NSpace :size="8">
          <NButton
            size="small"
            :type="trace.visible ? 'primary' : 'default'"
            :aria-pressed="trace.visible"
            @click="trace.visible = !trace.visible"
            ><template #icon
              ><C_Icon
                name="mdi:chart-timeline-variant"
                size="1em"
                aria-hidden="true" /></template
            >工序追踪</NButton
          ><NButton
            size="small"
            :disabled="!comparison.previous"
            @click="comparison.visible = true"
            ><template #icon
              ><C_Icon
                name="mdi:history"
                size="1em"
                aria-hidden="true" /></template
            >上一炉参考</NButton
          >
        </NSpace></div
      >
      <div class="actual-workspace">
        <aside class="actual-sidebar">
          <section class="ps-panel"
            ><header class="ps-panel-heading"
              ><h2>当班炉次</h2><span>{{ heats.items.length }} 炉</span></header
            ><C_RecordList
              class="actual-heat-list"
              :items="heats.items"
              :item-key="heats.key"
              :item-view="heats.describe"
              :model-value="heats.current.id"
              aria-label="当班炉次列表"
              selectable
              @update:model-value="heats.select"
            />
            ></section
          >
          <div
            v-show="!trace.visible"
            class="ps-panel actual-section-nav"
            ><C_SectionNav
              :items="entry.sections"
              v-model="entry.activeSection"
              aria-label="实绩分区导航"
              @select="entry.navigate"
          /></div>
        </aside>
        <div class="actual-main">
          <section class="actual-context ps-panel"
            ><div
              ><span class="actual-context__label">当前炉次</span
              ><h2>{{ heats.current.no }}</h2
              ><p
                >{{ heats.current.furnace }} · {{ heats.current.grade }} · 连铸
                1 号机</p
              ></div
            ><dl
              ><div
                ><dt>出钢量</dt
                ><dd>{{ entry.model.output ?? '—' }}<small>t</small></dd></div
              ><div
                ><dt>出钢温度</dt
                ><dd
                  >{{ entry.model.temperature ?? '—' }}<small>℃</small></dd
                ></div
              ><div
                ><dt>成分偏差</dt
                ><dd
                  :class="{
                    'is-warning': chemistry.deviations.length > 0,
                  }"
                  >{{ chemistry.deviations.length }}<small>项待复核</small></dd
                ></div
              ></dl
            ></section
          >
          <section
            v-for="(group, index) in entry.groups"
            v-show="!trace.visible"
            :key="group.key"
            :data-section="group.key"
            class="ps-panel actual-form-section"
            :aria-label="group.title"
            tabindex="-1"
          >
            <header class="ps-panel-heading"
              ><h2
                ><span class="actual-section-index">0{{ index + 1 }}</span
                >{{ group.title }}</h2
              ><span>{{ group.caption }}</span></header
            >
            <C_Form
              class="ps-form"
              :ref="instance => entry.setForm(group.key, instance)"
              v-model="entry.model"
              :options="group.fields"
              :config="entry.config"
            />
            <template v-if="group.key === 'chemistry'">
              <div class="actual-comparison-heading">
                <h3>关联实绩对照</h3>
                <p>{{ comparison.caption }}</p>
              </div>
              <div class="actual-comparisons">
                <article
                  v-for="section in comparison.data.groups"
                  :key="section.key"
                  class="actual-comparison-card"
                  :data-comparison="section.key"
                  :aria-label="`${section.title}实绩对照`"
                >
                  <header>
                    <h4>{{ section.title }}</h4>
                    <span>{{ section.rows.length }} 项</span>
                  </header>
                  <div class="actual-comparison-table">
                    <MachTable
                      preset="detail"
                      row-key="id"
                      :row-data="section.rows"
                      :column-defs="comparison.summaryColumns"
                    />
                  </div>
                </article>
              </div>
              <div class="actual-chemistry-toolbar">
                <div>
                  <h3>内控标准核对</h3>
                  <p
                    >已检测 {{ chemistry.total - chemistry.pendingCount }} /
                    {{ chemistry.total }} 项 ·
                    {{ chemistry.deviations.length }} 项偏差</p
                  >
                </div>
                <NButton
                  size="small"
                  :type="chemistry.onlyDeviations ? 'primary' : 'default'"
                  :aria-pressed="chemistry.onlyDeviations"
                  @click="chemistry.onlyDeviations = !chemistry.onlyDeviations"
                  ><template #icon
                    ><C_Icon
                      :name="
                        chemistry.onlyDeviations
                          ? 'mdi:restore'
                          : 'mdi:filter-outline'
                      "
                      size="1em"
                      aria-hidden="true" /></template
                  >{{
                    chemistry.onlyDeviations ? '显示全部项目' : '仅看成分偏差'
                  }}</NButton
                >
              </div>
              <div class="ps-grid actual-chemistry-grid">
                <MachTable
                  row-key="id"
                  dom-layout="autoHeight"
                  :max-body-height="330"
                  :pagination="false"
                  :row-data="chemistry.rows"
                  :locale="chemistry.locale"
                  :column-defs="chemistry.columns"
                  :row-style-rules="chemistry.rowStyles"
                />
              </div>
            </template>
          </section>
          <section
            v-if="trace.visible"
            class="ps-panel"
            aria-label="工序轨迹"
            ><header class="ps-panel-heading"
              ><h2>工序轨迹</h2
              ><span>本地过程记录 · {{ heats.current.no }}</span></header
            ><ProcessTrace
              :heat="heats.current"
              @navigate="entry.navigate"
            />
          </section>
          <section
            v-if="trace.visible"
            class="ps-panel"
            aria-label="上下游关系"
          >
            <header class="ps-panel-heading">
              <h2>上下游关系</h2>
              <span>演示样本 · {{ heats.current.no }}</span>
            </header>
            <C_RelationshipExplorer
              class="actual-relations"
              v-model="trace.record"
              :nodes="trace.nodes"
              :edges="trace.edges"
              trace-from="heat"
            />
          </section>
        </div>
      </div>
      <p
        role="status"
        class="ps-status-line"
        >{{ entry.notice }}</p
      >
      <C_FormModal
        :editor="review.reviewEditor"
        :options="review.fields"
        :config="{
          density: 'compact',
          layout: 'grid',
          grid: { cols: 2, minItemWidth: 250, xGap: 16 },
          labelWidth: 100,
          validateOnChange: true,
        }"
        :mask-closable="false"
        create-text="提交复核"
      />
      <NModal
        preset="card"
        size="small"
        :bordered="false"
        class="ps-detail-modal"
        style="--ps-detail-width: 860px"
        v-model:show="review.historyVisible"
        title="炉次复核记录"
      >
        <div class="ps-detail-sections">
          <section
            class="ps-detail-section"
            aria-labelledby="actual-review-summary"
          >
            <h3 id="actual-review-summary">复核概况</h3>
            <C_Descriptions
              :data="review.historyDetails"
              :fields="REVIEW_HISTORY_FIELDS"
              :columns="1"
              density="compact"
            />
          </section>
          <section
            class="ps-detail-section ps-detail-section--progress"
            aria-labelledby="actual-review-history"
          >
            <h3 id="actual-review-history">复核追溯</h3>
            <C_Timeline
              v-if="review.historyItems.length"
              :items="review.historyItems"
              size="small"
            />
            <NEmpty
              v-else
              description="当前炉次暂无本地复核记录"
            />
          </section>
        </div>
        <template #footer>
          <C_ActionBar
            :actions="[
              {
                key: 'close',
                label: '关闭记录',
                onClick: () => (review.historyVisible = false),
              },
            ]"
            :config="{ size: 'small', align: 'right' }"
          />
        </template>
      </NModal>
      <NModal
        preset="card"
        size="small"
        :bordered="false"
        class="ps-detail-modal"
        style="--ps-detail-width: 900px"
        v-model:show="comparison.visible"
        title="上一炉实绩参考"
      >
        <NAlert
          type="info"
          :show-icon="false"
          >参考
          {{ comparison.previous?.no }}
          的已保存值；核对后请录入当前炉次的真实测量。</NAlert
        >
        <div class="actual-reference-grid"
          ><MachTable
            preset="detail"
            row-key="id"
            :row-data="comparison.data.rows"
            :column-defs="comparison.columns"
        /></div>
        <template #footer>
          <C_ActionBar
            :actions="[
              {
                key: 'close',
                label: '关闭参考',
                onClick: () => (comparison.visible = false),
              },
            ]"
            :config="{ size: 'small' }"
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
  import { REVIEW_HISTORY_FIELDS } from './operations'
  import { useProductionActual } from './useProductionActual'

  import ProcessTrace from './components/ProcessTrace/index.vue'

  defineOptions({ name: 'ProductionActualWorkbench' })
  const { heats, entry, chemistry, comparison, review, trace } =
    useProductionActual()

  const entryActions = defineActions([
    {
      key: 'restore',
      label: '恢复记录',
      icon: 'mdi:restore',
      disabled: () => entry.saving || review.locked,
      onClick: entry.restore,
    },
    {
      key: 'save',
      label: '保存实绩',
      icon: 'mdi:content-save-outline',
      disabled: () => review.locked,
      loading: () => entry.saving,
      onClick: entry.save,
    },
  ])
</script>
<style lang="scss" scoped>
  @use './index.scss';
</style>
