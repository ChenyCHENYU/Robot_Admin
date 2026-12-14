/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-10-06
 * @FilePath: \Robot_Admin\src\views\sys-manage\dictionary-manage\useDictionaryManagement.ts
 * @Description: 字典工作区选择、编辑校验与请求生命周期
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */

import { useDictionaries } from '@robot-admin/dictionary/vue'
import type { DialogReactive, FormItemRule } from 'naive-ui/es'
import { useFormModalEditor } from '@robot-admin/naive-ui-components/workflows'
import type {
  ActionItem,
  FormConfig,
  TreeExpose,
} from '@robot-admin/naive-ui-components'
import type { ApiResponse } from '@/api/management.contract'
import { useTreeSearchExpansion } from '../shared/useTreeSearchExpansion'
import { useLatestRequest } from '@/composables/useLatestRequest'
import { isMockDataMode } from '@/config/dataMode'
import { s_userStore } from '@/stores/user'
import { s_permissionStore } from '@/stores/permission'
import {
  filterDictionaries,
  getDictionaryState,
  findDictionary,
  flattenDictionaries,
  prepareDictionaryForm,
  validateDictionaryForm,
} from '@/api/d_dictionary'
import { DEFAULT_DICT_FORM_DATA, DICT_STATUS_CONFIGS } from './data'
import type { DictData, DictFormData } from '@/api/dictionary-manage.contract'
import {
  addDictApi,
  deleteDictApi,
  getDictListApi,
  toggleDictStatusApi,
  updateDictApi,
} from '@/api/dictionary-manage'

const describeError = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback

const sortDictionaries = (dicts: DictData[]): DictData[] =>
  [...dicts]
    .sort((a, b) => a.sort - b.sort)
    .map(dict => ({
      ...dict,
      children: dict.children ? sortDictionaries(dict.children) : undefined,
    }))

