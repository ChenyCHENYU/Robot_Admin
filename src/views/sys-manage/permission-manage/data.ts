/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-10-07
 * @Description: permission-manage 页面表单与业务配置
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */

import { h } from 'vue'
import { NTag, type FormItemRule } from 'naive-ui/es'
import type { FormOption, TableColumn } from '@robot-admin/naive-ui-components'
import { PRESET_RULES } from '@robot-admin/naive-ui-components/C_Form'

export type {
  DataPermissionRule,
  FieldPermissionItem,
  TempAuthorization,
  PermissionConstraint,
  AuditLogItem,
} from '@/api/permission-governance.contract'

// ==================== 类型定义 ====================
import type {
  PermissionType,
  PermissionResource as PermissionData,
} from '@/api/permission-manage.contract'
export type {
  PermissionType,
  PermissionResource as PermissionData,
} from '@/api/permission-manage.contract'

export interface PermissionFormData {
  id?: PermissionData['id']
  name: string
  code: string
  type: PermissionType
  module: string
  description: string
  resources: string // 表单中用逗号分隔的字符串
  status: number
  sort: number
  remark: string
}

export interface SearchForm {
  keyword: string
  type: PermissionType | null
  module: string | null
  status: number | null
}

// ==================== 常量配置 ====================
export const PERMISSION_TYPE_CONFIG = {
  module: {
    text: '模块权限',
    type: 'info',
    icon: 'material-symbols:dashboard',
    color: '#1890ff',
    description: '系统功能模块访问权限',
  },
  function: {
    text: '功能权限',
    type: 'success',
    icon: 'material-symbols:settings',
    color: '#52c41a',
    description: '具体功能操作权限',
  },
  button: {
    text: '按钮权限',
    type: 'warning',
    icon: 'material-symbols:touch-app',
    color: '#fa8c16',
    description: '页面按钮操作权限',
  },
  api: {
    text: 'API权限',
    type: 'error',
    icon: 'material-symbols:api',
    color: '#f5222d',
    description: '接口访问权限',
  },
}

export const STATUS_CONFIG = {
  1: { text: '启用', type: 'success' },
  0: { text: '禁用', type: 'error' },
}

export const UI_CONFIG = {
  permissionType: [
    { label: '模块权限', value: 'module' },
    { label: '功能权限', value: 'function' },
    { label: '按钮权限', value: 'button' },
    { label: 'API权限', value: 'api' },
  ],
  permissionStatus: [
    { label: '启用', value: 1 },
    { label: '禁用', value: 0 },
  ],
}

export const SYSTEM_MODULES = [
  { label: '系统管理', value: 'system' },
  { label: '用户管理', value: 'user' },
  { label: '角色管理', value: 'role' },
  { label: '权限管理', value: 'permission' },
  { label: '菜单管理', value: 'menu' },
  { label: '字典管理', value: 'dict' },
  { label: '配置管理', value: 'config' },
  { label: '日志管理', value: 'log' },
  { label: '监控管理', value: 'monitor' },
  { label: '文件管理', value: 'file' },
]

