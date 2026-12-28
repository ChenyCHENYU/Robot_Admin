/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-11-12
 * @FilePath: \Robot_Admin\src\views\production-sales\production-matrix\report.ts
 * @Description: 以同一检测记录快照导出文件和打印，保持数字、空值和时间口径一致
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import type { ReportFetcher } from '@agile-team/mach-report'
import { downloadBlob } from '@robot-admin/file-utils'
import { MATRIX_REPORT_FIELDS, reportCsv, type MatrixReport } from './model'

/** 下载后释放临时 URL，不保留全局对象或弹窗引用。 */
export function downloadReportCsv(report: MatrixReport): void {
  downloadBlob(
    new Blob([reportCsv(report)], { type: 'text/csv;charset=utf-8' }),
    '质量检测记录.csv',
    { revokeDelay: 0 }
  )
}

/** 复用既有文件包，只有点击导出时加载 Excel 引擎；不把复合值拼成字符串。 */
export async function downloadReportXlsx(report: MatrixReport): Promise<void> {
  const { useExcel } = await import('@robot-admin/file-utils/excel')
  await useExcel().exportToExcel(report, {
    fileName: '质量检测记录.xlsx',
    sheetName: '检测明细',
    formulaPolicy: 'escape',
    maxRows: 5000,
    maxColumns: 20,
    autoFitColumns: true,
  })
}

/** 预览与打印共用同一份快照。仅在打开报表时加载排版引擎。 */
export const qualityReport =
  (rows: MatrixReport): ReportFetcher =>
  async input => {
    const { createReportSource, createTableTemplate } =
      await import('@agile-team/mach-report')
    const template = createTableTemplate({
      title: '质量检测记录',
      landscape: true,
      columns: MATRIX_REPORT_FIELDS.map(field => ({
        field,
        header: field,
        flex: field === '检测项目' ? 1.6 : 1,
      })),
      listOptions: {
        align: 'center',
        headerStyle: { backgroundColor: '#e7f0fc', color: '#234669' },
      },
    })
    const detail = rows.map(row => ({ ...row, 检测值: row.检测值 ?? '—' }))
    return createReportSource({ quality: { template, datasets: { detail } } })(
      input
    )
  }
