/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-10-06
 * @FilePath: \Robot_Admin\src\views\sys-manage\menu-manage\useMenuManagement.ts
 * @Description: 菜单工作区状态、校验、请求与导航缓存同步
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */

import type { FormItemRule, DialogReactive, DialogOptions } from 'naive-ui/es'
import {
  defineActions,
  useFormModalEditor,
} from '@robot-admin/naive-ui-components/workflows'
import type {
  ActionItem,
  DropInfo,
  FormConfig,
  FormModalMode,
  TreeExpose,
} from '@robot-admin/naive-ui-components'
import type { ApiResponse } from '@/api/management.contract'
import { useTreeSearchExpansion } from '../shared/useTreeSearchExpansion'
import { useLatestRequest } from '@/composables/useLatestRequest'
import { isMockDataMode } from '@/config/dataMode'
import { s_userStore } from '@/stores/user'
import { s_permissionStore } from '@/stores/permission'
import { filterMenus, getParentOptions } from './d_menuTree'
import { useMenuNavigationSync } from './useMenuNavigationSync'
import { DEFAULT_FORM_DATA, MENU_STATUS_CONFIGS } from './data'
import type {
  MenuData,
  MenuFormData,
  ButtonPermission,
} from '@/api/menu-manage.contract'
import { flattenMenus, findMenu, validateMenuDraft } from '@/api/d_menu'
import {
  getMenuListApi,
  getButtonPermissionsApi,
  addMenuApi,
  updateMenuApi,
  deleteMenuApi,
  moveMenuApi,
  addButtonPermissionApi,
  updateButtonPermissionApi,
  deleteButtonPermissionApi,
} from '@/api/menu-manage'

const describeError = (error: unknown, fallback: string): string =>
  error instanceof Error ? error.message : fallback

const checkResponse = <T>(response: ApiResponse<T>): T => {
  if (!['0', '200'].includes(String(response.code)))
    throw new Error(response.msg || '请求失败')
  return response.data
}

