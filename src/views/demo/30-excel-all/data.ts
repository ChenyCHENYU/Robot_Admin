/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-10-07
 * @FilePath: \Robot_Admin\src\views\demo\30-excel-all\data.ts
 * @Description: 30-excel-all 页面数据与统一表格配置
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import type { TableColumn } from '@robot-admin/naive-ui-components/C_Table'
import type { ExcelRow } from '@robot-admin/file-utils'

export interface DataSummary {
  totalRows: number
  validRows: number
  emptyRows: number
  totalFields: number
}

export interface OperationHistoryItem {
  id: number
  time: string
  operation: string
  description: string
  status: 'success' | 'error'
}

export type RecordOperation = (
  operation: string,
  description: string,
  status?: OperationHistoryItem['status']
) => void

export const hasNonEmptyCell = (row: ExcelRow): boolean =>
  Object.entries(row).some(
    ([key, value]) =>
      key !== '__rowIndex' &&
      value !== '' &&
      value !== null &&
      value !== undefined
  )

// 常量
export const PREVIEW_ROWS = 10

// 示例数据
export const sampleData = [
  {
    姓名: '张三',
    部门: '技术部',
    职位: '前端工程师',
    薪资: 12000,
    入职日期: '2023-01-15',
  },
  {
    姓名: '李四',
    部门: '产品部',
    职位: '产品经理',
    薪资: 15000,
    入职日期: '2022-05-20',
  },
  {
    姓名: '王五',
    部门: '设计部',
    职位: 'UI设计师',
    薪资: 10000,
    入职日期: '2023-03-10',
  },
]

// 操作历史列配置
export const historyColumns: TableColumn<OperationHistoryItem>[] = [
  { title: '时间', key: 'time', minWidth: 160 },
  { title: '操作', key: 'operation', minWidth: 120 },
  { title: '描述', key: 'description', ellipsis: true },
  {
    title: '状态',
    key: 'status',
    minWidth: 80,
    render: row => {
      return h(
        NTag,
        {
          type: row.status === 'success' ? 'success' : 'error',
        },
        { default: () => (row.status === 'success' ? '成功' : '失败') }
      )
    },
  },
]

export const EXCEL_STEPS = [
  {
    id: 'import',
    name: '导入与预览',
    note: '工作表切换与内容检查',
    icon: 'i-mdi-file-upload',
  },
  {
    id: 'workflow',
    name: '导入向导与任务',
    note: '字段映射、预检与异步下载',
    icon: 'i-mdi-file-check',
  },
  {
    id: 'process',
    name: '整理与检查',
    note: '筛选空行、查看数据统计',
    icon: 'i-mdi-filter-variant',
  },
  {
    id: 'export',
    name: '导出工作簿',
    note: '单表与多表独立输出',
    icon: 'i-mdi-table-arrow-down',
  },
  {
    id: 'templates',
    name: '模板库',
    note: '规范字段、快速开始',
    icon: 'i-mdi-file-document-multiple',
  },
] as const
