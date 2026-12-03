/**
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-02 16:18:00
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2026-12-02 18:08:38
 * @FilePath: \Robot_Admin\src\views\production-sales\replica-demo\base-master\data.ts
 * @Description: 原物料主档、炼钢参数、CCP与停机原因页签字段
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import {
  optionsFor,
  PLANTS,
  WORKSHOP_OPTIONS,
  defineReferenceTabs,
  referenceDefinition,
  type ReferenceField,
} from '../components/ReferenceLedger/data'
import { YES_NO } from '../presentation'

const plant: ReferenceField = {
  key: 'plant',
  label: '工厂',
  query: true,
  required: true,
  options: PLANTS,
}
const defaults = { plant: '烟台工厂' }

export const MATERIAL_MASTER = referenceDefinition(
  'material',
  '原物料主档',
  '原物料资料列表',
  [
    plant,
    { key: 'code', label: '物料编码', required: true, width: 140 },
    { key: 'name', label: '料名', query: true, required: true, width: 150 },
    { key: 'short', label: '简称' },
    { key: 'category', label: '料种', required: true },
    { key: 'steel', label: '炼钢简称' },
    { key: 'calorific', label: '热值', numeric: true },
    {
      key: 'group',
      label: '大类别',
      query: true,
      options: optionsFor(['合金', '熔剂', '脱氧剂']),
    },
    ...['ADD', 'EAF', 'LC', 'LF1', 'LF2', 'LF3', 'VOD', 'WST', 'CCM'].map(
      key => ({
        key,
        label: key + '标识',
        options: YES_NO,
        width: 100,
      })
    ),
    { key: 'warehouse', label: '仓库编码' },
    { key: 'position', label: '货位', query: true },
    { key: 'unit', label: '成分维护单位' },
    { key: 'origin', label: '成分来源' },
    { key: 'spec', label: '规格说明', width: 168 },
  ],
  [
    [
      '烟台工厂',
      'YL-001',
      '硅锰合金',
      '硅锰',
      '合金料',
      'FeMnSi',
      0,
      '合金',
      '是',
      '是',
      '否',
      '是',
      '是',
      '是',
      '否',
      '否',
      '否',
      'WH-LG',
      'A-01',
      '%',
      '质检',
      '10–60 mm',
    ],
    [
      '烟台工厂',
      'YL-002',
      '活性石灰',
      '石灰',
      '造渣料',
      'CaO',
      0,
      '熔剂',
      '否',
      '是',
      '否',
      '是',
      '是',
      '是',
      '是',
      '否',
      '否',
      'WH-LG',
      'B-02',
      '%',
      '质检',
      '20–50 mm',
    ],
    [
      '烟台工厂',
      'YL-003',
      '铝粒',
      '铝',
      '脱氧料',
      'Al',
      0,
      '脱氧剂',
      '是',
      '否',
      '否',
      '是',
      '是',
      '是',
      '否',
      '否',
      '否',
      'WH-LG',
      'A-04',
      '%',
      '质检',
      '8–20 mm',
    ],
  ],
  {
    defaults,
    picker: {
      label: '选料维护',
      code: 'code',
      text: 'name',
      preview: ['plant', 'code', 'name', 'short', 'spec'],
    },
  }
)

const parameterFields: ReferenceField[] = [
  plant,
  {
    key: 'station',
    label: '站别',
    query: true,
    required: true,
    options: WORKSHOP_OPTIONS,
  },
  {
    key: 'machine',
    label: '机台',
    query: true,
    required: true,
    options: WORKSHOP_OPTIONS,
  },
  { key: 'machineName', label: '机台名称', readOnly: true, width: 145 },
  { key: 'category', label: '参数大类', readOnly: true },
  { key: 'code', label: '参数代码', query: true, required: true, width: 135 },
]
const limits = [
  { key: 'name', label: '参数名称', width: 148 },
  { key: 'max', label: '参数上限', numeric: true },
  { key: 'min', label: '参数下限', numeric: true },
]

/** 参数分类按来源菜单固定，每组仅配置自身字段。 */
function parameter(
  title: string,
  category: string,
  fields: ReferenceField[],
  entries: Array<string | number>
) {
  return referenceDefinition(
    category,
    title,
    title + '列表',
    [...parameterFields, ...fields],
    [
      [
        '烟台工厂',
        '电炉',
        '电炉',
        '炼钢电弧炉',
        category,
        category + '-01',
        ...entries,
      ],
      [
        '烟台工厂',
        'LF1',
        'LF1',
        'LF 精炼炉',
        category,
        category + '-02',
        ...entries,
      ],
    ],
    { defaults: { ...defaults, category } }
  )
}

