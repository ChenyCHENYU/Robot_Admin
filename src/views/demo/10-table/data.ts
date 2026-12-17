/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-10-07
 * @Description: 10-table 页面表单与业务配置
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */

import type { AlertProps } from 'naive-ui'
import {
  createMemoryTableSource,
  type UseTableCrudConfig,
} from '@robot-admin/request-core/naive'
import {
  NAIVE_COMBOS,
  PRESET_RULES,
} from '@robot-admin/naive-ui-components/C_Form'
import { defineTableColumns } from '@robot-admin/naive-ui-components/C_Table'
import type {
  EditMode,
  FormOption,
  OptionItem,
} from '@robot-admin/naive-ui-components'

/** 表格、搜索与编辑表单使用同一密度协议。 */
export const DENSITY_OPTIONS = [
  { label: '紧凑', value: 'compact' },
  { label: '标准', value: 'default' },
  { label: '舒适', value: 'comfortable' },
] as const

// ================= 业务类型定义 =================
export interface Employee {
  id: number
  name: string
  age: number
  gender: 'male' | 'female'
  email: string
  department: 'tech' | 'hr' | 'market' | 'finance'
  joinDate: number
  status: 'active' | 'inactive' | 'probation'
  description?: string
  salary?: number
  level?: 'junior' | 'mid' | 'senior' | 'lead'
  children?: Employee[]
}

export interface AddEmployeeForm {
  name: string
  age: number | null
  gender: Employee['gender']
  email: string
  department: Employee['department']
  joinDate: number | null
  status: Employee['status']
  level: NonNullable<Employee['level']>
  salary: number
  description: string
}

// ================= 编辑模式配置 =================
export const EDIT_MODES = [
  { value: 'row', label: '仅行编辑', icon: 'mdi:table-row' },
  { value: 'cell', label: '仅单元格编辑', icon: 'mdi:table-cell' },
  { value: 'both', label: '混合模式', icon: 'mdi:table-edit' },
  { value: 'modal', label: '模态框编辑', icon: 'mdi:window-maximize' },
  { value: 'none', label: '禁用编辑', icon: 'mdi:lock' },
]

export const MODE_CONFIG: Record<
  EditMode,
  { title: string; description: string; alertType: AlertProps['type'] }
> = {
  row: {
    title: '行内编辑模式',
    description:
      '点击右侧操作列的"编辑"按钮，整行进入编辑状态。适合需要同时编辑多个字段的场景。',
    alertType: 'success',
  },
  cell: {
    title: '单元格编辑模式',
    description:
      '鼠标悬停在单元格上会显示编辑图标，点击编辑图标进入编辑状态。适合快速修改单个字段。',
    alertType: 'info',
  },
  inline: {
    title: '常显录入模式',
    description:
      '输入控件常显并即时更新受控草稿，由业务统一校验和提交；当前 CRUD 示例继续使用上方提供的保存模式。',
    alertType: 'info',
  },
  both: {
    title: '混合编辑模式',
    description: '同时支持行编辑和单元格编辑两种方式。提供最大的编辑灵活性。',
    alertType: 'warning',
  },
  modal: {
    title: '模态框编辑模式',
    description:
      '使用模态框表单进行编辑，表单校验、防重提交、加载状态与错误处理由组件统一管理。',
    alertType: 'success',
  },
  none: {
    title: '只读模式',
    description: '所有编辑功能均被禁用，表格处于只读状态。',
    alertType: 'error',
  },
}

// ================= 选项配置 =================
export const DEPARTMENT_OPTIONS = [
  { label: '技术部', value: 'tech' },
  { label: '人事部', value: 'hr' },
  { label: '市场部', value: 'market' },
  { label: '财务部', value: 'finance' },
] satisfies OptionItem[]

export const STATUS_OPTIONS = [
  { label: '在职', value: 'active' },
  { label: '离职', value: 'inactive' },
  { label: '试用期', value: 'probation' },
] satisfies OptionItem[]

export const GENDER_OPTIONS = [
  { label: '男', value: 'male' },
  { label: '女', value: 'female' },
] satisfies OptionItem[]