// ==================== 表格列配置 ====================
export const getTableColumns = (): TableColumn<PermissionData>[] => [
  {
    key: 'name',
    title: '权限名称',
    minWidth: 120,
    fixed: 'left', // 🆕 固定权限名称列到左侧
    editable: true,
    required: true,
    editType: 'input',
    editProps: {
      placeholder: '请输入权限名称',
      rules: PERMISSION_FORM_RULES.name,
    },
  },
  {
    key: 'code',
    title: '权限编码',
    minWidth: 220,
    editable: false,
    render: (row: PermissionData) =>
      h(
        'code',
        {
          class: 'permission-code',
        },
        row.code
      ),
  },
  {
    key: 'type',
    title: '权限类型',
    minWidth: 120,
    editable: true,
    required: true,
    editType: 'select',
    editProps: { options: UI_CONFIG.permissionType },
    render: (row: PermissionData) => {
      const config = PERMISSION_TYPE_CONFIG[row.type as PermissionType]
      if (!config) {
        return h('span', { class: 'permission-type-unknown' }, row.type)
      }
      return h(
        NTag,
        {
          type: config.type as
            'default' | 'primary' | 'info' | 'success' | 'warning' | 'error',
          size: 'small',
          class: 'permission-type-tag',
        },
        {
          default: () => config.text,
          icon: () => h('i', { class: `iconify ${config.icon} type-icon` }),
        }
      )
    },
  },
  {
    key: 'module',
    title: '所属模块',
    minWidth: 120,
    editable: true,
    required: true,
    editType: 'select',
    editProps: { options: SYSTEM_MODULES },
    render: (row: PermissionData) => {
      const moduleName =
        SYSTEM_MODULES.find(m => m.value === row.module)?.label || row.module
      return h('span', { class: 'module-tag' }, moduleName)
    },
  },
  {
    key: 'description',
    title: '描述',
    minWidth: 200,
    editable: true,
    editType: 'textarea',
    editProps: { rows: 2, placeholder: '请输入权限描述' },
    render: (row: PermissionData) => row.description || '-',
  },
  {
    key: 'resources',
    title: '关联资源',
    minWidth: 160,
    render: (row: PermissionData) => {
      if (!row.resources || row.resources.length === 0) return '-'
      return h(
        'div',
        { class: 'resource-list' },
        row.resources.map(resource =>
          h('div', { class: 'resource-item' }, resource)
        )
      )
    },
  },
  {
    key: 'sort',
    title: '排序',
    minWidth: 80,
    editable: true,
    editType: 'number',
    editProps: { min: 0, max: 9999, placeholder: '排序' },
  },
  {
    key: 'status',
    title: '状态',
    minWidth: 80,
    render: (row: PermissionData) => {
      const config = STATUS_CONFIG[row.status as keyof typeof STATUS_CONFIG]
      return h(
        NTag,
        {
          type: config.type as
            'default' | 'primary' | 'info' | 'success' | 'warning' | 'error',
          size: 'small',
          class: `permission-status status-${row.status === 1 ? 'active' : 'inactive'}`,
        },
        { default: () => config.text }
      )
    },
  },
  {
    key: 'createTime',
    title: '创建时间',
    minWidth: 160,
    render: (row: PermissionData) => {
      // 如果是时间戳，可以进行格式化
      if (!row.createTime) return '—'
      if (typeof row.createTime === 'number') {
        return new Date(row.createTime).toLocaleString()
      }
      return String(row.createTime)
    },
  },
]

// ==================== 表单校验规则 ====================
const PERMISSION_FORM_RULES: Record<string, FormItemRule[]> = {
  name: [
    {
      ...PRESET_RULES.required('权限名称', ['input', 'blur']),
      message: '请输入权限名称',
    },
    {
      ...PRESET_RULES.length('权限名称', 2, 50),
      message: '权限名称长度在 2 到 50 个字符',
      trigger: ['input', 'blur'],
    },
  ],
  code: [
    {
      ...PRESET_RULES.required('权限编码', ['input', 'blur']),
      message: '请输入权限编码',
    },
    {
      ...PRESET_RULES.pattern(
        '权限编码',
        /^[a-zA-Z][a-zA-Z0-9_:]*$/,
        '权限编码格式不正确，必须以字母开头，只能包含字母、数字、下划线和冒号'
      ),
      trigger: ['input', 'blur'],
    },
  ],
  type: [
    {
      ...PRESET_RULES.required('权限类型', ['change', 'blur']),
      message: '请选择权限类型',
    },
  ],
  module: [
    {
      ...PRESET_RULES.required('所属模块', ['change', 'blur']),
      message: '请选择所属模块',
    },
  ],
  sort: [
    {
      type: 'number',
      required: true,
      message: '请输入排序值',
      trigger: ['input', 'blur'],
    },
    {
      type: 'number',
      min: 0,
      max: 9999,
      message: '排序值必须在 0-9999 之间',
      trigger: ['input', 'blur'],
    },
  ],
}

