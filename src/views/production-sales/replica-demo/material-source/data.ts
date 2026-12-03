/**
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-02 16:18:00
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2026-12-02 16:18:00
 * @FilePath: \Robot_Admin\src\views\production-sales\replica-demo\material-source\data.ts
 * @Description: ID料源定义查询条件、台账字段与样例
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import {
  optionsFor,
  referenceDefinition,
} from '../components/ReferenceLedger/data'

export const MATERIAL_SOURCE = referenceDefinition(
  'material-source',
  'ID料源定义',
  '料源定义列表',
  [
    {
      key: 'code',
      label: 'ID料源编码',
      query: true,
      required: true,
      width: 140,
    },
    {
      key: 'type',
      label: '供给类型',
      query: true,
      required: true,
      options: optionsFor(['外购', '自制', '来料']),
      tag: { 外购: 'info', 自制: 'success', 来料: 'warning' },
    },
    { key: 'factory', label: '工厂', query: true, width: 140 },
    { key: 'supplier', label: '供应商', query: true, width: 180 },
    { key: 'customer', label: '客户', width: 160 },
    { key: 'stockOrg', label: '库存组织', width: 140 },
    { key: 'orgCode', label: '编码' },
    { key: 'remark', label: '备注', width: 180 },
    {
      key: 'enabled',
      label: '启用',
      required: true,
      options: optionsFor(['启用', '停用']),
      tag: { 启用: 'success', 停用: 'error' },
      width: 90,
    },
    { key: 'creator', label: '创建人', readOnly: true },
    { key: 'created', label: '创建时间', readOnly: true, width: 160 },
  ],
  [
    [
      'LY-001',
      '外购',
      '烟台工厂',
      '华东合金材料',
      '',
      '合金库',
      'LG-01',
      '硅锰、硅铁',
      '启用',
      '演示操作员',
      '2026-11-18 08:30',
    ],
    [
      'LY-002',
      '自制',
      '烟台工厂',
      '',
      '',
      '自制料库',
      'LG-02',
      '内部调拨',
      '启用',
      '演示操作员',
      '2026-11-20 09:00',
    ],
    [
      'LY-003',
      '来料',
      '演示二厂',
      '',
      '海川装备',
      '来料库',
      'LG-03',
      '来料复检后入库',
      '停用',
      '演示操作员',
      '2026-11-21 10:15',
    ],
  ],
  { defaults: { enabled: '启用' }, toggles: true }
)