export const useMenuManagement = () => {
  const message = useMessage()
  const dialog = useDialog()
  const confirms = new Set<DialogReactive>()
  const confirmDeletion = (options: DialogOptions) => {
    const confirm = dialog.warning({
      ...options,
      onPositiveClick: event =>
        confirms.has(confirm) ? options.onPositiveClick?.(event) : false,
      onAfterLeave: () => confirms.delete(confirm),
    })
    confirms.add(confirm)
  }
  const dismissConfirms = () => {
    for (const confirm of confirms) confirm.destroy()
    confirms.clear()
  }
  let alive = true
  onScopeDispose(() => {
    alive = false
    dismissConfirms()
  })
  const userStore = s_userStore()
  const permissionStore = s_permissionStore()
  const currentContextId = () => userStore.activeContext?.id || 'default'
  const captureSession = () => {
    const generation = permissionStore.requestGeneration
    const context = currentContextId()
    return () =>
      alive &&
      permissionStore.requestGeneration === generation &&
      currentContextId() === context
  }
  const menuRequest = useLatestRequest()
  const buttonRequest = useLatestRequest()
  const { loading } = menuRequest
  const { loading: permissionsLoading } = buttonRequest
  const loadError = ref('')
  const permissionsError = ref('')
  const { editor, open } = useFormModalEditor(submitDraft)
  const mutating = ref(false)
  const navigation = useMenuNavigationSync(() => busy.value)
  const searchPattern = ref('')
  const treeRef = ref<TreeExpose<MenuData> | null>(null)
  const menuList = ref<MenuData[]>([])
  const selectedId = ref<string | null>(null)
  const buttonPermissions = ref<ButtonPermission[]>([])
  const formData = computed(() => editor.model.value ?? DEFAULT_FORM_DATA)
  const allMenus = computed(() => flattenMenus(menuList.value))
  const selectedMenu = computed(() =>
    findMenu(menuList.value, selectedId.value)
  )
  const filteredMenuList = computed(() =>
    filterMenus(menuList.value, searchPattern.value)
  )
  const parentMenuOptions = computed(() =>
    getParentOptions(menuList.value, formData.value)
  )
  const busy = computed(
    () => editor.loading.value || mutating.value || navigation.syncing
  )
  const stats = computed(() => ({
    directories: allMenus.value.filter(menu => menu.type === 'directory')
      .length,
    pages: allMenus.value.filter(menu => menu.type === 'menu').length,
    cached: allMenus.value.filter(
      menu => menu.type === 'menu' && menu.keepAlive
    ).length,
  }))
  const breadcrumbs = computed(() => {
    const names: string[] = []
    let node = selectedMenu.value
    const visited = new Set<string>()
    while (node && !visited.has(node.id)) {
      visited.add(node.id)
      names.unshift(node.name)
      node = findMenu(menuList.value, node.parentId)
    }
    return names
  })
  const selectedPath = computed(() => {
    const segments: string[] = []
    const visited = new Set<string>()
    let node = selectedMenu.value
    while (node && !visited.has(node.id)) {
      visited.add(node.id)
      segments.unshift(node.path || '')
      node = findMenu(menuList.value, node.parentId)
    }
    return segments
      .reduce(
        (parent, path) => (path.startsWith('/') ? path : `${parent}/${path}`),
        ''
      )
      .replace(/\/{2,}/g, '/')
  })
  /** 字段级规则使用组件当前模型，复用原有领域约束。 */
  const fieldRules = (
    field: keyof MenuFormData,
    model: MenuFormData
  ): FormItemRule[] => [
    {
      trigger: ['input', 'blur', 'change'],
      validator: () => {
        const error = validateMenuDraft(
          model,
          menuList.value,
          buttonPermissions.value
        )[field]
        return error ? new Error(error) : true
      },
    },
  ]
  const menuIconConfig = {
    typeMap: {
      directory: 'mdi:folder-outline',
      menu: 'mdi:file-document-outline',
      button: 'mdi:shield-key-outline',
    },
  }
  const treeActions = [
    {
      key: 'add',
      text: '新增下级',
      icon: 'mdi:plus',
      show: (node: { type?: unknown }) =>
        node.type === 'directory' && !busy.value,
    },
    {
      key: 'edit',
      text: '编辑',
      icon: 'mdi:pencil-outline',
      show: () => !busy.value,
    },
    {
      key: 'delete',
      text: '删除',
      icon: 'mdi:delete-outline',
      type: 'error' as const,
      show: () => !busy.value,
    },
  ]
  const getMenuTypeText = (type: MenuData['type']) =>
    ({ directory: '目录', menu: '页面', button: '按钮' })[type]
  const getMenuTypeColor = (type: MenuData['type']) =>
    (({ directory: 'info', menu: 'success', button: 'warning' }) as const)[type]

  const loadPermissions = async (): Promise<void> => {
    const id =
      selectedMenu.value?.type === 'menu' ? selectedMenu.value.id : undefined
    buttonRequest.cancel()
    buttonPermissions.value = []
    permissionsError.value = ''
    if (!id) return
    const isCurrent = captureSession()
    try {
      const response = await buttonRequest.run(signal =>
        getButtonPermissionsApi(id, signal)
      )
      if (response && isCurrent() && selectedId.value === id)
        buttonPermissions.value = checkResponse(response)
    } catch (error) {
      if (isCurrent() && selectedId.value === id)
        permissionsError.value = describeError(error, '加载按钮权限失败')
    }
  }
  watch(selectedId, () => {
    void loadPermissions()
  })

  const selectMenu = async (id: string): Promise<void> => {
    selectedId.value = id
    await nextTick()
    if (selectedId.value !== id) return
    treeRef.value?.selectNode(id)
    if (treeRef.value) {
      // C_Tree 的公开 exposed refs 在组件实例上自动解包。
      const ancestorIds: string[] = []
      let parent = findMenu(
        menuList.value,
        findMenu(menuList.value, id)?.parentId
      )
      while (parent && !ancestorIds.includes(parent.id)) {
        ancestorIds.push(parent.id)
        parent = findMenu(menuList.value, parent.parentId)
      }
      treeRef.value.expandedKeys = [
        ...new Set([...treeRef.value.expandedKeys, ...ancestorIds]),
      ]
    }
  }
  const handleNodeSelect = (_node: unknown, keys: (string | number)[]) => {
    selectedId.value = keys[0] == null ? null : String(keys[0])
  }
  useTreeSearchExpansion(
    searchPattern,
    () => menuList.value,
    () => treeRef.value,
    () => {
      if (selectedId.value) void selectMenu(selectedId.value)
    }
  )
  const expanded = ref(false)
  const toggleExpansion = () => {
    expanded.value = !expanded.value
    if (expanded.value) treeRef.value?.expandAll()
    else treeRef.value?.collapseAll()
  }

  const chooseSelection = (): string | undefined =>
    findMenu(menuList.value, selectedId.value)?.id ||
    findMenu(menuList.value, 'sys-menu-manage')?.id ||
    menuList.value[0]?.id

  const loadMenus = async (): Promise<boolean> => {
    const isCurrent = captureSession()
    loadError.value = ''
    try {
      const contextId = currentContextId()
      const response = await menuRequest.run(signal =>
        getMenuListApi(signal, contextId)
      )
      if (!response || !isCurrent()) return false
      menuList.value = checkResponse(response)
      const id = chooseSelection()
      if (id) await selectMenu(id)
      else selectedId.value = null
      return true
    } catch (error) {
      if (isCurrent()) loadError.value = describeError(error, '加载菜单失败')
      return false
    }
  }
  const refreshMenus = async () => {
    const isCurrent = captureSession()
    if (await loadMenus()) {
      if (!isCurrent()) return
      await loadPermissions()
      if (isCurrent()) message.success('菜单已刷新')
    }
  }
  /** 由字段类型决定标题，菜单和权限统一使用同一个提交入口。 */
  const openDraft = (draft: MenuFormData, mode: FormModalMode = 'create') => {
    const action = mode === 'create' ? '新增' : '编辑'
    const subject = draft.type === 'button' ? '按钮权限' : '菜单'
    open(draft, action + subject, mode)
  }
  const handleAddMenu = (parentId?: string) => {
    if (busy.value) return
    const sort =
      ((parentId
        ? findMenu(menuList.value, parentId)?.children
        : menuList.value
      )?.length || 0) + 1
    openDraft({ ...DEFAULT_FORM_DATA, parentId: parentId || null, sort })
  }
  const handleAddPermission = () => {
    const menu = selectedMenu.value
    if (
      !menu ||
      menu.type !== 'menu' ||
      busy.value ||
      permissionsLoading.value ||
      permissionsError.value
    )
      return
    openDraft({ ...DEFAULT_FORM_DATA, type: 'button', parentId: menu.id })
  }
  const handleEditMenu = (menu: MenuData) => {
    if (busy.value) return
    openDraft(
      {
        ...DEFAULT_FORM_DATA,
        ...menu,
        path: menu.path || '',
        component: menu.component || '',
        icon: menu.icon || '',
        permission: menu.permission || '',
        remark: menu.remark || '',
        keepAlive: menu.keepAlive === true,
      },
      'edit'
    )
  }
  const handleEditPermission = (permission: ButtonPermission) => {
    if (busy.value) return
    openDraft(
      {
        ...DEFAULT_FORM_DATA,
        id: permission.id,
        revision: permission.revision,
        name: permission.name,
        type: 'button',
        parentId: permission.menuId,
        permission: permission.permission,
        remark: permission.remark || '',
      },
      'edit'
    )
  }
  const snapshotDraft = (model: MenuFormData): MenuFormData => ({
    name: model.name.trim(),
    type: model.type,
    parentId: model.parentId,
    path: model.path.trim(),
    component: model.component.trim(),
    icon: model.icon.trim(),
    permission: model.permission.trim(),
    sort: model.sort,
    status: model.status,
    hidden: model.hidden,
    keepAlive: model.keepAlive,
    remark: model.remark.trim(),
    ...(model.id ? { id: model.id, revision: model.revision } : {}),
  })
  const saveDraft = async (
    draft: MenuFormData,
    contextId: string
  ): Promise<boolean> => {
    if (draft.type === 'button') {
      if (!draft.parentId) throw new Error('请选择按钮所属页面')
      const permission = {
        menuId: draft.parentId,
        name: draft.name,
        permission: draft.permission,
        remark: draft.remark,
      }
      if (draft.id)
        await updateButtonPermissionApi({
          ...permission,
          id: draft.id,
          revision: draft.revision,
        })
      else await addButtonPermissionApi(permission)
      return false
    } else {
      const changedCache =
        findMenu(menuList.value, draft.id)?.keepAlive !== draft.keepAlive
      if (draft.id) await updateMenuApi(draft, contextId)
      else await addMenuApi(draft)
      return !!draft.id && changedCache
    }
  }
  const formConfig: FormConfig<MenuFormData> = {
    layout: 'grid',
    grid: { cols: 3, gutter: 16 },
    labelPlacement: 'top',
    preserveRemovedFields: true,
  }
  /** 提交领域数据，保留鉴权上下文与列表同步。 */
  async function submitDraft(model: MenuFormData): Promise<boolean> {
    if (mutating.value || navigation.syncing) return false
    const draft = snapshotDraft(model)
    const contextId = currentContextId()
    const isCurrent = captureSession()
    try {
      const changedCache = await saveDraft(draft, contextId)
      if (!isCurrent()) return false
      message.success('配置已保存')
      if (draft.type === 'button') await loadPermissions()
      else {
        navigation.markChanged(changedCache)
        await loadMenus()
      }
      return isCurrent()
    } catch (error) {
      if (isCurrent()) throw new Error(describeError(error, '保存失败，请重试'))
      return false
    }
  }
  const handleDeleteMenu = (menu: MenuData) => {
    if (busy.value) return
    const isCurrent = captureSession()
    const descendants = flattenMenus(menu.children || []).length
    confirmDeletion({
      title: `删除“${menu.name}”？`,
      content: descendants
        ? `将同时删除 ${descendants} 个下级节点及关联按钮权限，此操作不可撤销。`
        : '关联的按钮权限也会删除，此操作不可撤销。',
      positiveText: '确认删除',
      negativeText: '取消',
      onPositiveClick: async () => {
        if (busy.value || !isCurrent()) return false
        mutating.value = true
        try {
          await deleteMenuApi(menu.id, menu.revision)
          if (!isCurrent()) return false
          navigation.markChanged()
          await loadMenus()
          if (isCurrent()) message.success('菜单已删除')
        } catch (error) {
          if (isCurrent()) message.error(describeError(error, '删除失败'))
          return false
        } finally {
          mutating.value = false
        }
      },
    })
  }
  const handleDeletePermission = (permission: ButtonPermission) => {
    const isCurrent = captureSession()
    confirmDeletion({
      title: `删除权限“${permission.name}”？`,
      content: permission.permission,
      positiveText: '确认删除',
      negativeText: '取消',
      onPositiveClick: async () => {
        if (busy.value || !isCurrent()) return false
        mutating.value = true
        try {
          await deleteButtonPermissionApi(permission.id, permission.revision)
          if (!isCurrent()) return false
          await loadPermissions()
          if (isCurrent()) message.success('权限已删除')
        } catch (error) {
          if (isCurrent()) message.error(describeError(error, '删除失败'))
          return false
        } finally {
          mutating.value = false
        }
      },
    })
  }
  const handleNodeAction = (action: string, node: Pick<MenuData, 'id'>) => {
    const menu = findMenu(menuList.value, node.id)
    if (!menu) return
    if (action === 'edit') handleEditMenu(menu)
    if (action === 'delete') handleDeleteMenu(menu)
    if (action === 'add' && menu.type === 'directory') handleAddMenu(menu.id)
  }
  const moveMenuNode = ({
    node,
    dragNode,
    dropPosition,
  }: DropInfo<MenuData>) => {
    const source = findMenu(menuList.value, String(dragNode.id))
    const target = findMenu(menuList.value, String(node.id))
    if (!source || !target) throw new Error('菜单节点不存在')
    const parentId = dropPosition === 'inside' ? target.id : target.parentId
    const errors = validateMenuDraft(
      { ...DEFAULT_FORM_DATA, ...source, parentId },
      menuList.value
    )
    if (errors.parentId) throw new Error(errors.parentId)
    return moveMenuApi(source.id, target.id, dropPosition, source.revision)
  }
  const handleNodeDrop = async (drop: DropInfo<MenuData>) => {
    if (busy.value || searchPattern.value.trim()) return
    const isCurrent = captureSession()
    mutating.value = true
    try {
      await moveMenuNode(drop)
      if (!isCurrent()) return
      navigation.markChanged()
      message.success('菜单顺序已更新')
    } catch (error) {
      if (isCurrent())
        message.error(describeError(error, '移动失败，已恢复顺序'))
    } finally {
      if (isCurrent()) await loadMenus()
      mutating.value = false
    }
  }
  // 菜单加载失败时仍可重试；新增依赖已加载的菜单树。
  const toolbarActions = defineActions([
    {
      key: 'refresh',
      disabled: () => busy.value || loading.value,
      onClick: refreshMenus,
    },
    {
      key: 'sync',
      label: '同步导航',
      icon: 'mdi:sync',
      disabled: () => busy.value || loading.value,
      onClick: navigation.sync,
    },
    {
      key: 'add',
      label: '新增菜单',
      disabled: () => busy.value || loading.value || !!loadError.value,
      onClick: handleAddMenu,
    },
  ])
  const getPermissionActions = (permission: ButtonPermission): ActionItem[] => [
    {
      key: 'edit',
      disabled: busy,
      onClick: () => handleEditPermission(permission),
    },
    {
      key: 'delete',
      disabled: busy,
      onClick: () => handleDeletePermission(permission),
    },
  ]
  onMounted(() => {
    void loadMenus()
  })
  onDeactivated(() => {
    editor.close()
    dismissConfirms()
  })
  return {
    busy,
    mutating,
    treeRef,
    navigation,
    menuStatusConfigs: MENU_STATUS_CONFIGS,
    isMock: isMockDataMode(),
    toolbarActions,
    handleDeleteMenu,
    tree: proxyRefs({
      loading,
      error: loadError,
      search: searchPattern,
      rows: filteredMenuList,
      stats,
      actions: treeActions,
      iconConfig: menuIconConfig,
      expanded,
      select: selectMenu,
      onSelect: handleNodeSelect,
      onAction: handleNodeAction,
      onDrop: handleNodeDrop,
      toggleExpansion,
      load: loadMenus,
    }),
    selection: proxyRefs({
      menu: selectedMenu,
      breadcrumbs,
      path: selectedPath,
      getTypeText: getMenuTypeText,
      getTypeColor: getMenuTypeColor,
    }),
    buttons: proxyRefs({
      loading: permissionsLoading,
      error: permissionsError,
      rows: buttonPermissions,
      actions: getPermissionActions,
      load: loadPermissions,
    }),
    editor: proxyRefs({
      state: editor,
      model: formData,
      rules: fieldRules,
      config: formConfig,
      parentOptions: parentMenuOptions,
      mode: editor.mode,
      add: handleAddMenu,
      addPermission: handleAddPermission,
      edit: handleEditMenu,
    }),
  }
}
