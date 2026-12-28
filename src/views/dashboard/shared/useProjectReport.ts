/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-10-06
 * @FilePath: \Robot_Admin\src\views\dashboard\shared\useProjectReport.ts
 * @Description: 仅进入仪表盘才读取构建报告；卸载或重试取消旧请求
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import type { ProjectMetrics } from '@/types/observability'
import { useRequest } from '@robot-admin/request-core/vue'

/** 刷新期间保留上次报告，只有最后一次请求可以更新数据或错误状态。 */
export const useProjectReport = () => {
  const {
    data: report,
    error,
    loading,
    run,
  } = useRequest(
    async ({ signal }) => {
      const response = await fetch(
        `${import.meta.env.BASE_URL}project-metrics.json`,
        { signal, cache: 'no-store' }
      )
      if (!response.ok) throw new Error('工程报告不可用')
      const data = (await response.json()) as ProjectMetrics
      if (data.schemaVersion !== 1 || !Array.isArray(data.inventory?.routes))
        throw new Error('工程报告格式异常')
      return data
    },
    { keepPreviousData: true }
  )

  const refresh = () => run().catch(() => undefined)
  onMounted(refresh)
  return { report, failed: computed(() => !!error.value), loading, refresh }
}
