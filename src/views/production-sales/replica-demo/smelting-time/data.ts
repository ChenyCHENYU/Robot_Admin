/**
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-02 16:18:00
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2026-12-02 18:08:38
 * @FilePath: \Robot_Admin\src\views\production-sales\replica-demo\smelting-time\data.ts
 * @Description: 机台工艺、传搁、连铸标准和整备时间
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import {
  PLANTS,
  WORKSHOP_OPTIONS,
  defineReferenceTabs,
  optionsFor,
  referenceDefinition,
  type ReferenceField,
} from '../components/ReferenceLedger/data'

const plant: ReferenceField = {
  key: 'plant',
  label: '工厂',
  query: true,
  required: true,
  options: PLANTS,
}
const defaults = { plant: '烟台工厂' }

export const SMELTING_TABS = defineReferenceTabs([
  referenceDefinition(
    'machine-process',
    '机台工艺时间查询',
    '机台工艺时间列表',
    [
      {
        key: 'route',
        label: '制程别',
        query: true,
        required: true,
        options: optionsFor(['电炉炼钢', '炉外精炼', '连续浇铸']),
      },
      { ...plant, tableLabel: '组织' },
      {
        key: 'machine',
        label: '机台编码',
        query: true,
        required: true,
        options: WORKSHOP_OPTIONS,
      },
      { key: 'name', label: '机台名称', query: true, width: 145 },
      { key: 'grade', label: '钢种代码', query: true, required: true },
      { key: 'standard', label: '标准工时（min）', width: 155, numeric: true },
      { key: 'work', label: '处理时间（min）', width: 155, numeric: true },
      { key: 'prep', label: '准备时间（min）', width: 155, numeric: true },
      { key: 'remark', label: '备注', query: true, width: 180 },
    ],
    [
      [
        '电炉炼钢',
        '烟台工厂',
        '电炉',
        '炼钢电弧炉',
        'Q355B',
        65,
        52,
        13,
        '常规工艺',
      ],
      [
        '炉外精炼',
        '烟台工厂',
        'LF1',
        'LF 精炼炉',
        '42CrMo',
        55,
        45,
        10,
        '合金钢',
      ],
      [
        '连续浇铸',
        '烟台工厂',
        '连铸',
        '一号连铸机',
        '20CrMnTi',
        64,
        47,
        17,
        '矩形坯',
      ],
    ],
    { defaults }
  ),

  referenceDefinition(
    'machine-transfer',
    '机台传搁时间维护',
    '机台传搁时间列表',
    [
      { ...plant, hidden: true },
      {
        key: 'from',
        label: '起始机台',
        query: true,
        required: true,
        options: WORKSHOP_OPTIONS,
      },
      {
        key: 'to',
        label: '截止机台',
        query: true,
        required: true,
        options: WORKSHOP_OPTIONS,
      },
      { key: 'pre', label: '前工序机台编码', width: 150 },
      { key: 'next', label: '后工序机台编码', width: 150 },
      { key: 'hours', label: '传搁时间（h）', width: 145, numeric: true },
      { key: 'standard', label: '建议时长（min）', width: 150, numeric: true },
      {
        key: 'actual',
        label: '实际冶炼时长（min）',
        width: 172,
        numeric: true,
      },
      { key: 'org', label: '组织' },
    ],
    [
      ['烟台工厂', '电炉', 'LF1', 'EAF-01', 'LF-01', 0.33, 18, 20, '炼钢车间'],
      ['烟台工厂', 'LF1', '连铸', 'LF-01', 'CCM-01', 0.25, 15, 14, '炼钢车间'],
    ],
    { defaults }
  ),

  referenceDefinition(
    'continuous-casting',
    '连铸机台标准时间维护',
    '连铸机台标准时间列表',
    [
      { ...plant, hidden: true },
      {
        key: 'product',
        label: '铸坯类型',
        query: true,
        required: true,
        options: optionsFor(['方坯', '矩形坯', '圆坯']),
      },
      { key: 'grade', label: '钢种代码', query: true, required: true },
      {
        key: 'machine',
        label: '铸机号',
        query: true,
        required: true,
        options: optionsFor(['CCM-01', 'CCM-02']),
      },
      { key: 'minWidth', label: '最小宽度(mm)', width: 130, numeric: true },
      { key: 'maxWidth', label: '最大宽度(mm)', width: 130, numeric: true },
      { key: 'minThickness', label: '最小厚度(mm)', width: 130, numeric: true },
      { key: 'maxThickness', label: '最大厚度(mm)', width: 130, numeric: true },
      { key: 'speed', label: '浇铸速度（m/min）', width: 168, numeric: true },
    ],
    [
      ['烟台工厂', '方坯', 'Q355B', 'CCM-01', 150, 200, 150, 200, 1.45],
      ['烟台工厂', '矩形坯', '42CrMo', 'CCM-02', 200, 240, 160, 200, 1.2],
    ],
    { defaults }
  ),

  referenceDefinition(
    'casting-preparation',
    '浇铸整备时间维护',
    '浇铸整备时间列表',
    [
      { ...plant, hidden: true },
      { key: 'project', label: '项目号', required: true },
      { key: 'machine', label: '机台名称', query: true, width: 148 },
      {
        key: 'item',
        label: '整备项目',
        query: true,
        required: true,
        width: 180,
      },
      { key: 'minutes', label: '整备时间（min）', width: 150, numeric: true },
      { key: 'remark', label: '备注', query: true, width: 180 },
    ],
    [
      ['烟台工厂', 'ZB-01', '一号连铸机', '结晶器检查', 15, '开浇准备'],
      ['烟台工厂', 'ZB-02', '二号连铸机', '中包预热', 35, '更换中包时执行'],
    ],
    { defaults }
  ),
])
