<!--
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-25 16:55:00
 * @FilePath: \Robot_Admin\src\views\demo\59-mach-report\index.vue
 * @Description: MachReport 分页预览、查询与打印导出示例
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
-->
<template>
  <div class="mach-report-demo">
    <c_vTitle
      title="MachReport 订单对账"
      docs-url="https://www.tzat.top/mach/report-vue"
      description="与 MachTable 共用初始订单样本。选择区域查询，按住 Shift 选取多笔金额核对合计。"
    />
    <div class="report-view">
      <ReportPreview
        report-id="orders"
        preset="orders"
        :fetcher="reportSource"
        :interaction="{ calculations: true, freezeHeaders: true }"
        height="100%"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
  import { ReportPreview } from '@agile-team/mach-report/vue'
  import '@agile-team/mach-report/vue/style.css'
  import { reportSource } from './data'

  defineOptions({ name: 'MachReportDemo' })
</script>

<style scoped lang="scss">
  @use './index.scss';
</style>
