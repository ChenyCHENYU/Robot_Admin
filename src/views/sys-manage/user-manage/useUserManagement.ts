/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-10-08
 * @FilePath: \Robot_Admin\src\views\sys-manage\user-manage\useUserManagement.ts
 * @Description: 页面状态、表单及请求控制，模板只负责展示和事件绑定
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import { NTreeSelect } from 'naive-ui/es'

import type {
  UserData,
  UserFormData,
  DeptData,
  DeptTreeOption,
  SearchForm,
  RoleData,
} from '@/api/user-manage.contract'
import {
  getUserListApi,
  getDeptListApi,
  getUserRolesApi,
  createUserApi,
  updateUserApi,
  deleteUserApi,
  updateUserStatusApi,
} from '@/api/user-manage'
import { createUserActions, createUserColumns } from './d_columns'
import { createUserRoleOptions } from './d_roleOptions'
import { useUserPasswordReset } from './useUserPasswordReset'
import {
  type FormOption,
  type FormConfig,
  type FormRenderer,
} from '@robot-admin/naive-ui-components/C_Form'
import {
  useFormModalEditor,
  type FormModalMode,
} from '@robot-admin/naive-ui-components/C_FormModal'
import { useLatestRequest } from '@/composables/useLatestRequest'
import { isMockDataMode } from '@/config/dataMode'
import { s_userStore } from '@/stores/user'
import {
  getMockCompanies,
  getMockCompanyRoles,
  getMockDirectoryUser,
  validateMockMemberships,
} from '@/api/auth.mock-directory'

import type { TreeExpose } from '@robot-admin/naive-ui-components/C_Tree'
import '@robot-admin/naive-ui-components/C_Tree/style.css'
import type { ActionItem } from '@robot-admin/naive-ui-components'
import type { TableInstance } from '@robot-admin/naive-ui-components/C_Table'
import {
  USER_FORM_RULES,
  DEFAULT_USER_FORM_DATA,
  UI_CONFIG,
  COMPONENT_CONFIG,
  findDeptById,
  findDeptByType,
  getUserTypeConfig,
  getUserStatusConfig,
  convertDeptListToTreeOptions,
} from './data'

