/**
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-02 16:02:24
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2026-12-03 00:29:08
 * @FilePath: \Robot_Admin\src\views\production-sales\replica-demo\presentation.ts
 * @Description: 复刻页面共用的工厂选项、网格和操作栏规格
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import '@agile-team/mach-table-vue/styles.css'
import type { ActionBarConfig } from '@robot-admin/naive-ui-components/C_ActionBar'
import {
  BUSINESS_FORM,
  BUSINESS_GRID,
  BUSINESS_PAGINATION,
} from '../shared/presentation'

export const REPLICA_GRID = {
  ...BUSINESS_GRID,
  columnLayout: 'normal',
  domLayout: 'normal',
  headerHeight: 32,
  defaultColDef: { minWidth: 72, sortable: false, filter: false },
} as const

export const REPLICA_PAGINATION = {
  ...BUSINESS_PAGINATION,
  showTotal: true,
  showPageJump: true,
}

export const REPLICA_SEARCH = {
  density: 'compact',
  layout: 'grid',
  columns: 4,
  fieldMinWidth: 215,
  labelPlacement: 'left',
  labelWidth: 96,
  foldThreshold: 8,
  requireValue: false,
  searchOnReset: true,
} as const

export const REPLICA_EDITOR = {
  ...BUSINESS_FORM,
  grid: { cols: 3, minItemWidth: 248, xGap: 12 },
  showActions: false,
}

export const REPLICA_COMPACT_EDITOR = {
  ...REPLICA_EDITOR,
  grid: { cols: 1 },
} as const

export const REPLICA_TOOLBAR = {
  size: 'small',
  compact: true,
  wrap: true,
} satisfies ActionBarConfig

export const FACTORIES = [
  { label: '烟台工厂', value: 'YTS0' },
  { label: '演示二厂', value: 'DEMO2' },
]

export const YES_NO = ['是', '否'].map(value => ({ label: value, value }))
