/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-10-08
 * @FilePath: \Robot_Admin\src\views\sys-manage\permission-manage\usePermissionManagement.ts
 * @Description: 页面状态、表单及请求控制，模板只负责展示和事件绑定
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import {
  compareRolePermissions,
  getRolePermissionName,
} from '@/utils/d_permissionComparison'

import { refreshCurrentAuthorization } from '@/utils/d_refreshPermissions'
import { s_userStore } from '@/stores/user'
import { getUserListApi } from '@/api/user-manage'
import type { UserData } from '@/api/user-manage.contract'
import { formatGrantDateTime } from '@/api/d_governance'
import type { GovernanceCapabilities } from '@/api/permission-governance.contract'
import type { DataScopeType } from '@/api/permission-policy.contract'
import {
  DATA_SCOPE_CONFIG,
  DATA_SCOPE_OPTIONS,
} from '../shared/d_permissionPolicy'

import { usePermissionImport } from './usePermissionImport'
import { toPermissionDraft } from './d_permissionImport'
import { createGovernanceColumns } from './d_columns'
import { C_Icon } from '@robot-admin/naive-ui-components/C_Icon'
import { PRESET_RULES } from '@robot-admin/naive-ui-components/C_Form'
import type {
  FormConfig,
  FormInstance,
  FormOption,
  FormRenderer,
  OptionSource,
  SubmitEventPayload,
} from '@robot-admin/naive-ui-components'
import type { DetailConfig } from '@/components/local/c_detail/data'
import {
  type PermissionData,
  type PermissionFormData,
  type SearchForm,
  type PermissionType,
  type DataPermissionRule,
  type TempAuthorization,
  type PermissionConstraint,
  type AuditLogItem,
  PERMISSION_FORM_RULES,
  DEFAULT_PERMISSION_FORM_DATA,
  UI_CONFIG,
  PERMISSION_TYPE_CONFIG,
  SYSTEM_MODULES,
  AUDIT_ACTION_CONFIG,
  AUDIT_TARGET_CONFIG,
  MOCK_PERMISSION_RESOURCES,
  getTableColumns,
} from './data'
import { getPermissionCatalogApi } from '@/api/permission-manage'
import {
  createTempAuthorizationApi,
  getGovernanceCapabilitiesApi,
  getDataPermissionRulesApi,
  getPermissionAuditLogsPageApi,
  getPermissionConstraintsApi,
  getTempAuthorizationsPageApi,
  revokeTempAuthorizationApi,
  updateDataPermissionRuleApi,
} from '@/api/permission-governance'
import { useNaiveTableCrud } from '@robot-admin/request-core/naive'
import { isMockDataMode } from '@/config/dataMode'
import { useLatestRequest } from '@/composables/useLatestRequest'
import { createAbortError, delayWithSignal } from '@/utils/abort'
import { getRoleListApi } from '@/api/role-manage'
import type { RoleData } from '@/api/role-manage.contract'
import type { PermissionDraft } from '@/api/permission-manage.contract'
import { NRadioGroup, NRadio, NText } from 'naive-ui/es'