export const LEVEL_OPTIONS = [
  { label: '初级', value: 'junior' },
  { label: '中级', value: 'mid' },
  { label: '高级', value: 'senior' },
  { label: '主管', value: 'lead' },
] satisfies OptionItem[]

export const LEVEL_CONFIG: Record<
  string,
  { text: string; type: 'default' | 'info' | 'success' | 'warning' }
> = {
  junior: { text: '初级', type: 'default' },
  mid: { text: '中级', type: 'info' },
  senior: { text: '高级', type: 'success' },
  lead: { text: '主管', type: 'warning' },
}

export const STATUS_TAG_CONFIG: Record<
  string,
  { text: string; type: 'default' | 'success' | 'error' | 'warning' }
> = {
  active: { text: '在职', type: 'success' },
  inactive: { text: '离职', type: 'error' },
  probation: { text: '试用期', type: 'warning' },
}

// 新增表单默认值
export const ADD_FORM_DEFAULTS: AddEmployeeForm = {
  name: '',
  age: 25,
  gender: 'male',
  email: '',
  department: 'tech',
  joinDate: Date.now(),
  status: 'probation',
  level: 'junior',
  salary: 8000,
  description: '',
}

const employeeAgeLimits = { min: 18, max: 65 }

export const ADD_EMPLOYEE_FIELDS: FormOption<AddEmployeeForm>[] = [
  {
    prop: 'name',
    label: '姓名',
    type: 'input',
    placeholder: '请输入姓名',
    rules: [PRESET_RULES.required('姓名'), PRESET_RULES.length('姓名', 2, 20)],
  },
  {
    prop: 'age',
    label: '年龄',
    type: 'inputNumber',
    placeholder: '请输入年龄',
    attrs: {
      ...employeeAgeLimits,
      showButton: false,
      style: { width: '100%' },
    },
    rules: [
      PRESET_RULES.required('年龄', ['blur', 'change']),
      PRESET_RULES.range('年龄', employeeAgeLimits.min, employeeAgeLimits.max),
    ],
  },
  {
    prop: 'gender',
    label: '性别',
    type: 'radio',
    children: GENDER_OPTIONS,
    rules: [PRESET_RULES.required('性别', 'change')],
  },
  {
    prop: 'email',
    label: '邮箱',
    type: 'input',
    placeholder: '请输入邮箱地址',
    rules: NAIVE_COMBOS.email('邮箱'),
  },
  {
    prop: 'department',
    label: '部门',
    type: 'select',
    children: DEPARTMENT_OPTIONS,
    placeholder: '请选择部门',
    rules: [PRESET_RULES.required('部门', 'change')],
  },
  {
    prop: 'joinDate',
    label: '入职日期',
    type: 'datePicker',
    attrs: { type: 'date', style: { width: '100%' } },
    rules: [PRESET_RULES.required('入职日期', ['blur', 'change'])],
  },
  {
    prop: 'status',
    label: '状态',
    type: 'select',
    children: STATUS_OPTIONS,
    rules: [PRESET_RULES.required('状态', 'change')],
  },
  {
    prop: 'description',
    label: '描述',
    type: 'textarea',
    placeholder: '请输入员工描述信息（选填）',
    attrs: { rows: 3 },
  },
]

// ================= 简化的格式化函数 =================
const formatGender = (gender: string) =>
  gender === 'male' ? '男' : gender === 'female' ? '女' : gender

const formatDate = (timestamp: number) =>
  timestamp ? new Date(timestamp).toLocaleDateString() : '-'

export const formatDepartment = (department: string) =>
  DEPARTMENT_OPTIONS.find(option => option.value === department)?.label ??
  department

const formatStatus = (status: string) =>
  STATUS_TAG_CONFIG[status]?.text ?? status

const formatDescription = (desc?: string) =>
  desc ? (desc.length > 30 ? desc.substring(0, 30) + '...' : desc) : '暂无描述'