/** 编辑时保留原权限标识，创建时允许按类型生成编码。 */
export function createPermissionOptions(
  editing: boolean
): FormOption<PermissionFormData>[] {
  return [
    {
      prop: 'name',
      label: '权限名称',
      type: 'input',
      placeholder: '请输入权限名称',
      rules: PERMISSION_FORM_RULES.name,
    },
    {
      prop: 'type',
      label: '权限类型',
      type: 'select',
      children: UI_CONFIG.permissionType,
      rules: PERMISSION_FORM_RULES.type,
    },
    {
      prop: 'module',
      label: '所属模块',
      type: 'select',
      children: SYSTEM_MODULES,
      rules: PERMISSION_FORM_RULES.module,
    },
    {
      prop: 'sort',
      label: '排序',
      type: 'inputNumber',
      attrs: { min: 0, max: 9999, style: { width: '100%' } },
      rules: PERMISSION_FORM_RULES.sort,
    },
    {
      prop: 'code',
      label: '权限编码',
      type: 'permissionCode',
      placeholder: '自动生成或手动输入',
      disabled: editing,
      rules: PERMISSION_FORM_RULES.code,
      layout: { span: 2 },
    },
    {
      prop: 'resources',
      label: '关联资源',
      type: 'textarea',
      placeholder: '请输入关联资源，多个用逗号分隔',
      attrs: { rows: 2 },
      layout: { span: 2 },
    },
    {
      prop: 'description',
      label: '权限描述',
      type: 'textarea',
      placeholder: '请输入权限描述',
      attrs: { rows: 3 },
      layout: { span: 2 },
    },
    {
      prop: 'status',
      label: '权限状态',
      type: 'permissionStatus',
      attrs: { checkedValue: 1, uncheckedValue: 0 },
      layout: { span: 2 },
    },
    {
      prop: 'remark',
      label: '备注',
      type: 'textarea',
      placeholder: '请输入备注信息',
      attrs: { rows: 2 },
      layout: { span: 2 },
    },
  ]
}

export interface TemporaryGrantForm {
  targetRole: string | null
  userId: string | null
  reason: string
  dateRange: [number, number] | null
}

// ==================== 默认表单数据 ====================
export const DEFAULT_PERMISSION_FORM_DATA: PermissionFormData = {
  name: '',
  code: '',
  type: 'button',
  module: 'system',
  description: '',
  resources: '',
  status: 1,
  sort: 0,
  remark: '',
}

const MOCK_PERMISSION_TIMESTAMP = new Date(
  '2026-01-01T08:00:00+08:00'
).getTime()