/** 创建权限管理页面的独立状态与业务行为。 */
export function usePermissionManagement() {
  const message = useMessage()
  const dialog = useDialog()
  const users = s_userStore()

  // ============ 通用状态 ============
  const activeTab = ref('resources')
  const loadedTabs = new Set<string>()
  const exportLoading = ref(false)
  const showModal = ref(false)
  const showPermissionDetail = ref(false)
  const detailLoading = ref(false)
  const modalMode = ref<'add' | 'edit'>('add')
  const formRef = ref<FormInstance<PermissionFormData> | null>(null)
  const tempAuthFormRef = ref<FormInstance<typeof tempAuthForm> | null>(null)
  const tableRef = ref()
  const currentPermission = ref<PermissionData | null>(null)

  const formData = reactive<PermissionFormData>({
    ...DEFAULT_PERMISSION_FORM_DATA,
  })

  const searchForm = reactive<SearchForm>({
    keyword: '',
    status: null,
    type: null,
    module: null,
  })

  const mockMode = isMockDataMode()

  // ============ 表格数据管理 ============
  const mockPermissionRecords = ref<PermissionData[]>(
    MOCK_PERMISSION_RESOURCES.map(permission => ({
      ...permission,
      resources: [...permission.resources],
    }))
  )
  const table = useNaiveTableCrud({
    source: mockMode
      ? {
          query: async ({ signal }) => {
            await delayWithSignal(250, signal)
            const items = mockPermissionRecords.value.map(permission => ({
              ...permission,
              resources: [...permission.resources],
            }))
            return { items, total: items.length }
          },
        }
      : {
          query: async ({ signal }) => {
            const response = await getPermissionCatalogApi(signal)
            return { items: response.data, total: response.data.length }
          },
        },
    columns: getTableColumns(),
    autoLoad: 'mounted',
  })
  const { data: tableData, loading, refresh } = table

  // ============ 数据权限状态 ============
  const dataPermissionList = ref<DataPermissionRule[]>([])
  const selectedDataPermission = ref<DataPermissionRule | null>(null)

  // ============ 临时授权状态 ============
  const showTempAuthModal = ref(false)
  const tempAuthList = ref<TempAuthorization[]>([])
  const tempAuthPage = ref(1)
  const tempAuthTotal = ref(0)
  const tempAuthForm = reactive({
    targetRole: null as string | null,
    userId: null as string | null,
    permissions: [] as string[],
    reason: '',
    dateRange: null as [number, number] | null,
    remark: '',
  })

  const currentGrantScopeId = () => users.activeContext?.id
  let grantContextId: string | undefined
  watch(currentGrantScopeId, () => {
    tempAuthForm.userId = null
    showTempAuthModal.value = false
  })
  const governanceCapabilities = ref<GovernanceCapabilities>({
    dataScope: { read: false, write: false },
    fieldPermission: { read: false, write: false },
    constraint: { read: false, write: false },
    audit: { read: false, write: false },
    temporaryRoleGrant: { read: false, write: false, revoke: false },
  })
  const canEditFields = computed(
    () =>
      governanceCapabilities.value.fieldPermission.read &&
      governanceCapabilities.value.fieldPermission.write
  )
  const readOnlyConstraints = computed(() =>
    constraintList.value.filter(row => row.type === 'unsupported')
  )

  // ============ 权限约束状态 ============
  const constraintList = ref<PermissionConstraint[]>([])

  // ============ 审计日志状态 ============
  const auditLogs = ref<AuditLogItem[]>([])
  const auditPage = ref(1)
  const auditTotal = ref(0)
  const auditTarget = ref('')
  const roleList = ref<RoleData[]>([])
  const auditFilter = reactive({
    action: null as string | null,
    targetType: null as string | null,
  })

  // ============ 权限对比状态 ============
  const compareRoleA = ref<string | null>(null)
  const compareRoleB = ref<string | null>(null)
  const comparisonResult = ref<{
    roleAName: string
    roleBName: string
    shared: string[]
    onlyA: string[]
    onlyB: string[]
  } | null>(null)

  // ============ 计算属性 ============
  const modalTitle = computed(() =>
    modalMode.value === 'add' ? '新增权限' : '编辑权限'
  )

  const hasActiveFilters = computed(() =>
    Boolean(
      searchForm.keyword ||
      searchForm.type ||
      searchForm.module ||
      searchForm.status !== null
    )
  )

  const filteredData = computed<PermissionData[]>(() => {
    let filtered = [...tableData.value]
    if (searchForm.keyword) {
      const k = searchForm.keyword.toLowerCase()
      filtered = filtered.filter(
        p =>
          (p.name || '').toLowerCase().includes(k) ||
          (p.code || '').toLowerCase().includes(k) ||
          (p.description || '').toLowerCase().includes(k)
      )
    }
    if (searchForm.type)
      filtered = filtered.filter(p => p.type === searchForm.type)
    if (searchForm.module)
      filtered = filtered.filter(p => p.module === searchForm.module)
    if (searchForm.status !== null)
      filtered = filtered.filter(p => p.status === searchForm.status)
    return filtered
  })

  const searchResultText = computed(() =>
    hasActiveFilters.value
      ? `筛选出 ${filteredData.value.length} 个权限`
      : `共 ${tableData.value.length} 个权限`
  )

  const tableColumns = getTableColumns()
  const getDataPermissionRowKey = (row: DataPermissionRule) => row.id
  const getTempAuthorizationRowKey = (row: TempAuthorization) => row.id

  const permissionStats = computed(() => {
    const stats: Record<string, number> = {
      module: 0,
      function: 0,
      button: 0,
      api: 0,
    }
    tableData.value.forEach(p => {
      if (p.status === 1) stats[p.type]++
    })
    return [
      {
        type: 'module',
        label: '模块权限',
        value: stats.module,
        icon: PERMISSION_TYPE_CONFIG.module.icon,
        color: PERMISSION_TYPE_CONFIG.module.color,
      },
      {
        type: 'function',
        label: '功能权限',
        value: stats.function,
        icon: PERMISSION_TYPE_CONFIG.function.icon,
        color: PERMISSION_TYPE_CONFIG.function.color,
      },
      {
        type: 'button',
        label: '按钮权限',
        value: stats.button,
        icon: PERMISSION_TYPE_CONFIG.button.icon,
        color: PERMISSION_TYPE_CONFIG.button.color,
      },
      {
        type: 'api',
        label: 'API权限',
        value: stats.api,
        icon: PERMISSION_TYPE_CONFIG.api.icon,
        color: PERMISSION_TYPE_CONFIG.api.color,
      },
    ]
  })

  const activeTempAuthCount = computed(
    () => tempAuthList.value.filter(t => t.status === 'active').length
  )

  const mutualExclusionConstraints = computed(() =>
    constraintList.value.filter(c => c.type === 'mutual_exclusion')
  )

  const inheritanceConstraints = computed(() =>
    constraintList.value.filter(c => c.type === 'inheritance')
  )

  const filteredAuditLogs = computed(() => {
    if (!mockMode) return auditLogs.value
    let logs = [...auditLogs.value]
    if (auditFilter.action)
      logs = logs.filter(l => l.action === auditFilter.action)
    if (auditFilter.targetType)
      logs = logs.filter(l => l.targetType === auditFilter.targetType)
    return logs
  })

  const compareRoleOptions = computed(() =>
    roleList.value.map(r => ({ label: r.name, value: r.id }))
  )

  const auditActionOptions = Object.entries(AUDIT_ACTION_CONFIG).map(
    ([value, config]) => ({ label: config.text, value })
  )

  const auditTargetOptions = Object.entries(AUDIT_TARGET_CONFIG).map(
    ([value, config]) => ({ label: config.text, value })
  )

  // ============ 数据权限表格列配置 ============
  // ============ 详情配置 ============
  const detailConfig: DetailConfig = {
    sections: [
      {
        title: '基本信息',
        columns: 2,
        items: [
          { label: '权限名称', key: 'name', type: 'text' },
          { label: '权限编码', key: 'code', type: 'tag', tagType: 'info' },
          {
            label: '权限类型',
            key: 'type',
            type: 'tag',
            tagType: 'success',
            formatter: (val: unknown) => {
              if (typeof val !== 'string') return String(val ?? '暂无')
              return PERMISSION_TYPE_CONFIG[val as PermissionType]?.text || val
            },
          },
          {
            label: '所属模块',
            key: 'module',
            type: 'text',
            formatter: (val: unknown) => {
              if (typeof val !== 'string') return String(val ?? '暂无')
              return SYSTEM_MODULES.find(m => m.value === val)?.label || val
            },
          },
          {
            label: '状态',
            key: 'status',
            type: 'tag',
            tagType: 'success',
            formatter: (val: unknown) => {
              if (val === 1) return '启用'
              if (val === 0) return '禁用'
              return String(val ?? '暂无')
            },
          },
          { label: '创建时间', key: 'createTime', type: 'text' },
        ],
      },
      {
        title: '扩展信息',
        columns: 1,
        items: [
          {
            label: '关联资源',
            key: 'resources',
            type: 'text',
            span: 2,
            formatter: (val: unknown) =>
              Array.isArray(val) ? val.map(String).join(', ') : '无',
          },
          { label: '描述', key: 'description', type: 'text', span: 2 },
          { label: '备注', key: 'remark', type: 'text', span: 2 },
        ],
      },
    ],
  }

  const savePermissionRecord = async (
    id: number | string,
    data: Partial<PermissionDraft>
  ): Promise<void> => {
    if (!mockMode) {
      throw new Error('权限目录为只读摘要，请在菜单和按钮管理中执行版本命令')
    }

    const index = mockPermissionRecords.value.findIndex(
      permission => permission.id === id
    )
    if (index < 0) throw new Error('权限不存在')
    mockPermissionRecords.value[index] = {
      ...mockPermissionRecords.value[index],
      ...data,
      id,
      updateTime: Date.now(),
    }
  }

  const removePermissionRecord = async (id: number | string): Promise<void> => {
    if (!mockMode) {
      throw new Error('权限目录为只读摘要，请在菜单和按钮管理中执行版本命令')
    }
    mockPermissionRecords.value = mockPermissionRecords.value.filter(
      permission => permission.id !== id
    )
  }

  const appendPermissionDrafts = (drafts: PermissionDraft[]) => {
    const now = Date.now()
    let id = mockPermissionRecords.value.reduce(
      (max, row) => (typeof row.id === 'number' ? Math.max(max, row.id) : max),
      0
    )
    mockPermissionRecords.value = [
      ...drafts.map(row => ({
        ...row,
        id: ++id,
        createTime: now,
        updateTime: now,
      })),
      ...mockPermissionRecords.value,
    ]
  }

  const createPermissionRecord = async (
    data: PermissionDraft
  ): Promise<void> => {
    if (!mockMode) {
      throw new Error('权限目录为只读摘要，请在菜单和按钮管理中执行版本命令')
    }
    appendPermissionDrafts([data])
  }

  const loadPermissionDetail = async (
    row: PermissionData
  ): Promise<PermissionData> => {
    if (mockMode) {
      const permission = tableData.value.find(item => item.id === row.id)
      if (!permission) throw new Error('权限不存在')
      return { ...permission, resources: [...permission.resources] }
    }
    return { ...row, resources: [...row.resources] }
  }

  // ============ 表格操作配置 ============
  const tableActions = computed(() =>
    !mockMode
      ? { detail: (row: PermissionData) => loadPermissionDetail(row) }
      : {
          edit: (row: PermissionData) => openPermissionModal(row),
          delete: (row: PermissionData) => removePermissionRecord(row.id),
          detail: (row: PermissionData) => loadPermissionDetail(row),
          custom: [
            {
              key: 'copy',
              label: '复制',
              icon: 'material-symbols:content-copy',
              type: 'info' as const,
              onClick: (row: PermissionData) => copyPermission(row),
            },
            {
              key: 'toggle',
              label: (row: PermissionData) =>
                row.status === 1 ? '禁用' : '启用',
              icon: (row: PermissionData) =>
                row?.status === 1
                  ? 'material-symbols:pause'
                  : 'material-symbols:play-arrow',
              type: (row: PermissionData): 'warning' | 'success' =>
                row?.status === 1 ? 'warning' : 'success',
              onClick: (row: PermissionData) => togglePermissionStatus(row),
            },
          ],
        }
  )

  // ============ 权限资源库事件处理 ============
  const getModuleName = (v: string) =>
    SYSTEM_MODULES.find(m => m.value === v)?.label || v

  const getTypeLabel = (v: string) =>
    UI_CONFIG.permissionType.find(t => t.value === v)?.label || v

  const handleStatCardClick = (type: string) => {
    searchForm.type = searchForm.type === type ? null : (type as PermissionType)
  }

  const clearFilter = (key: keyof SearchForm) => {
    if (key === 'keyword') searchForm.keyword = ''
    else if (key === 'status') searchForm.status = null
    else if (key === 'type') searchForm.type = null
    else searchForm.module = null
  }

  const clearAllFilters = () => {
    Object.assign(searchForm, {
      keyword: '',
      status: null,
      type: null,
      module: null,
    })
  }

  /**
   * * @description: 导出权限数据为 JSON 文件
   */
  const handleExport = async () => {
    exportLoading.value = true
    try {
      const exportData = filteredData.value.map(toPermissionDraft)
      const blob = new Blob([JSON.stringify(exportData, null, 2)], {
        type: 'application/json',
      })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `permissions_${new Date().toISOString().slice(0, 10)}.json`
      a.click()
      URL.revokeObjectURL(url)
      message.success(`成功导出 ${exportData.length} 条权限数据`)
    } finally {
      exportLoading.value = false
    }
  }

  const permissionImport = usePermissionImport({
    enabled: mockMode,
    codes: () => mockPermissionRecords.value.map(row => row.code),
    commit: async drafts => {
      appendPermissionDrafts(drafts)
      await refresh()
    },
  })

  const copyPermission = (permission: PermissionData) => {
    const next = { ...permission }
    next.name = `${permission.name} - 副本`
    next.code = `${permission.code}_copy`
    openPermissionModal(next, 'add')
  }

  const togglePermissionStatus = async (permission: PermissionData) => {
    try {
      const newStatus = permission.status === 1 ? 0 : 1
      const action = newStatus === 1 ? '启用' : '禁用'
      await savePermissionRecord(permission.id, { status: newStatus })
      message.success(`${action}成功`)
      await refresh()
    } catch {
      message.error('操作失败')
    }
  }

  const handleSave = async (rowData: PermissionData) => {
    try {
      await savePermissionRecord(rowData.id, rowData)
      message.success('修改成功')
      await refresh()
    } catch (error) {
      message.error('保存失败')
      throw error instanceof Error ? error : new Error('保存失败')
    }
  }

  const handleRowDelete = async () => {
    await refresh()
  }

  const handleViewDetail = async (row: PermissionData) => {
    try {
      detailLoading.value = true
      currentPermission.value = await loadPermissionDetail(row)
      showPermissionDetail.value = true
    } catch {
      message.error('获取详情失败')
    } finally {
      detailLoading.value = false
    }
  }

  const handleDetailClose = () => {
    currentPermission.value = null
    showPermissionDetail.value = false
  }

  const openPermissionModal = (
    permission?: PermissionData,
    mode: 'add' | 'edit' = permission ? 'edit' : 'add'
  ) => {
    modalMode.value = mode
    delete formData.id
    if (permission) {
      Object.assign(formData, {
        id: mode === 'edit' ? permission.id : undefined,
        name: permission.name,
        code: permission.code,
        type: permission.type,
        module: permission.module,
        description: permission.description || '',
        resources: Array.isArray(permission.resources)
          ? permission.resources.join(', ')
          : '',
        sort: permission.sort,
        status: permission.status,
        remark: permission.remark || '',
      })
    } else {
      Object.assign(formData, DEFAULT_PERMISSION_FORM_DATA)
    }
    showModal.value = true
  }

  const closePermissionModal = () => {
    showModal.value = false
    delete formData.id
    Object.assign(formData, DEFAULT_PERMISSION_FORM_DATA)
  }

  const handleTypeChange = (type: string) => {
    if (formData.module && type) generateCode()
  }

  const generateCode = () => {
    if (!formData.module || !formData.type) return
    const codeMap: Record<string, string> = {
      module: formData.module,
      function: `${formData.module}:manage`,
      button: `${formData.module}:add`,
      api: `${formData.module}:create`,
    }
    formData.code = codeMap[formData.type] || ''
  }

  /** 提交权限与资源列表，成功后刷新列表。 */
  async function handleSavePermission({
    model,
  }: SubmitEventPayload<PermissionFormData>): Promise<void> {
    const submitData: PermissionDraft = {
      ...model,
      resources: model.resources
        ? model.resources
            .split(',')
            .map(s => s.trim())
            .filter(Boolean)
        : [],
    }

    try {
      if (modalMode.value === 'add') {
        await createPermissionRecord(submitData)
        message.success('权限创建成功')
      } else if (model.id != null) {
        await savePermissionRecord(model.id, submitData)
        message.success('修改成功')
      }
      await refresh()
    } catch {
      throw new Error(modalMode.value === 'add' ? '创建失败' : '修改失败')
    }
  }

  // ============ 数据权限事件处理 ============
  const handleAddDataPermission = () => {
    if (!governanceCapabilities.value.dataScope.write) {
      message.info('当前数据范围是只读摘要，尚不支持新增规则')
      return
    }
    message.info('当前页面支持配置已有规则，新增规则请通过策略中心完成')
  }

  const handleEditDataPermission = (row: DataPermissionRule) => {
    if (!canEditFields.value) {
      message.info(
        governanceCapabilities.value.fieldPermission.read
          ? '当前服务尚不支持字段规则保存'
          : '字段权限模型未接入'
      )
      return
    }
    selectedDataPermission.value = {
      ...row,
      fieldPermissions: row.fieldPermissions.map(f => ({ ...f })),
    }
  }

  const handleEditScope = (row: DataPermissionRule) => {
    if (!governanceCapabilities.value.dataScope.write) {
      message.info('当前数据范围是只读摘要')
      return
    }
    const pendingScope = ref<DataScopeType>(row.scope)
    dialog.create({
      title: `修改数据范围 — ${row.moduleName}`,
      content: () =>
        h(
          NRadioGroup,
          {
            value: pendingScope.value,
            'onUpdate:value': (scope: DataScopeType) => {
              pendingScope.value = scope
            },
          },
          () =>
            h(NSpace, { vertical: true }, () =>
              DATA_SCOPE_OPTIONS.map(opt =>
                h(NRadio, { value: opt.value }, () =>
                  h(NSpace, { vertical: true, size: 4 }, () => [
                    h(NText, { strong: true }, () => opt.label),
                    h(NText, { depth: 3 }, () => opt.description),
                  ])
                )
              )
            )
        ),
      positiveText: '确认',
      onPositiveClick: async () => {
        try {
          const updatedRule = { ...row, scope: pendingScope.value }
          await updateDataPermissionRuleApi(row.id, updatedRule)
          Object.assign(row, updatedRule)
          message.success(
            `数据范围已更新为「${DATA_SCOPE_CONFIG[row.scope].text}」`
          )
        } catch {
          message.error('数据范围更新失败')
          return false
        }
      },
    })
  }

  const handleSaveFieldPermissions = async () => {
    if (!canEditFields.value) {
      message.info(
        governanceCapabilities.value.fieldPermission.read
          ? '当前服务尚不支持字段规则保存'
          : '字段权限模型未接入'
      )
      return
    }
    if (!selectedDataPermission.value) return
    const updatedRule = { ...selectedDataPermission.value }
    try {
      await updateDataPermissionRuleApi(updatedRule.id, updatedRule)
      const idx = dataPermissionList.value.findIndex(
        d => d.id === updatedRule.id
      )
      if (idx !== -1) dataPermissionList.value[idx] = updatedRule
      message.success('字段权限配置已保存')
      selectedDataPermission.value = null
    } catch {
      message.error('字段权限配置保存失败')
    }
  }

  // ============ 临时授权事件处理 ============
  /** 按当前公司成员授予现有角色，提交后重读服务端事实。 */
  async function handleSaveTempAuth({
    model,
  }: SubmitEventPayload<typeof tempAuthForm>): Promise<void> {
    if (!governanceCapabilities.value.temporaryRoleGrant.write)
      throw new Error('当前服务不支持临时角色授予')
    if (grantContextId !== currentGrantScopeId())
      throw new Error('当前公司已切换，请重新选择授权成员')
    if (!model.userId || !model.targetRole)
      throw new Error('请选择目标成员和角色')
    if (!model.dateRange) throw new Error('请选择有效期')
    await createTempAuthorizationApi({
      userId: model.userId,
      roleId: model.targetRole,
      effectFrom: formatGrantDateTime(model.dateRange[0]),
      effectTo: formatGrantDateTime(model.dateRange[1]),
      reason: model.reason,
    })
    tempAuthPage.value = 1
    await refreshGrantChanges()
    if (!mockMode) await refreshCurrentAuthorization()
    message.success('临时角色授予已创建')
    tempAuthForm.targetRole = null
    tempAuthForm.userId = null
    tempAuthForm.permissions = []
    tempAuthForm.reason = ''
    tempAuthForm.dateRange = null
    tempAuthForm.remark = ''
  }

  const handleRevokeTempAuth = (auth: TempAuthorization) => {
    dialog.warning({
      title: '撤销临时授权',
      content: `确定撤销成员「${auth.userNickname || auth.userId}」的角色「${auth.targetRoleName}」临时授权吗？`,
      positiveText: '确认撤销',
      negativeText: '取消',
      onPositiveClick: async () => {
        try {
          await revokeTempAuthorizationApi(auth.id, auth.revision)
          await refreshGrantChanges()
          if (!mockMode) await refreshCurrentAuthorization()
          message.success('临时授权已撤销')
        } catch {
          message.error('临时授权撤销失败')
          return false
        }
      },
    })
  }

  // ============ 权限对比事件处理 ============
  const handleCompare = () => {
    if (!compareRoleA.value || !compareRoleB.value) return
    const roleA = roleList.value.find(r => r.id === compareRoleA.value)
    const roleB = roleList.value.find(r => r.id === compareRoleB.value)
    if (!roleA || !roleB) return

    const result = compareRolePermissions(roleA, roleB)
    comparisonResult.value = {
      roleAName: roleA.name,
      roleBName: roleB.name,
      shared: result.shared.map(id => getRolePermissionName(roleA, id)),
      onlyA: result.onlyA.map(id => getRolePermissionName(roleA, id)),
      onlyB: result.onlyB.map(id => getRolePermissionName(roleB, id)),
    }
  }

  const dataPolicyRequest = useLatestRequest()
  const grantListRequest = useLatestRequest()
  const auditRequest = useLatestRequest()
  const constraintRequest = useLatestRequest()
  const capabilitiesRequest = useLatestRequest()
  const rolesRequest = useLatestRequest()

  /** 目录接口按启用状态分页，搜索、加载更多及取消由选择器管理。 */
  const grantUsersSource: OptionSource<
    UserData,
    string,
    { contextId?: string }
  > = {
    value: user => user.id,
    label: user => `${user.nickname} (${user.username})`,
    /** 转换目录分页结果，并拒绝公司切换前发出的请求。 */
    async request({ search, page, pageSize, signal, filters }) {
      const contextId = filters?.contextId
      if (contextId !== currentGrantScopeId()) throw createAbortError()
      const response = await getUserListApi(
        { page, pageSize, keyword: search, status: 1, contextId },
        signal
      )
      signal.throwIfAborted()
      if (contextId !== currentGrantScopeId()) throw createAbortError()
      if (!['0', '200'].includes(String(response.code)))
        throw new Error(response.msg || '无法读取可授予成员')
      return {
        rows: response.data.list.filter(user => user.status === 1),
        total: response.data.total,
      }
    },
  }

  const loadDataPolicy = async () => {
    try {
      const result = await dataPolicyRequest.run(getDataPermissionRulesApi)
      if (!result) return
      dataPermissionList.value = result.data
      loadedTabs.add('data-permission')
    } catch {
      message.error('数据权限加载失败，请稍后重试')
    }
  }

  const loadTemporaryGrants = async () => {
    try {
      const result = await grantListRequest.run(signal =>
        getTempAuthorizationsPageApi(
          { page: tempAuthPage.value, pageSize: 20 },
          signal
        )
      )
      if (!result) return
      tempAuthList.value = result.data.list
      tempAuthTotal.value = result.data.total
      loadedTabs.add('temp-auth')
    } catch {
      message.error('临时授权加载失败，请稍后重试')
    }
  }

  const loadAuditLogs = async () => {
    try {
      const result = await auditRequest.run(signal =>
        getPermissionAuditLogsPageApi(
          {
            page: auditPage.value,
            pageSize: 20,
            action: auditFilter.action || undefined,
            target: auditTarget.value || undefined,
          },
          signal
        )
      )
      if (!result) return
      auditLogs.value = result.data.list
      auditTotal.value = result.data.total
      loadedTabs.add('audit-log')
    } catch {
      message.error('审计记录加载失败，请稍后重试')
    }
  }

  const loadConstraints = async () => {
    try {
      const result = await constraintRequest.run(getPermissionConstraintsApi)
      if (!result) return
      constraintList.value = result.data
      loadedTabs.add('constraints')
    } catch {
      message.error('权限约束加载失败，请稍后重试')
    }
  }

  const loadCapabilities = async () => {
    try {
      const result = await capabilitiesRequest.run(getGovernanceCapabilitiesApi)
      if (!result) return
      governanceCapabilities.value = result.data
      if (!result.data.fieldPermission.read) selectedDataPermission.value = null
    } catch {
      message.error('治理能力加载失败，请稍后重试')
    }
  }

  /** 两处选择器共享角色目录，按服务端分页取完整数据。 */
  const loadRoles = async () => {
    try {
      const roles = await rolesRequest.run(async signal => {
        const pageSize = 200
        const { data } = await getRoleListApi({ page: 1, pageSize }, signal)
        const allRoles = [...data.list]
        for (let page = 2; allRoles.length < data.total; page++) {
          // eslint-disable-next-line no-await-in-loop -- 按页读取，避免打开选择器时并发请求整批角色。
          const { data: next } = await getRoleListApi(
            { page, pageSize },
            signal
          )
          if (!next.list.length) break
          allRoles.push(...next.list)
        }
        return allRoles
      })
      if (!roles) return
      roleList.value = roles
      loadedTabs.add('comparison')
    } catch {
      message.error('治理角色加载失败，请稍后重试')
    }
  }

  const openTemporaryGrant = () => {
    if (!governanceCapabilities.value.temporaryRoleGrant.write) return
    grantContextId = currentGrantScopeId()
    showTempAuthModal.value = true
    if (!loadedTabs.has('comparison') && !rolesRequest.loading.value)
      void loadRoles()
  }

  const refreshGrantChanges = async () => {
    if (activeTab.value === 'audit-log') {
      await Promise.all([loadTemporaryGrants(), loadAuditLogs()])
    } else {
      auditRequest.cancel()
      loadedTabs.delete('audit-log')
      await loadTemporaryGrants()
    }
  }

  /** 新的审计筛选从第一页检索服务端完整历史。 */
  const applyAuditFilter = () => {
    auditPage.value = 1
    void loadAuditLogs()
  }

  const tabRequests: Partial<
    Record<
      string,
      {
        loading: Readonly<Ref<boolean>>
        load: () => Promise<void>
        refresh?: () => Promise<unknown>
      }
    >
  > = {
    'data-permission': {
      loading: dataPolicyRequest.loading,
      load: loadDataPolicy,
      refresh: () => Promise.all([loadDataPolicy(), loadCapabilities()]),
    },
    'temp-auth': {
      loading: grantListRequest.loading,
      load: loadTemporaryGrants,
      refresh: () => {
        loadedTabs.delete('comparison')
        return Promise.all([loadTemporaryGrants(), loadCapabilities()])
      },
    },
    constraints: { loading: constraintRequest.loading, load: loadConstraints },
    'audit-log': { loading: auditRequest.loading, load: loadAuditLogs },
    comparison: { loading: rolesRequest.loading, load: loadRoles },
  }

  /** 仅重新读取当前标签涉及的数据。 */
  const handleRefresh = () => {
    if (activeTab.value === 'resources') return refresh()
    const currentTab = tabRequests[activeTab.value]
    return currentTab?.refresh?.() ?? currentTab?.load()
  }

  onMounted(loadCapabilities)
  watch(activeTab, tab => {
    const request = tabRequests[tab]
    if (request && !loadedTabs.has(tab) && !request.loading.value)
      void request.load()
  })
  const formOptions = computed<FormOption<PermissionFormData>[]>(() => {
    const options: FormOption<PermissionFormData>[] = [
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
        disabled: modalMode.value === 'edit',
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
    return options.map(option => ({
      ...option,
      disabled: !!formRef.value?.isSubmitting || option.disabled,
    }))
  })
  const formConfig = computed<FormConfig<PermissionFormData>>(() => ({
    layout: 'grid',
    grid: { cols: 2, gutter: 16 },
    labelPlacement: 'left',
    labelWidth: 100,
    showActions: false,
    preserveRemovedFields: true,
    onSubmit: handleSavePermission,
  }))
  const formRenderers: Record<string, FormRenderer> = {
    permissionCode: props =>
      h(NInput, props, {
        suffix: () =>
          modalMode.value === 'add'
            ? h(
                NButton,
                {
                  text: true,
                  size: 'small',
                  onClick: generateCode,
                  'aria-label': '生成权限编码',
                },
                () => h(C_Icon, { name: 'material-symbols:auto-fix', size: 14 })
              )
            : null,
      }),
    permissionStatus: props =>
      h(NSwitch, props, { checked: () => '启用', unchecked: () => '禁用' }),
  }
  /** 模型同步后再生成编码，避免联动结果被输入事件覆盖。 */
  function updatePermissionForm(model: PermissionFormData) {
    const typeChanged = model.type !== formData.type
    Object.assign(formData, model)
    if (typeChanged) handleTypeChange(model.type)
  }
  const tempAuthOptions = computed<FormOption<typeof tempAuthForm>[]>(() => [
    {
      prop: 'targetRole',
      disabled: () => !!tempAuthFormRef.value?.isSubmitting,
      label: '授予角色',
      type: 'select',
      children: compareRoleOptions.value,
      placeholder: '选择授权目标角色',
      attrs: { filterable: true, loading: rolesRequest.loading.value },
      rules: [PRESET_RULES.required('授予角色', 'change')],
    },
    {
      prop: 'userId',
      disabled: () => !!tempAuthFormRef.value?.isSubmitting,
      label: '目标成员',
      type: 'select',
      placeholder: '按昵称或账号搜索当前公司成员',
      source: {
        ...grantUsersSource,
        filters: { contextId: currentGrantScopeId() },
      },
      rules: [PRESET_RULES.required('目标成员', 'change')],
    },
    {
      prop: 'reason',
      disabled: () => !!tempAuthFormRef.value?.isSubmitting,
      label: '授权原因',
      type: 'textarea',
      placeholder: '请说明临时授权原因',
      rules: [PRESET_RULES.required('授权原因')],
      attrs: { rows: 2 },
    },
    {
      prop: 'dateRange',
      disabled: () => !!tempAuthFormRef.value?.isSubmitting,
      label: '有效期',
      type: 'datePicker',
      attrs: { type: 'datetimerange', style: { width: '100%' } },
      rules: [PRESET_RULES.required('有效期', 'change')],
    },
  ])
  const tempAuthConfig = computed<FormConfig<typeof tempAuthForm>>(() => ({
    labelPlacement: 'left',
    labelWidth: 100,
    showActions: false,
    onSubmit: handleSaveTempAuth,
  }))

  const { dataPermissionColumns, tempAuthColumns } = createGovernanceColumns({
    handleEditDataPermission: row => handleEditDataPermission(row),
    handleEditScope: row => handleEditScope(row),
    handleRevokeTempAuth: row => handleRevokeTempAuth(row),
    canEditScope: () => governanceCapabilities.value.dataScope.write,
    canReadFields: () => governanceCapabilities.value.fieldPermission.read,
    canEditFields: () => canEditFields.value,
    canRevoke: () =>
      governanceCapabilities.value.temporaryRoleGrant.revoke === true,
  })

  return {
    mockMode,
    governanceCapabilities,
    activeTab,
    handleRefresh,
    permissionImport,
    tableRef,
    formRef,
    tempAuthFormRef,
    resources: proxyRefs({
      exportLoading,
      searchForm,
      loading,
      hasActiveFilters,
      filteredData,
      searchResultText,
      tableColumns,
      permissionStats,
      tableActions,
      getModuleName,
      getTypeLabel,
      handleStatCardClick,
      clearFilter,
      clearAllFilters,
      handleExport,
      handleSave,
      handleRowDelete,
    }),
    resourceEditor: proxyRefs({
      visible: showModal,
      mode: modalMode,
      data: formData,
      title: modalTitle,
      open: openPermissionModal,
      close: closePermissionModal,
      options: formOptions,
      config: formConfig,
      renderers: formRenderers,
      update: updatePermissionForm,
    }),
    resourceDetail: proxyRefs({
      visible: showPermissionDetail,
      loading: detailLoading,
      current: currentPermission,
      config: detailConfig,
      open: handleViewDetail,
      close: handleDetailClose,
    }),
    dataPolicy: proxyRefs({
      loading: dataPolicyRequest.loading,
      rows: dataPermissionList,
      selected: selectedDataPermission,
      canEditFields,
      add: handleAddDataPermission,
      saveFields: handleSaveFieldPermissions,
      columns: dataPermissionColumns,
      rowKey: getDataPermissionRowKey,
    }),
    temporaryGrants: proxyRefs({
      loading: grantListRequest.loading,
      load: loadTemporaryGrants,
      visible: showTempAuthModal,
      open: openTemporaryGrant,
      rows: tempAuthList,
      page: tempAuthPage,
      total: tempAuthTotal,
      form: tempAuthForm,
      activeCount: activeTempAuthCount,
      options: tempAuthOptions,
      config: tempAuthConfig,
      columns: tempAuthColumns,
      rowKey: getTempAuthorizationRowKey,
    }),
    constraints: proxyRefs({
      loading: constraintRequest.loading,
      readOnly: readOnlyConstraints,
      mutualExclusion: mutualExclusionConstraints,
      inheritance: inheritanceConstraints,
    }),
    audit: proxyRefs({
      loading: auditRequest.loading,
      load: loadAuditLogs,
      filter: auditFilter,
      page: auditPage,
      total: auditTotal,
      target: auditTarget,
      applyFilter: applyAuditFilter,
      rows: filteredAuditLogs,
      actionOptions: auditActionOptions,
      targetOptions: auditTargetOptions,
    }),
    comparison: proxyRefs({
      loading: rolesRequest.loading,
      roleA: compareRoleA,
      roleB: compareRoleB,
      result: comparisonResult,
      roleOptions: compareRoleOptions,
      compare: handleCompare,
    }),
  }
}