// ================= 表格列配置 =================
export const getTableColumns = () =>
  defineTableColumns<Employee>([
    { type: 'selection' },
    {
      key: 'name',
      title: '姓名',
      minWidth: 120,
      editable: true,
      required: true,
      editType: 'input',
      editProps: {
        rules: [PRESET_RULES.length('姓名', 2, 20)],
        placeholder: '请输入姓名',
      },
    },
    {
      key: 'age',
      title: '年龄',
      minWidth: 100,
      editable: true,
      required: true,
      editType: 'number',
      editProps: {
        ...employeeAgeLimits,
        step: 1,
        showButton: false,
        placeholder: '请输入年龄',
      },
    },
    {
      key: 'gender',
      title: '性别',
      minWidth: 100,
      editable: true,
      required: true,
      editType: 'select',
      editProps: {
        options: GENDER_OPTIONS,
        placeholder: '请选择性别',
      },
      render: (row: Employee) => formatGender(row.gender),
    },
    {
      key: 'email',
      title: '邮箱',
      minWidth: 200,
      editable: true,
      required: true,
      editType: 'email',
      editProps: {
        rules: [PRESET_RULES.email('邮箱')],
        placeholder: '请输入邮箱地址',
      },
    },
    {
      key: 'department',
      title: '部门',
      minWidth: 120,
      editable: true,
      required: true,
      editType: 'select',
      editProps: {
        options: DEPARTMENT_OPTIONS,
        placeholder: '请选择部门',
      },
      render: (row: Employee) => formatDepartment(row.department),
    },
    {
      key: 'joinDate',
      title: '入职日期',
      minWidth: 140,
      editable: true,
      required: true,
      editType: 'date',
      editProps: {
        type: 'date',
        format: 'yyyy-MM-dd',
        valueFormat: 'timestamp',
        placeholder: '请选择入职日期',
      },
      render: (row: Employee) => formatDate(row.joinDate),
    },
    {
      key: 'status',
      title: '状态',
      minWidth: 100,
      editable: true,
      required: false,
      editType: 'select',
      editProps: {
        options: STATUS_OPTIONS,
        placeholder: '请选择状态',
      },
      render: (row: Employee) => formatStatus(row.status),
    },
    {
      key: 'level',
      title: '职级',
      minWidth: 100,
      editable: true,
      required: false,
      editType: 'select',
      editProps: {
        options: LEVEL_OPTIONS,
        placeholder: '请选择职级',
      },
      render: (row: Employee) => {
        const cfg = LEVEL_CONFIG[row.level || 'junior']
        return cfg?.text || row.level || '-'
      },
    },
    {
      key: 'salary',
      title: '薪资',
      minWidth: 120,
      editable: true,
      required: false,
      editType: 'number',
      editProps: {
        min: 3000,
        max: 100000,
        step: 500,
        showButton: false,
        placeholder: '请输入薪资',
      },
      render: (row: Employee) =>
        row.salary ? `¥${row.salary.toLocaleString()}` : '-',
    },
    {
      key: 'description',
      title: '描述',
      minWidth: 200,
      editable: true,
      required: false,
      editType: 'textarea',
      editProps: {
        type: 'textarea',
        rows: 3,
        placeholder: '请输入员工描述信息',
        rules: [PRESET_RULES.length('描述', 0, 200)],
      },
      render: (row: Employee) => formatDescription(row.description),
    },
  ])

// ================= 工具函数 =================
export const createNewEmployee = (): Employee => ({
  id: Date.now(),
  name: `新员工_${Math.floor(Math.random() * 1000)}`,
  age: 25,
  gender: 'male',
  email: `user${Date.now()}@example.com`,
  department: 'tech',
  joinDate: Date.now(),
  status: 'probation',
  level: 'junior',
  salary: 8000,
  description: '新入职员工，待完善信息',
})

