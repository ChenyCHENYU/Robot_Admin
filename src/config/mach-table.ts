/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-11-12
 * @FilePath: \Robot_Admin\src\config\mach-table.ts
 * @Description: MachTable 全局外观与产销页面的网格布局
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import type { MachTableRuntimeConfig } from '@agile-team/mach-table-vue'
import { COMPACT_TABLE_PAGINATION, TABLE_PAGINATION } from './table-pagination'

const production = {
  rowKey: 'id',
  rowHeight: 30,
  headerHeight: 36,
  defaultColDef: { minWidth: 88 },
} as const

const replica = {
  rowKey: 'id',
  rowHeight: 30,
  headerHeight: 32,
  defaultColDef: { minWidth: 72, sortable: false, filter: false },
} as const

const productionPages = { pageSize: 10, pageSizeOptions: [10, 20, 50] }

export default {
  defaults: {
    size: 'compact',
    stripedRows: true,
    showCellBorders: true,
    pagination: TABLE_PAGINATION,
  },
  presets: {
    production,
    'production-paged': { pagination: productionPages },
    'production-content': {
      ...production,
      domLayout: 'autoHeight',
      maxBodyHeight: 330,
      pagination: false,
    },
    'production-remote': {
      ...production,
      multiSort: true,
      defaultColDef: {
        ...production.defaultColDef,
        sortable: true,
        filter: false,
      },
    },
    'compact-pagination': { pagination: COMPACT_TABLE_PAGINATION },
    replica: { ...replica, columnLayout: 'normal', pagination: false },
    'replica-paged': {
      ...replica,
      columnLayout: 'auto',
      pagination: { ...productionPages, showTotal: true, showPageJump: true },
    },
  },
} satisfies MachTableRuntimeConfig
