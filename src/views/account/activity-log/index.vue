<!--
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-10-07
 * @FilePath: \Robot_Admin\src\views\account\activity-log\index.vue
 * @Description: activity-log 页面数据与统一表格配置
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
-->
<template>
  <div class="activity-log-page">
    <!-- 搜索栏 -->
    <NCard
      class="search-card"
      :bordered="true"
    >
      <C_FormSearch
        v-model="searchForm"
        :form-item-list="ACTIVITY_SEARCH_FIELDS"
        :bordered="false"
        :config="{
          layout: 'grid',
          density: 'compact',
          columns: 5,
          fieldMinWidth: 144,
          labelPlacement: 'top',
          searchOnReset: true,
          onSearch: resetPage,
        }"
      />
    </NCard>

    <!-- 统计概览 -->
    <NCard
      :bordered="true"
      :content-style="{ padding: '16px' }"
    >
      <div class="stats-bar">
        <div class="stat-card">
          <div class="stat-icon stat-total">
            <span class="i-mdi-format-list-bulleted" />
          </div>
          <div class="stat-content">
            <div class="stat-value">{{ stats.total }}</div>
            <div class="stat-label">总操作数</div>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon stat-success">
            <span class="i-mdi-check-circle-outline" />
          </div>
          <div class="stat-content">
            <div class="stat-value">{{ stats.success }}</div>
            <div class="stat-label">成功</div>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon stat-failed">
            <span class="i-mdi-close-circle-outline" />
          </div>
          <div class="stat-content">
            <div class="stat-value">{{ stats.failed }}</div>
            <div class="stat-label">失败</div>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon stat-today">
            <span class="i-mdi-calendar-today" />
          </div>
          <div class="stat-content">
            <div class="stat-value">{{ stats.today }}</div>
            <div class="stat-label">今日操作</div>
          </div>
        </div>
      </div>
    </NCard>

    <!-- 操作日志表格 -->
    <NCard
      class="table-card"
      :bordered="true"
    >
      <C_Table
        :columns="columns"
        :data="filteredRecords"
        :loading="recordsLoading"
        flex-height
        style="height: 100%"
        :config="{
          toolbar: { show: false },
          pagination,
          display: { bordered: false, striped: true, size: 'small' },
        }"
        @pagination-change="updatePagination"
      >
        <template #loading>
          <C_Loading label="正在加载操作记录" />
        </template>
      </C_Table>
    </NCard>
  </div>
</template>

<script setup lang="ts">
  import {
    MOCK_ACTIVITY_RECORDS,
    ACTIVITY_SEARCH_FIELDS,
    createColumns,
    activityDateBounds,
    type ActivitySearchForm,
  } from './data'
  import { getAccountActivityLogsApi } from '@/api/account'
  import { useLatestRequest } from '@/composables/useLatestRequest'
  import { isMockDataMode } from '@/config/dataMode'

  defineOptions({ name: 'AccountActivityLog' })
  const message = useMessage()

  const searchForm = ref<ActivitySearchForm>({
    keyword: '',
    actionType: null,
    result: null,
    dateRange: null,
  })

  // 表格列
  const columns = createColumns()

  // 本地排序、列筛选与分页由底层引擎一起处理整组数据，避免先切页再排序。
  const pagination = reactive({
    page: 1,
    pageSize: 10,
    showSizePicker: true,
    pageSizes: [10, 20, 50],
  })

  /** 查询重置和底层分页共用同一份页码和页大小。 */
  const updatePagination = (page: number, pageSize: number) => {
    pagination.page = page
    pagination.pageSize = pageSize
  }

  const allRecords = ref(isMockDataMode() ? [...MOCK_ACTIVITY_RECORDS] : [])

  // 过滤后的记录
  const filteredRecords = computed(() => {
    const { keyword, actionType, result, dateRange } = searchForm.value
    const term = keyword.toLowerCase()
    const bounds = dateRange && activityDateBounds(...dateRange)
    return allRecords.value.filter(row => {
      if (actionType && row.actionType !== actionType) return false
      if (result && row.result !== result) return false
      if (
        term &&
        !row.description.toLowerCase().includes(term) &&
        !row.module.toLowerCase().includes(term)
      )
        return false
      if (!bounds) return true
      const time = new Date(row.time).getTime()
      return time >= bounds.start && time < bounds.end
    })
  })

  // 统计
  const stats = computed(() => {
    const all = allRecords.value
    const { start, end } = activityDateBounds(Date.now())
    return {
      total: all.length,
      success: all.filter(r => r.result === 'success').length,
      failed: all.filter(r => r.result === 'failed').length,
      today: all.filter(r => {
        const time = new Date(r.time).getTime()
        return time >= start && time < end
      }).length,
    }
  })

  /** 查询以及原有的下拉和日期即时筛选都回到第一页。 */
  const resetPage = () => {
    pagination.page = 1
  }
  watch(
    [
      () => searchForm.value.actionType,
      () => searchForm.value.result,
      () => searchForm.value.dateRange?.[0],
      () => searchForm.value.dateRange?.[1],
    ],
    resetPage
  )

  const { loading: recordsLoading, run: runLatestActivityRequest } =
    useLatestRequest()

  onMounted(async () => {
    try {
      const response = await runLatestActivityRequest(signal =>
        getAccountActivityLogsApi(MOCK_ACTIVITY_RECORDS, signal)
      )
      if (response) allRecords.value = response.data
    } catch {
      message.error('活动记录加载失败，请稍后重试')
    }
  })
</script>

<style scoped lang="scss">
  @use './index.scss';
</style>