const PARAMETERS = [
  parameter(
    '原料类别参数设定',
    'RAW_MATERIAL',
    [
      { key: 'raw', label: 'EAF原料类别', width: 142 },
      { key: 'capacity', label: '热容量', numeric: true },
      { key: 'before', label: '1600℃前参数值', width: 145, numeric: true },
    ],
    ['废钢', 0.82, 1.14]
  ),
  parameter(
    'MLT参数设定',
    'MLT',
    [
      { key: 'item', label: 'MLT设定项目', width: 148 },
      { key: 'value', label: 'MLT设定值', width: 122 },
    ],
    ['平熔温度', '1580']
  ),
  parameter('制程工艺参数设定', 'PROCESS', limits, [
    '出钢温度（℃）',
    1670,
    1600,
  ]),
  parameter('机台参数设定', 'MACHINE', limits, ['供气压力（MPa）', 1.4, 0.7]),
  parameter(
    '射线参数设定',
    'XRAY',
    [
      { key: 'signal', label: '信号代码' },
      { key: 'name', label: '射线名称' },
      {
        key: 'material',
        label: '物料编码',
        options: optionsFor(['YL-001', 'YL-002', 'YL-003']),
      },
      {
        key: 'weight',
        label: '线材单位重量（kg/m）',
        width: 175,
        numeric: true,
      },
    ],
    ['XR-01', '一号射线仪', 'YL-001', 1.66]
  ),
]

export const CCP = referenceDefinition(
  'ccp',
  'CCP参数',
  'CCP参数列表',
  [
    plant,
    {
      key: 'standard',
      label: '浇铸标准编码',
      query: true,
      required: true,
      width: 140,
    },
    { key: 'name', label: '浇铸标准名称', required: true, width: 150 },
    { key: 'code', label: '浇铸速度参数代码', width: 165 },
    { key: 'description', label: '浇铸速度参数描述', width: 190 },
    { key: 'grade', label: '钢种', query: true },
    { key: 'value', label: '参数值', numeric: true },
    { key: 'unit', label: '参数单位' },
    { key: 'max', label: '上限值', numeric: true },
    { key: 'min', label: '下限值', numeric: true },
  ],
  [
    [
      '烟台工厂',
      'CCP-01',
      '方坯浇铸标准',
      'CAST-SPD-01',
      '首炉稳定浇铸速度',
      'Q355B',
      1.4,
      'm/min',
      1.6,
      1.2,
    ],
    [
      '烟台工厂',
      'CCP-02',
      '矩形坯浇铸标准',
      'CAST-SPD-02',
      '连浇稳定速度',
      '42CrMo',
      1.2,
      'm/min',
      1.4,
      1.0,
    ],
  ],
  { defaults }
)

export const DOWNTIME_REASON = referenceDefinition(
  'downtime',
  '停机原因选项维护',
  '停机原因选项维护列表',
  [
    plant,
    {
      key: 'category',
      label: '维护类别',
      query: true,
      required: true,
      options: optionsFor(['计划性停机', '制程等待', '设备故障']),
    },
    { key: 'code', label: '代码', query: true, required: true },
    { key: 'reason', label: '原因', required: true, width: 240 },
  ],
  [
    ['烟台工厂', '计划性停机', 'PLAN-01', '计划检修'],
    ['烟台工厂', '制程等待', 'WAIT-02', '等待钢包到位'],
    ['烟台工厂', '设备故障', 'FAULT-03', '液压设备报警'],
  ],
  { defaults }
)

export const MASTER_TABS = [
  { key: 'material', label: MATERIAL_MASTER.title },
  { key: 'parameters', label: '炼钢参数设定' },
  { key: 'ccp', label: CCP.title },
  { key: 'downtime', label: DOWNTIME_REASON.title },
]

export const PARAMETER_TABS = defineReferenceTabs(PARAMETERS)
