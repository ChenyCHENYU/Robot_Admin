/**
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-25 16:55:00
 * @FilePath: \Robot_Admin\src\views\demo\59-mach-report\data.ts
 * @Description: 区域订单对账单的字段、分页模板和示例数据
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import {
  createReportSource,
  createTableTemplate,
} from '@agile-team/mach-report/vue'
import { createOrderRows, getStatusLabel, REGIONS } from '../57-mach-table/data'

// 复用订单台账的初始样本，不读取表格的选区、编辑状态或用户偏好。
const orders = createOrderRows(60)
  .map(row => ({
    ...row,
    status: getStatusLabel(row.status),
    progress: row.progress / 100,
  }))
  .sort((a, b) => a.region.localeCompare(b.region, 'zh-CN'))

const template = createTableTemplate({
  title: '区域订单对账单',
  titleStyle: { bold: false, color: '#17385e' },
  landscape: true,
  params: [
    {
      field: 'region',
      label: '订单区域',
      type: 'select',
      placeholder: '全部区域',
      options: REGIONS.map(value => ({ label: value, value })),
    },
  ],
  columns: [
    { field: 'orderNo', header: '订单编号', flex: 1.4 },
    { field: 'customer', header: '客户名称' },
    { field: 'product', header: '产品方案', flex: 1.3 },
    { field: 'quantity', header: '数量', flex: 0.6 },
    {
      field: 'amount',
      header: '订单金额（元）',
      flex: 1.2,
      format: { kind: 'number', digits: 2, thousands: true },
    },
    { field: 'status', header: '订单状态', flex: 0.8 },
    {
      field: 'progress',
      header: '履约进度',
      format: { kind: 'percent', digits: 0 },
      visual: { kind: 'dataBar', min: 0, max: 1, color: '#bfece3' },
    },
    { field: 'updatedAt', header: '更新日期' },
  ],
  listOptions: {
    align: 'center',
    headerBold: false,
    headerStyle: { backgroundColor: '#24476b', color: '#ffffff' },
    rowHeightMm: 9,
    groupBy: {
      field: 'region',
      headerTemplate: '{value}区域',
      headerStyle: {
        bold: false,
        backgroundColor: '#e7f0fc',
        color: '#215282',
      },
      subtotal: ['quantity', 'amount'],
      subtotalStyle: {
        bold: false,
        backgroundColor: '#f0f6fc',
        color: '#215282',
      },
    },
    grandTotal: {
      label: '订单合计',
      style: { bold: false, backgroundColor: '#d4f3ec', color: '#095e55' },
    },
  },
})

export const reportSource = createReportSource({
  orders: {
    template,
    load: ({ params: { region } }) => ({
      detail: region ? orders.filter(row => row.region === region) : orders,
    }),
  },
})