export const useDictionaryManagement = () => {
  const message = useMessage()
  const dictionaries = useDictionaries()
  const dialog = useDialog()
  const userStore = s_userStore()
  const permissionStore = s_permissionStore()
  const request = useLatestRequest()
  const { loading } = request
  const dictList = ref<DictData[]>([])
  const loadError = ref('')
  const searchPattern = ref('')
  const selectedId = ref<string | null>(null)
  const treeRef = ref<TreeExpose<DictData> | null>(null)
  const { editor, open } = useFormModalEditor(submitDraft)
  const { loading: saving } = editor
  const formData = computed(() => editor.model.value ?? DEFAULT_DICT_FORM_DATA)
  const mutating = ref(false)
  const busy = computed(() => saving.value || mutating.value)
  const confirms = new Set<DialogReactive>()
  let alive = true
  const contextId = () => userStore.activeContext?.id
  const isCurrentSession = (generation: number, context: string | undefined) =>
    alive &&
    permissionStore.requestGeneration === generation &&
    contextId() === context
  const captureSession = () => {
    const generation = permissionStore.requestGeneration
    const context = contextId()
    return () => isCurrentSession(generation, context)
  }
  let editorSession = () => false
  watch(contextId, editor.close, { flush: 'sync' })
  const dismissConfirms = () => {
    for (const confirm of confirms) confirm.destroy()
    confirms.clear()
  }
  onScopeDispose(() => {
    alive = false
    dismissConfirms()
  })
  onDeactivated(() => {
    editor.close()
    dismissConfirms()
  })

  const selectedDict = computed(() =>
    findDictionary(dictList.value, selectedId.value)
  )
  const selectedType = computed(() => {
    const dict = selectedDict.value
    return dict?.type === 'type'
      ? dict
      : findDictionary(dictList.value, dict?.parentId)
  })
  const dictItems = computed(() => selectedType.value?.children || [])
  const filteredDictList = computed(() =>
    filterDictionaries(dictList.value, searchPattern.value)
  )
  const stats = computed(() => ({
    types: dictList.value.length,
    items: flattenDictionaries(dictList.value).filter(
      dict => dict.type === 'item'
    ).length,
  }))

  const readDictionaryList = (
    response: ApiResponse<DictData[]>
  ): DictData[] => {
    if (
      !['0', '200'].includes(String(response.code)) ||
      !Array.isArray(response.data)
    )
      throw new Error(response.msg || '字典列表返回异常')
    return sortDictionaries(response.data)
  }
  const enabledItems = computed(() =>
    selectedType.value?.status === 1
      ? dictItems.value.filter(item => item.status === 1).length
      : 0
  )
  const parentOptions = computed(() =>
    dictList.value.map(dict => ({
      label: `${dict.name} · ${dict.code}${dict.status === 0 ? '（已停用）' : ''}`,
      value: dict.id,
      disabled:
        dict.status === 0 &&
        dict.id !== findDictionary(dictList.value, formData.value.id)?.parentId,
    }))
  )
  const formItemState = computed(() =>
    getDictionaryState(
      formData.value,
      findDictionary(dictList.value, formData.value.parentId)
    )
  )
  /** 字段级规则使用组件当前模型，复用原有领域约束。 */
  const fieldRules = (
    field: keyof DictFormData,
    model: DictFormData
  ): FormItemRule[] => [
    {
      trigger: ['input', 'blur', 'change'],
      validator: () => {
        const error = validateDictionaryForm(model, dictList.value)[field]
        return error ? new Error(error) : true
      },
    },
  ]
  const selectDict = async (id: string) => {
    selectedId.value = id
    await nextTick()
    if (selectedId.value !== id) return
    await treeRef.value?.locate(id)
  }
  const handleNodeSelect = (_node: unknown, keys: (string | number)[]) => {
    // 再次点击已选节点不会清空右侧工作区。
    if (keys[0] != null) selectedId.value = String(keys[0])
  }
  const loadDicts = async (
    preferredId = selectedId.value
  ): Promise<boolean> => {
    loadError.value = ''
    const generation = permissionStore.requestGeneration
    const context = contextId()
    try {
      const response = await request.run(signal => getDictListApi(signal))
      if (!response || !isCurrentSession(generation, context)) return false
      dictList.value = readDictionaryList(response)
      const id =
        findDictionary(dictList.value, preferredId)?.id || dictList.value[0]?.id
      if (id) await selectDict(id)
      else selectedId.value = null
      return true
    } catch (error) {
      if (isCurrentSession(generation, context))
        loadError.value = describeError(error, '字典加载失败')
      return false
    }
  }
  useTreeSearchExpansion(
    searchPattern,
    () => dictList.value,
    () => treeRef.value
  )
  const expanded = ref(false)
  const toggleExpansion = () => {
    expanded.value = !expanded.value
    if (expanded.value) treeRef.value?.expandAll()
    else treeRef.value?.collapseAll()
  }
  /** 将打开时的公司与权限范围和草稿绑定。 */
  const openDraft = (draft: DictFormData, mode: 'create' | 'edit') => {
    editorSession = captureSession()
    const title = `${mode === 'edit' ? '编辑' : '新增'}${draft.type === 'type' ? '字典类型' : '字典项'}`
    open(draft, title, mode)
  }
  const handleAdd = (parent?: DictData) => {
    if (busy.value || loading.value || loadError.value) return
    if (parent && parent.status === 0) return
    const siblings = parent?.children || dictList.value
    openDraft(
      {
        ...DEFAULT_DICT_FORM_DATA,
        ...(parent ? { type: 'item', parentId: parent.id } : {}),
        sort: Math.min(
          9999,
          Math.max(0, ...siblings.map(dict => dict.sort)) + 1
        ),
      },
      'create'
    )
  }
  const handleEdit = (dict: DictData) => {
    if (busy.value || loadError.value) return
    const draft: DictFormData = { ...DEFAULT_DICT_FORM_DATA }
    for (const key of Object.keys(
      DEFAULT_DICT_FORM_DATA
    ) as (keyof typeof DEFAULT_DICT_FORM_DATA)[])
      Object.assign(draft, { [key]: dict[key] ?? DEFAULT_DICT_FORM_DATA[key] })
    openDraft(
      {
        ...draft,
        id: dict.id,
        revision: dict.revision,
        typeCode: dict.type === 'type' ? dict.code : '',
        dictValue: dict.dictValue ?? dict.value ?? '',
        name: dict.dictLabel || dict.name,
      },
      'edit'
    )
  }
  const reloadSavedDraft = async (draft: DictFormData) => {
    const refreshed = await loadDicts(
      draft.type === 'item' ? draft.parentId : draft.id
    )
    if (!draft.id && draft.type === 'type' && refreshed) {
      const created = dictList.value.find(dict => dict.code === draft.typeCode)
      if (created) await selectDict(created.id)
    }
    return refreshed
  }
  const formConfig: FormConfig<DictFormData> = {
    layout: 'grid',
    grid: { cols: 2, gutter: 16 },
    labelPlacement: 'top',
    preserveRemovedFields: true,
  }
  /** 仅当前会话的写入可以失效字典缓存和刷新列表。 */
  const commit = async (
    write: () => Promise<void>,
    reload: () => Promise<boolean>,
    success: string,
    isCurrent: () => boolean
  ) => {
    if (!isCurrent()) return false
    await write()
    if (!isCurrent()) return false
    dictionaries.invalidate()
    const refreshed = await reload()
    if (!isCurrent()) return false
    if (refreshed) message.success(success)
    else message.warning('操作已成功，列表刷新失败，请重新加载')
    return true
  }
  /** 提交领域数据，保留鉴权上下文与列表同步。 */
  async function submitDraft(model: DictFormData): Promise<boolean> {
    const isCurrent = editorSession
    if (!isCurrent()) return false
    const draft = prepareDictionaryForm(model)
    return commit(
      () => (draft.id ? updateDictApi(draft) : addDictApi(draft)),
      () => reloadSavedDraft(draft),
      '字典已保存',
      isCurrent
    )
  }
  const mutate = async (
    operation: () => Promise<void>,
    success: string,
    preferredId = selectedId.value
  ): Promise<boolean> => {
    if (busy.value || loading.value || loadError.value) return false
    mutating.value = true
    const isCurrent = captureSession()
    try {
      return await commit(
        operation,
        () => loadDicts(preferredId),
        success,
        isCurrent
      )
    } catch (error) {
      if (isCurrent()) message.error(describeError(error, '操作失败，请重试'))
      return false
    } finally {
      mutating.value = false
    }
  }
  const handleToggle = (dict: DictData) =>
    mutate(
      () =>
        toggleDictStatusApi(dict.id, dict.status === 1 ? 0 : 1, dict.revision),
      '字典状态已更新'
    )
  const handleDelete = (dict: DictData) => {
    if (busy.value || loadError.value) return
    const isCurrent = captureSession()
    const count = dict.children?.length || 0
    const confirm = dialog.warning({
      title: `删除“${dict.name}”？`,
      content: count
        ? `将同时删除 ${count} 个字典项。使用该字典的业务可能受影响，请确认后删除。`
        : '使用该选项的业务可能受影响，请确认后删除。',
      positiveText: '确认删除',
      negativeText: '取消',
      onPositiveClick: async () => {
        if (!isCurrent() || !confirms.has(confirm)) return false
        const done = await mutate(
          () => deleteDictApi(dict.id, dict.revision),
          '字典已删除',
          dict.parentId || null
        )
        if (!done) return false
      },
      onAfterLeave: () => confirms.delete(confirm),
    })
    confirms.add(confirm)
  }
  const handleNodeAction = (action: string, node: Pick<DictData, 'id'>) => {
    const dict = findDictionary(dictList.value, node.id)
    if (!dict) return
    if (action === 'add') handleAdd(dict)
    if (action === 'edit') handleEdit(dict)
    if (action === 'delete') handleDelete(dict)
    if (action === 'toggle') void handleToggle(dict)
  }
  const treeActions = [
    {
      key: 'add',
      text: '新增字典项',
      icon: 'mdi:plus',
      show: (node: { type?: unknown; status?: unknown }) =>
        node.type === 'type' && node.status === 1 && !busy.value,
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
  const toolbarActions = computed<ActionItem[]>(() => [
    {
      key: 'refresh',
      label: '刷新',
      icon: 'mdi:refresh',
      disabled: busy.value || loading.value,
      onClick: async () => {
        if (await loadDicts()) message.success('字典已刷新')
      },
    },
    {
      key: 'add',
      label: '新增字典类型',
      icon: 'mdi:plus',
      type: 'primary',
      disabled: busy.value || loading.value || !!loadError.value,
      onClick: () => handleAdd(),
    },
  ])
  onMounted(() => {
    void loadDicts()
  })

  return {
    isMock: isMockDataMode(),
    busy,
    mutating,
    treeRef,
    toolbarActions,
    statusConfigs: DICT_STATUS_CONFIGS,
    iconConfig: {
      typeMap: { type: 'mdi:folder-table-outline', item: 'mdi:tag-outline' },
    },
    tree: proxyRefs({
      loading,
      error: loadError,
      search: searchPattern,
      rows: filteredDictList,
      stats,
      expanded,
      actions: treeActions,
      load: loadDicts,
      select: selectDict,
      toggleExpansion,
      onSelect: handleNodeSelect,
      onAction: handleNodeAction,
    }),
    selection: proxyRefs({
      id: selectedId,
      type: selectedType,
      items: dictItems,
      enabledCount: enabledItems,
    }),
    editor: proxyRefs({
      state: editor,
      model: formData,
      rules: fieldRules,
      config: formConfig,
      parentOptions,
      itemState: formItemState,
      add: handleAdd,
      edit: handleEdit,
    }),
    commands: proxyRefs({
      toggle: handleToggle,
      remove: handleDelete,
    }),
  }
}