// ================= 详情弹窗配置 =================
export const detailConfig = {
  sections: [
    {
      title: '基本信息',
      columns: 2,
      items: [
        { label: '员工ID', key: 'id', type: 'number' },
        { label: '姓名', key: 'name', type: 'text' },
        {
          label: '年龄',
          key: 'age',
          type: 'number',
          formatter: (val: unknown) =>
            typeof val === 'number' ? `${val}岁` : String(val ?? '暂无'),
        },
        {
          label: '性别',
          key: 'gender',
          type: 'tag',
          tagType: 'info',
          formatter: (val: unknown) => {
            if (val === 'male') return '男'
            if (val === 'female') return '女'
            return String(val ?? '暂无')
          },
        },
      ],
    },
    {
      title: '工作信息',
      columns: 2,
      items: [
        {
          label: '部门',
          key: 'department',
          type: 'tag',
          tagType: 'success',
        },
        {
          label: '状态',
          key: 'status',
          type: 'tag',
          tagType: 'success',
        },
        { label: '入职日期', key: 'joinDate', type: 'date' },
        { label: '邮箱', key: 'email', type: 'email' },
      ],
    },
    {
      title: '其他信息',
      columns: 1,
      items: [
        {
          label: '描述',
          key: 'description',
          type: 'text',
          span: 2,
          formatter: (val: unknown) =>
            typeof val === 'string' && val ? val : '暂无描述信息',
        },
      ],
    },
  ],
}

// ================= 统一配置对象 =================
/**
 * 员工表格 CRUD 配置
 * @description 一个配置对象搞定所有表格需求，无需工厂函数和类型体操
 */
export const createEmployeeTableConfig = (): UseTableCrudConfig<Employee> => {
  // 演示页使用独立内存源，进入页面即有数据，不依赖不存在的业务接口。
  const source = createMemoryTableSource(() => generateMockEmployees(36))
  let nextId = Date.now()

  return {
    source,

    // 表格列配置
    columns: getTableColumns(),

    // 自定义操作按钮
    customActions: [
      {
        key: 'copy',
        label: '复制',
        icon: 'mdi:content-copy',
        type: 'default',
        handler: async (row, ctx) => {
          const newRow: Employee = {
            ...row,
            id: ++nextId,
            name: `${row.name}_副本`,
          }
          await source.mutations?.create?.(newRow, {
            signal: new AbortController().signal,
          })
          await ctx.refresh()
          ctx.message.success('复制成功')
        },
      },
      {
        key: 'authorize',
        label: '授权',
        icon: 'mdi:shield-key',
        type: 'warning',
        handler: (row, ctx) => {
          ctx.dialog.info({
            title: '员工授权',
            content: `正在演示员工 "${row.name}" 的授权入口。`,
            positiveText: '确定',
            onPositiveClick: () => {
              ctx.message.success('演示确认完成，未修改权限')
            },
          })
        },
      },
    ],

    // 详情弹窗配置
    detail: detailConfig,

    // 配置选项
    idKey: 'id',
    createNewRow: createNewEmployee,
  }
}

// ================= 高级功能演示配置 =================

/**
 * * @description: 生成大量模拟数据（用于虚拟滚动/性能测试）
 * ? @param {number} count 数据条数
 * ! @return {Employee[]} 员工列表
 */
export const generateMockEmployees = (count: number): Employee[] => {
  const names = ['张三', '李四', '王五', '赵六', '钱七', '孙八', '周九', '吴十']
  const departments: Employee['department'][] = [
    'tech',
    'hr',
    'market',
    'finance',
  ]
  const statuses: Employee['status'][] = ['active', 'inactive', 'probation']
  const levels: NonNullable<Employee['level']>[] = [
    'junior',
    'mid',
    'senior',
    'lead',
  ]

  return Array.from({ length: count }, (_, i) => ({
    id: i + 1,
    name: `${names[i % names.length]}${Math.floor(i / names.length) + 1}`,
    age: 22 + (i % 30),
    gender: (i % 3 === 0 ? 'female' : 'male') as Employee['gender'],
    email: `employee${i + 1}@example.com`,
    department: departments[i % departments.length],
    joinDate: Date.now() - i * 86400000 * 7,
    status: statuses[i % statuses.length],
    level: levels[i % levels.length],
    salary: 5000 + (i % 20) * 1000,
    description: `员工 ${i + 1} 的描述信息`,
  }))
}
