/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-10-07
 * @FilePath: \Robot_Admin\src\views\account\activity-log\data.ts
 * @Description: activity-log 页面数据与统一表格配置
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import { h } from 'vue'
import { NTag } from 'naive-ui/es'
import type {
  SearchFormItem,
  TableColumn,
} from '@robot-admin/naive-ui-components'
import type { AccountActionType, AccountActivityRecord } from '@/api/account'

// ==================== 类型定义 ====================
export type ActionType = AccountActionType

export type ActionResult = 'success' | 'failed'

export type ActivityRecord = AccountActivityRecord

export interface ActivitySearchForm {
  keyword: string
  actionType: ActionType | null
  result: ActionResult | null
  dateRange: [number, number] | null
}

/** 日期选择器使用浏览器当地日期，结束边界取次日零点。 */
export const activityDateBounds = (first: number, last = first) => {
  const start = new Date(first)
  const end = new Date(last)
  start.setHours(0, 0, 0, 0)
  end.setHours(0, 0, 0, 0)
  end.setDate(end.getDate() + 1)
  return { start: start.getTime(), end: end.getTime() }
}

// ==================== 常量配置 ====================
export const ACTION_TYPE_MAP: Record<
  ActionType,
  { label: string; color: string }
> = {
  login: { label: '登录', color: '#22c55e' },
  logout: { label: '登出', color: '#6b7280' },
  create: { label: '新增', color: '#3b82f6' },
  update: { label: '修改', color: '#f59e0b' },
  delete: { label: '删除', color: '#ef4444' },
  export: { label: '导出', color: '#8b5cf6' },
  import: { label: '导入', color: '#06b6d4' },
  other: { label: '其他', color: '#9ca3af' },
}

export const ACTION_TYPE_OPTIONS = (
  Object.keys(ACTION_TYPE_MAP) as ActionType[]
).map(value => ({ label: ACTION_TYPE_MAP[value].label, value }))

export const RESULT_OPTIONS = [
  { label: '成功', value: 'success' },
  { label: '失败', value: 'failed' },
] satisfies { label: string; value: ActionResult }[]

export const ACTIVITY_SEARCH_FIELDS: SearchFormItem<ActivitySearchForm>[] = [
  {
    prop: 'keyword',
    type: 'input',
    label: '关键词',
    placeholder: '搜索操作描述、模块名称',
    attrs: { inputProps: { 'aria-label': '操作日志关键词' } },
  },
  {
    prop: 'actionType',
    type: 'select',
    label: '操作类型',
    list: ACTION_TYPE_OPTIONS,
  },
  { prop: 'result', type: 'select', label: '执行结果', list: RESULT_OPTIONS },
  { prop: 'dateRange', type: 'date-range', label: '日期范围', span: 2 },
]

// ==================== 表格列配置 ====================
/** 以表格列契约推断筛选与渲染参数。 */
export const createColumns = (): TableColumn<ActivityRecord>[] => [
  { title: '时间', key: 'time', minWidth: 180, sorter: 'default' },
  {
    title: '操作类型',
    key: 'actionType',
    minWidth: 100,
    render: row => {
      const info = ACTION_TYPE_MAP[row.actionType]
      return h(
        NTag,
        {
          size: 'small',
          round: true,
          bordered: false,
          color: { color: `${info.color}18`, textColor: info.color },
        },
        () => info.label
      )
    },
    filterOptions: ACTION_TYPE_OPTIONS.map(o => ({
      label: o.label,
      value: o.value,
    })),
    filter: (value, row) => row.actionType === value,
  },
  { title: '功能模块', key: 'module', minWidth: 120 },
  {
    title: '操作描述',
    key: 'description',
    ellipsis: { tooltip: true },
  },
  { title: 'IP 地址', key: 'ip', minWidth: 140 },
  {
    title: '结果',
    key: 'result',
    minWidth: 80,
    render: row =>
      h(
        NTag,
        {
          type: row.result === 'success' ? 'success' : 'error',
          size: 'small',
          round: true,
        },
        () => (row.result === 'success' ? '成功' : '失败')
      ),
  },
]

// ==================== Mock 数据 ====================
export const MOCK_ACTIVITY_RECORDS: ActivityRecord[] = [
  {
    id: '1',
    time: '2026-03-04 08:15:22',
    actionType: 'login',
    module: '认证',
    description: '用户登录系统',
    ip: '192.168.1.100',
    result: 'success',
  },
  {
    id: '2',
    time: '2026-03-04 09:30:15',
    actionType: 'update',
    module: '用户管理',
    description: '修改用户「张三」的角色权限',
    ip: '192.168.1.100',
    result: 'success',
  },
  {
    id: '3',
    time: '2026-03-04 10:12:03',
    actionType: 'create',
    module: '菜单管理',
    description: '新增菜单「账户中心」',
    ip: '192.168.1.100',
    result: 'success',
  },
  {
    id: '4',
    time: '2026-03-04 10:45:50',
    actionType: 'export',
    module: '用户管理',
    description: '导出用户列表数据（共 256 条）',
    ip: '192.168.1.100',
    result: 'success',
  },
  {
    id: '5',
    time: '2026-03-03 19:30:45',
    actionType: 'delete',
    module: '字典管理',
    description: '删除字典项「临时分类」',
    ip: '192.168.1.100',
    result: 'success',
  },
  {
    id: '6',
    time: '2026-03-03 14:22:11',
    actionType: 'login',
    module: '认证',
    description: '用户尝试登录（密码错误）',
    ip: '10.0.0.55',
    result: 'failed',
  },
  {
    id: '7',
    time: '2026-03-03 11:05:33',
    actionType: 'update',
    module: '角色管理',
    description: '修改角色「编辑者」的菜单权限',
    ip: '192.168.1.100',
    result: 'success',
  },
  {
    id: '8',
    time: '2026-03-02 16:20:18',
    actionType: 'import',
    module: '用户管理',
    description: '批量导入用户数据（成功 50 条）',
    ip: '192.168.1.100',
    result: 'success',
  },
  {
    id: '9',
    time: '2026-03-02 09:05:33',
    actionType: 'login',
    module: '认证',
    description: '用户登录系统',
    ip: '192.168.1.100',
    result: 'success',
  },
  {
    id: '10',
    time: '2026-03-01 20:18:07',
    actionType: 'logout',
    module: '认证',
    description: '用户主动退出登录',
    ip: '172.16.0.88',
    result: 'success',
  },
  {
    id: '11',
    time: '2026-03-01 15:42:19',
    actionType: 'update',
    module: '系统设置',
    description: '修改系统参数「会话超时时间」为 30 分钟',
    ip: '192.168.1.100',
    result: 'success',
  },
  {
    id: '12',
    time: '2026-02-28 10:33:44',
    actionType: 'delete',
    module: '权限管理',
    description: '删除权限策略「临时访客权限」',
    ip: '192.168.1.100',
    result: 'success',
  },
]