/** 创建用户管理页面的独立状态与业务行为。 */
export function useUserManagement() {
  const message = useMessage()
  const dialog = useDialog()
  const mockMode = isMockDataMode()
  const userStore = s_userStore()
  const contextId = () => userStore.activeContext?.id
  const passwordReset = useUserPasswordReset(contextId, () => loadUsers())
  const companyOptions = getMockCompanies().map(company => ({
    label: `${company.tenantName} · ${company.companyName}`,
    value: company.id,
  }))
  const companyRoleOptions = getMockCompanyRoles().map(role => ({
    label: role.name,
    value: role.id,
  }))
  const getCompanyName = (contextId: string) =>
    companyOptions.find(item => item.value === contextId)?.label ?? contextId
  const getCompanyRoleName = (roleId: string) =>
    companyRoleOptions.find(item => item.value === roleId)?.label ?? roleId
  const { editor, open } = useFormModalEditor<UserFormData>(handleSaveUser)
  const { model: formData, mode: modalMode } = editor
  let editorContext: string | undefined
  const userType = computed(() => formData.value?.userType ?? 'internal')
  const memberships = computed(() => formData.value?.memberships ?? [])

  watch(contextId, editor.close, { flush: 'sync' })

  const getUserMemberships = (username: string) =>
    getMockDirectoryUser(username)?.memberships ?? []
  const getCompanyOptions = (currentId: string) =>
    companyOptions.filter(
      option =>
        option.value === currentId ||
        !memberships.value.some(item => item.contextId === option.value)
    )
  const updateMembership = (
    contextId: string,
    patch: Partial<UserFormData['memberships'][number]>
  ) => ({
    memberships: memberships.value.map(item =>
      item.contextId === contextId ? { ...item, ...patch } : item
    ),
  })
  const setPrimaryMembership = (contextId: string) => ({
    memberships: memberships.value.map(item => ({
      ...item,
      isPrimary: item.contextId === contextId,
    })),
  })
  /** 删除主公司后由首个剩余公司继任，继续满足唯一主公司的约束。 */
  const removeCompanyMembership = (contextId: string) => {
    const removed = memberships.value.find(item => item.contextId === contextId)
    const remaining = memberships.value.filter(
      item => item.contextId !== contextId
    )
    return {
      memberships: removed?.isPrimary
        ? remaining.map((item, itemIndex) => ({
            ...item,
            isPrimary: itemIndex === 0,
          }))
        : remaining,
    }
  }
  const addCompanyMembership = (): Pick<UserFormData, 'memberships'> => {
    const available = companyOptions.find(
      option => !memberships.value.some(item => item.contextId === option.value)
    )
    return {
      memberships: available
        ? [
            ...memberships.value,
            {
              contextId: available.value,
              isPrimary: !memberships.value.length,
              roleId: 'auditor',
            },
          ]
        : memberships.value,
    }
  }

  // ==================== 响应式数据 ====================
  const { loading, run: runLatestUserRequest } = useLatestRequest()
  const showUserDetail = ref(false)
  const userTableRef = ref<TableInstance<UserData> | null>(null)
  const deptTreeRef = ref<TreeExpose<DeptData> | null>(null)
  const expandedDeptKeys = ref<string[]>([])
  const selectedDeptKeys = ref<string[]>([])
  const selectedUsers = ref<string[]>([])
  const isAllExpanded = ref(false)
  const currentUser = ref<UserData | null>(null)

  const userList = reactive<UserData[]>([])
  const deptList = reactive<DeptData[]>([])
  const userRoles = ref<RoleData[]>([])
  const userRoleOptions = computed(() => createUserRoleOptions(userRoles.value))

  const searchForm = reactive<SearchForm>({
    keyword: '',
    status: null,
    roleId: null,
    deptId: null,
    userType: null,
  })

  const pagination = reactive({
    page: 1,
    pageSize: 20,
    itemCount: 0,
    showSizePicker: true,
    pageSizes: [10, 20, 50, 100],
    showQuickJumper: true,
  })

  // ==================== 计算属性 ====================
  // 展开按钮的文案由部门树状态决定；通用操作沿用语义预设。
  const toolbarActions = computed<ActionItem[]>(() => [
    {
      key: 'add',
      label: '新增用户',
      onClick: () => handleAddUserModal(),
    },
    {
      key: 'expand',
      label: isAllExpanded.value ? '收起全部' : '展开全部',
      icon: COMPONENT_CONFIG.icons.tree,
      onClick: expandAll,
    },
    { key: 'refresh', onClick: refreshData },
  ])

  // 批量操作按钮配置
  const batchActions = computed<ActionItem[]>(() => [
    {
      key: 'toggle',
      label: '批量操作',
      icon: COMPONENT_CONFIG.icons.toggle,
      type: 'warning',
      onClick: () => handleBatchOperation('toggle'),
    },
    {
      key: 'delete',
      label: '批量删除',
      icon: COMPONENT_CONFIG.icons.delete,
      onClick: () => handleBatchOperation('delete'),
    },
  ])

  const selectedDept = computed(() => {
    if (!selectedDeptKeys.value.length) return null
    return findDeptById(deptList, selectedDeptKeys.value[0])
  })

  const deptIconConfig = computed(() => ({
    typeMap: { dept: 'mdi:office-building', external: 'mdi:account-group' },
    colorMap: { dept: '#1890ff', external: '#52c41a' },
  }))

  const filteredRoleOptions = computed(() =>
    createUserRoleOptions(userRoles.value, userType.value)
  )

  const deptTreeOptions = computed((): DeptTreeOption[] =>
    convertDeptListToTreeOptions(deptList)
  )

  // ==================== 辅助函数 ====================
  const getRowClassName = (row: UserData) =>
    row.status === 0 ? 'disabled-row' : ''
  const rowKey = (row: UserData) => row.id

  // ==================== 渲染函数 ====================
  // ==================== 表格操作配置 ====================
  const tableActions = createUserActions({
    view: row => handleViewUser(row),
    edit: row => handleEditUser(row),
    delete: row => handleDeleteUser(row.id),
    toggle: row => handleToggleUserStatus(row),
    reset: row => passwordReset.open(row),
  })

  // ==================== 表格列配置 ====================
  // ==================== 用户详情字段配置 ====================
  const getUserDetailFields = (user: UserData) => [
    {
      key: 'username',
      label: '用户名',
      value: user.username,
      component: 'div',
      props: { class: { 'disabled-text': user.status === 0 } },
    },
    {
      key: 'nickname',
      label: '昵称',
      value: user.nickname,
      component: 'div',
      props: { class: { 'disabled-text': user.status === 0 } },
    },
    {
      key: 'userType',
      label: '用户类型',
      value: getUserTypeConfig(user.userType).text,
      component: NTag,
      props: {
        type: getUserTypeConfig(user.userType).type,
        size: 'small',
        class: { 'disabled-tag': user.status === 0 },
      },
    },
    {
      key: 'email',
      label: '邮箱',
      value: user.email || '-',
      component: 'div',
      props: { class: { 'disabled-text': user.status === 0 } },
    },
    {
      key: 'phone',
      label: '手机号',
      value: user.phone || '-',
      component: 'div',
      props: { class: { 'disabled-text': user.status === 0 } },
    },
    {
      key: 'deptName',
      label: '公司主部门',
      help: '仅维护当前公司成员的主部门，其他公司独立保存',
      value: user.deptName || '-',
      component: NTag,
      props: {
        type: 'info',
        size: 'small',
        class: { 'disabled-tag': user.status === 0 },
      },
    },
    ...(user.userType === 'external'
      ? [
          {
            key: 'companyName',
            label: '公司名称',
            value: user.companyName || '-',
            component: 'div',
            props: { class: { 'disabled-text': user.status === 0 } },
          },
          {
            key: 'contactPerson',
            label: '联系人',
            value: user.contactPerson || '-',
            component: 'div',
            props: { class: { 'disabled-text': user.status === 0 } },
          },
        ]
      : []),
    {
      key: 'status',
      label: '本公司成员状态',
      value: getUserStatusConfig(user.status).text,
      component: NTag,
      props: { type: getUserStatusConfig(user.status).type, size: 'small' },
    },
  ]

  const getTimeFields = (user: UserData) => [
    { key: 'createTime', label: '创建时间', value: user.createTime },
    ...(user.updateTime
      ? [{ key: 'updateTime', label: '更新时间', value: user.updateTime }]
      : []),
    ...(user.lastLoginTime
      ? [{ key: 'lastLoginTime', label: '最后登录', value: user.lastLoginTime }]
      : []),
  ]

  // ==================== 表单字段配置 ====================
  const formOptions = computed<FormOption<UserFormData>[]>(() => [
    {
      prop: 'userType',
      show: mockMode,
      rules: USER_FORM_RULES.userType,
      label: '用户类型',
      type: 'select',
      children: UI_CONFIG.userType,
      placeholder: '请选择用户类型',
    },
    {
      prop: 'username',
      rules: USER_FORM_RULES.username,
      label: '用户名',
      type: 'input',
      disabled: modalMode.value === 'edit',
      help:
        modalMode.value === 'edit'
          ? '用户名作为登录凭证，创建后不可修改'
          : undefined,
      attrs: {
        placeholder: '请输入用户名',
      },
    },
    {
      prop: 'nickname',
      rules: USER_FORM_RULES.nickname,
      label: '昵称',
      type: 'input',
      attrs: { placeholder: '请输入昵称' },
    },
    {
      prop: 'email',
      rules: USER_FORM_RULES.email,
      label: '邮箱',
      type: 'input',
      attrs: { placeholder: '请输入邮箱' },
    },
    {
      prop: 'phone',
      rules: USER_FORM_RULES.phone,
      label: '手机号',
      type: 'input',
      attrs: { placeholder: '请输入手机号' },
    },
    {
      prop: 'deptId',
      rules: USER_FORM_RULES.deptId,
      label: '公司主部门',
      help: '仅维护当前公司成员的主部门，其他公司独立保存',
      type: 'treeSelect',
      attrs: {
        options: deptTreeOptions.value,
        placeholder: '请选择部门',
        clearable: true,
        checkStrategy: 'child',
        keyField: 'id',
        labelField: 'name',
        childrenField: 'children',
      },
      show: !mockMode || userType.value === 'internal',
    },
    {
      prop: 'companyName',
      rules: USER_FORM_RULES.companyName,
      label: '公司名称',
      type: 'input',
      attrs: { placeholder: '请输入公司名称' },
      show: mockMode && userType.value === 'external',
    },
    {
      prop: 'contactPerson',
      rules: USER_FORM_RULES.contactPerson,
      label: '联系人',
      type: 'input',
      attrs: { placeholder: '请输入联系人' },
      show: mockMode && userType.value === 'external',
    },
    {
      prop: 'roleIds',
      rules: USER_FORM_RULES.roleIds,
      label: '用户角色',
      type: 'select',
      children: filteredRoleOptions.value,
      placeholder: '请选择角色',
      attrs: {
        multiple: true,
        clearable: true,
      },
    },
    {
      prop: 'password',
      rules: USER_FORM_RULES.password,
      label: '初始密码',
      type: 'input',
      attrs: {
        type: 'password',
        placeholder: '请输入初始密码',
        showPasswordOn: 'click',
      },
      show: modalMode.value === 'create',
    },
    {
      prop: 'status',
      rules: USER_FORM_RULES.status,
      label: '本公司成员状态',
      type: 'userStatus',
      attrs: {
        checkedValue: 1,
        uncheckedValue: 0,
      },
    },
    {
      prop: 'remark',
      label: '备注',
      type: 'textarea',
      placeholder: '请输入备注信息',
      attrs: { rows: 3 },
      layout: { span: 2 },
    },
  ])
  const formRenderers: Record<string, FormRenderer> = {
    treeSelect: props => h(NTreeSelect, props),
    userStatus: props =>
      h(NSwitch, props, { checked: () => '正常', unchecked: () => '禁用' }),
  }
  const formConfig: FormConfig<UserFormData> = {
    layout: 'grid',
    grid: { cols: 2, gutter: 16 },
    labelPlacement: 'left',
    labelWidth: 100,
    showActions: false,
    preserveRemovedFields: true,
  }
  const editorState = {
    ...editor,
    /** 类型切换时同步重置依赖字段，旧草稿中的角色和部门不带入新类型。 */
    setModel(model: UserFormData) {
      if (model.userType === userType.value) {
        editor.setModel(model)
        return
      }
      editor.setModel({
        ...model,
        ...(model.userType === 'external'
          ? { deptId: findDeptByType(deptList, 'external')?.id ?? null }
          : { deptId: null, companyName: '', contactPerson: '' }),
        roleIds: [],
      })
    },
  }

  let batchRunning = false
  /** 确认框使用当前公司及选中行的快照，整批结束后读取实际结果。 */
  const handleBatchOperation = (operation: 'delete' | 'toggle') => {
    if (batchRunning) return
    const ids = new Set(selectedUsers.value)
    if (!ids.size) {
      message.warning('请先选择用户')
      return
    }
    const targets = userList
      .filter(row => ids.has(row.id))
      .map(({ id, status, membershipRevision }) => ({
        id,
        status,
        membershipRevision,
      }))
    if (targets.length !== ids.size) {
      message.warning('选中的用户已不在当前列表，请重新选择')
      return
    }
    const contextId = userStore.activeContext?.id
    const { token } = userStore
    const isCurrent = () =>
      userStore.activeContext?.id === contextId && userStore.token === token
    const deleting = operation === 'delete'
    const config = COMPONENT_CONFIG.batchConfig[operation]
    dialog[config.type]({
      title: config.title,
      content: config.content.replace(
        '选中的用户',
        `选中的 ${targets.length} 个用户`
      ),
      positiveText: '确认',
      negativeText: '取消',
      onPositiveClick: async () => {
        if (batchRunning) return false
        if (!isCurrent()) return
        batchRunning = true
        try {
          const results = await Promise.allSettled(
            targets.map(async row =>
              deleting
                ? deleteUserApi(row.id, row.membershipRevision, contextId)
                : updateUserStatusApi(
                    row.id,
                    row.status === 1 ? 0 : 1,
                    row.membershipRevision,
                    contextId
                  )
            )
          )
          if (!isCurrent()) return
          const failed = results.filter(result => result.status === 'rejected')
          if (failed.length !== results.length) {
            userTableRef.value?.clearSelection()
            selectedUsers.value = []
          }
          if (failed.length) {
            const [{ reason }] = failed
            const summary = `批量${deleting ? '删除' : '操作'}成功 ${results.length - failed.length} 项，失败 ${failed.length} 项`
            message.error(
              reason instanceof Error
                ? `${summary}，${reason.message}`
                : summary
            )
          } else {
            message.success(`批量${deleting ? '删除' : '操作'}成功`)
          }
          await loadUsers()
        } finally {
          batchRunning = false
        }
      },
    })
  }
  // ==================== 事件处理函数 ====================
  const handleDeptSelect = (_node: unknown, keys: (string | number)[]) => {
    selectedDeptKeys.value = keys.map(k => String(k))
    searchForm.deptId = keys.length > 0 ? String(keys[0]) : null
    handleSearch()
  }

  const handleSearch = () => {
    pagination.page = 1
    loadUsers()
  }

  const handlePaginationChange = async (page: number, pageSize: number) => {
    pagination.page = page
    pagination.pageSize = pageSize
    await loadUsers()
  }

  /** 通过组件公开事件接收选中键，批量操作使用独立快照。 */
  const handleSelectionChange = (keys: (string | number)[]) => {
    selectedUsers.value = keys.map(String)
  }

  const expandAll = () => {
    if (isAllExpanded.value) {
      deptTreeRef.value?.collapseAll()
      isAllExpanded.value = false
    } else {
      deptTreeRef.value?.expandAll()
      isAllExpanded.value = true
    }
  }

  const refreshData = async () => {
    await Promise.all([loadUsers(), loadDepts(), loadUserRoles()])
    message.success('刷新成功')
  }

  const handleAddUserModal = (deptId?: string) => {
    editorContext = contextId()
    const department = deptId
      ? findDeptById(deptList, deptId)
      : selectedDept.value
    open(
      {
        ...DEFAULT_USER_FORM_DATA,
        deptId: deptId ?? department?.id ?? null,
        userType: department?.type === 'external' ? 'external' : 'internal',
        memberships: [
          {
            contextId: editorContext ?? companyOptions[0].value,
            isPrimary: true,
            roleId: 'auditor',
          },
        ],
      },
      '新增用户',
      'create'
    )
  }

  const handleEditUser = (user: UserData) => {
    editorContext = contextId()
    open(
      {
        ...DEFAULT_USER_FORM_DATA,
        id: user.id,
        revision: user.revision,
        membershipRevision: user.membershipRevision,
        username: user.username,
        nickname: user.nickname,
        email: user.email || '',
        phone: user.phone || '',
        userType: user.userType ?? 'internal',
        deptId: user.deptId ?? null,
        roleIds: user.roleIds || [],
        status: user.status,
        remark: user.remark || '',
        companyName: user.companyName || '',
        contactPerson: user.contactPerson || '',
        memberships: getUserMemberships(user.username).map(item => ({
          ...item,
        })),
      },
      '编辑用户',
      'edit'
    )
  }

  const handleViewUser = (user: UserData) => {
    currentUser.value = user
    showUserDetail.value = true
  }

  const handleToggleUserStatus = async (user: UserData) => {
    const newStatus = user.status === 1 ? 0 : 1
    const statusText = newStatus === 1 ? '启用' : '禁用'

    try {
      await updateUserStatusApi(
        user.id,
        newStatus,
        user.membershipRevision,
        userStore.activeContext?.id
      )
      await loadUsers()
      message.success(`${statusText}成功`)
    } catch (error) {
      message.error(
        error instanceof Error ? error.message : `${statusText}失败`
      )
    }
  }

  const handleDeleteUser = async (id: string) => {
    try {
      const row = userList.find(user => user.id === id)
      if (!row) throw new Error('用户快照已失效，请刷新后重试')
      await deleteUserApi(
        id,
        row.membershipRevision,
        userStore.activeContext?.id
      )
      message.success('删除成功')
      await loadUsers()
    } catch {
      message.error('删除失败')
    }
  }

  /** 弹窗关闭或换公司后，旧请求不再刷新新会话。 */
  const captureEditorSession = () => {
    const session = editor.sessionKey?.value
    const context = editorContext
    return () =>
      editor.visible.value &&
      editor.sessionKey?.value === session &&
      contextId() === context
  }

  /** 修改必须带用户标识，两种操作都使用打开时的公司。 */
  function writeUser(model: UserFormData, mode: FormModalMode) {
    const draft = { ...model, contextId: editorContext }
    if (mode === 'create') return createUserApi(draft)
    if (!draft.id) throw new Error('用户ID不存在')
    return updateUserApi(draft.id, draft)
  }

  /** 提交已校验的用户与公司归属快照。 */
  async function handleSaveUser(
    model: UserFormData,
    mode: FormModalMode
  ): Promise<boolean> {
    const current = captureEditorSession()
    if (!current()) return false
    if (mockMode) validateMockMemberships(model.memberships)
    await writeUser(model, mode)
    if (!current()) return false
    message.success(mode === 'create' ? '添加成功' : '修改成功')
    await loadUsers()
    if (current() && currentUser.value?.id === model.id) {
      const updated = userList.find(user => user.id === model.id)
      if (updated) currentUser.value = { ...updated }
    }
    return current()
  }

  // ==================== 数据加载 ====================
  const loadUsers = async () => {
    try {
      const params = {
        ...searchForm,
        page: pagination.page,
        pageSize: pagination.pageSize,
        contextId: mockMode ? userStore.activeContext?.id : undefined,
      }
      const response = await runLatestUserRequest(signal =>
        getUserListApi(params, signal)
      )
      if (!response) return
      userList.length = 0
      userList.push(...response.data.list)
      pagination.itemCount = response.data.total
    } catch {
      message.error('加载用户列表失败')
    }
  }

  const loadDepts = async () => {
    try {
      const response = await getDeptListApi()
      deptList.length = 0
      deptList.push(...response.data)
    } catch {
      message.error('加载部门列表失败')
    }
  }

  const loadUserRoles = async () => {
    try {
      const response = await getUserRolesApi()
      userRoles.value = response.data
    } catch {
      message.error('加载角色列表失败')
    }
  }

  // 生命周期
  onMounted(async () => {
    await Promise.all([loadUsers(), loadDepts(), loadUserRoles()])
  })

  const userColumns = createUserColumns()

  return {
    mockMode,
    resetPasswordFormRef: passwordReset.form,
    userTableRef,
    deptTreeRef,
    passwordReset: passwordReset.panel,
    userRoleOptions,
    membership: {
      companyOptions,
      companyRoleOptions,
      getCompanyName,
      getCompanyRoleName,
      getUserMemberships,
      getCompanyOptions,
      updateMembership,
      setPrimaryMembership,
      removeCompanyMembership,
      addCompanyMembership,
    },
    ledger: proxyRefs({
      loading,
      selected: selectedUsers,
      rows: userList,
      searchModel: searchForm,
      pagination,
      toolbar: toolbarActions,
      batchActions,
      rowClass: getRowClassName,
      rowKey,
      actions: tableActions,
      search: handleSearch,
      changePage: handlePaginationChange,
      changeSelection: handleSelectionChange,
      columns: userColumns,
    }),
    departments: proxyRefs({
      rows: deptList,
      expanded: expandedDeptKeys,
      selected: selectedDeptKeys,
      current: selectedDept,
      iconConfig: deptIconConfig,
      select: handleDeptSelect,
    }),
    editor: proxyRefs({
      state: editorState,
      options: formOptions,
      renderers: formRenderers,
      config: formConfig,
    }),
    inspection: proxyRefs({
      visible: showUserDetail,
      user: currentUser,
      fields: getUserDetailFields,
      getTimeFields,
    }),
  }
}