/** 开发与测试模式下的权限资源数据，与远端列表保持相同扁平契约。 */
export const MOCK_PERMISSION_RESOURCES: PermissionData[] = [
  {
    id: 1,
    name: '系统管理',
    code: 'system',
    type: 'module',
    module: 'system',
    description: '系统管理模块访问权限',
    resources: ['/sys/*'],
    status: 1,
    sort: 1,
    createTime: MOCK_PERMISSION_TIMESTAMP,
    updateTime: MOCK_PERMISSION_TIMESTAMP,
    remark: '',
  },
  {
    id: 2,
    name: '用户查询',
    code: 'system:user:list',
    type: 'function',
    module: 'user',
    description: '查看和筛选用户列表',
    resources: ['GET /sys/users'],
    status: 1,
    sort: 10,
    createTime: MOCK_PERMISSION_TIMESTAMP,
    updateTime: MOCK_PERMISSION_TIMESTAMP,
    remark: '',
  },
  {
    id: 3,
    name: '新增用户',
    code: 'system:user:add',
    type: 'button',
    module: 'user',
    description: '创建新的系统用户',
    resources: ['POST /sys/users'],
    status: 1,
    sort: 11,
    createTime: MOCK_PERMISSION_TIMESTAMP,
    updateTime: MOCK_PERMISSION_TIMESTAMP,
    remark: '',
  },
  {
    id: 4,
    name: '删除用户接口',
    code: 'system:user:delete',
    type: 'api',
    module: 'user',
    description: '删除指定用户',
    resources: ['DELETE /sys/users/:id'],
    status: 1,
    sort: 12,
    createTime: MOCK_PERMISSION_TIMESTAMP,
    updateTime: MOCK_PERMISSION_TIMESTAMP,
    remark: '高风险操作',
  },
  {
    id: 5,
    name: '角色管理',
    code: 'system:role:manage',
    type: 'function',
    module: 'role',
    description: '维护角色与角色权限',
    resources: ['GET /sys/roles', 'PUT /sys/roles/:id'],
    status: 1,
    sort: 20,
    createTime: MOCK_PERMISSION_TIMESTAMP,
    updateTime: MOCK_PERMISSION_TIMESTAMP,
    remark: '',
  },
  {
    id: 6,
    name: '权限审计',
    code: 'system:permission:audit',
    type: 'function',
    module: 'permission',
    description: '查看权限变更审计记录',
    resources: ['GET /sys/permission-audit-logs'],
    status: 1,
    sort: 30,
    createTime: MOCK_PERMISSION_TIMESTAMP,
    updateTime: MOCK_PERMISSION_TIMESTAMP,
    remark: '',
  },
  {
    id: 7,
    name: '字典维护',
    code: 'system:dict:manage',
    type: 'function',
    module: 'dict',
    description: '维护系统字典及字典项',
    resources: ['/sys/dictionaries/*'],
    status: 1,
    sort: 40,
    createTime: MOCK_PERMISSION_TIMESTAMP,
    updateTime: MOCK_PERMISSION_TIMESTAMP,
    remark: '',
  },
  {
    id: 8,
    name: '导出日志',
    code: 'system:log:export',
    type: 'button',
    module: 'log',
    description: '导出筛选后的系统日志',
    resources: ['POST /sys/logs/export'],
    status: 0,
    sort: 50,
    createTime: MOCK_PERMISSION_TIMESTAMP,
    updateTime: MOCK_PERMISSION_TIMESTAMP,
    remark: '默认禁用',
  },
]

// ==================== 数据权限配置 ====================

// ==================== 权限互斥与继承 ====================

export const CONSTRAINT_TYPE_CONFIG = {
  mutual_exclusion: {
    text: '互斥关系',
    type: 'error' as const,
    icon: 'mdi:swap-horizontal',
    description: '两个权限不能同时授予同一角色',
  },
  inheritance: {
    text: '继承关系',
    type: 'info' as const,
    icon: 'mdi:arrow-down',
    description: '拥有父权限自动继承子权限',
  },
}

// ==================== 审计日志 ====================

export const AUDIT_ACTION_CONFIG = {
  grant: { text: '授权', type: 'success' as const, icon: 'mdi:shield-plus' },
  revoke: { text: '撤销', type: 'error' as const, icon: 'mdi:shield-remove' },
  modify: { text: '修改', type: 'warning' as const, icon: 'mdi:pencil' },
  create: { text: '创建', type: 'info' as const, icon: 'mdi:plus-circle' },
  delete: { text: '删除', type: 'error' as const, icon: 'mdi:delete' },
}

export const AUDIT_TARGET_CONFIG = {
  role: { text: '角色', icon: 'mdi:account-key' },
  user: { text: '用户', icon: 'mdi:account' },
  menu: { text: '菜单', icon: 'mdi:menu' },
  permission: { text: '权限', icon: 'mdi:shield-check' },
}
