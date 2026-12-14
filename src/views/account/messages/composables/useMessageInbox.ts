/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-10-18
 * @FilePath: \Robot_Admin\src\views\account\messages\composables\useMessageInbox.ts
 * @Description: 消息收件箱查询、选择与命令交互
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import type {
  ActionItem,
  TableInstance,
} from '@robot-admin/naive-ui-components'
import type { DialogOptions, DialogReactive } from 'naive-ui'
import type {
  NotificationMutation,
  NotificationQuery,
  NotificationRecord,
  NotificationStatus,
} from '@/api/notifications.contract'
import { s_notificationStore } from '@/stores/notification'
import {
  CATEGORY_OPTIONS,
  createInboxSearchFilters,
  getOptionLabel,
  type InboxSearchFilters,
} from '../data'
import { useMessageColumns } from './useMessageColumns'
import { getNotificationTopicLabel } from '@/utils/d_notificationPresentation'
import { isAbortError } from '@/utils/abort'

/** 消息确认只属于打开它的公司和页面，离开时立即使回调失效。 */
export function useMessageConfirmation() {
  const store = s_notificationStore()
  const dialog = useDialog()
  let active: DialogReactive | undefined
  const dismiss = () => {
    // 同一轮打开并切换公司时，等 Provider 挂载完再关闭该实例。
    if (active) void nextTick(active.destroy)
    active = undefined
  }
  watch(() => store.scopeKey, dismiss, { flush: 'sync' })
  onDeactivated(dismiss)
  onScopeDispose(dismiss)
  return (options: DialogOptions) => {
    if (!store.scopeKey) return
    dismiss()
    const current = dialog.create({
      type: 'warning',
      negativeText: '取消',
      ...options,
      onPositiveClick: event =>
        active === current && options.onPositiveClick?.(event),
      onAfterLeave: () => {
        if (active === current) active = undefined
      },
    })
    active = current
  }
}

/** 消息列表仅消费领域 Store，查询表单和当前页选择保留在视图。 */
export function useMessageInbox(open: (id: string) => void) {
  const store = s_notificationStore()
  const message = useMessage()
  const confirm = useMessageConfirmation()
  const tableRef = ref<TableInstance<NotificationRecord> | null>(null)
  const selectedIds = ref<string[]>([])
  const filters = ref(createInboxSearchFilters())
  const commandLoading = ref(false)
  let queryRequest = 0
  const invalidateQuery = () => {
    queryRequest++
  }

  const queryList = async (request: () => Promise<void>) => {
    const version = ++queryRequest
    const scope = store.scopeKey
    const current = () => version === queryRequest && scope === store.scopeKey
    try {
      await request()
      return current()
    } catch (error) {
      if (current() && !isAbortError(error))
        message.error(
          error instanceof Error ? error.message : '查询失败，请重试'
        )
      return false
    }
  }

  const selectionChange = (keys: (string | number)[]) => {
    selectedIds.value = keys.map(String)
  }

  /** 命令边界展示错误，失败时保留选择便于重试。 */
  const run = async (
    operation: () => Promise<unknown>,
    success?: string
  ): Promise<boolean> => {
    try {
      await operation()
      if (success) message.success(success)
      return true
    } catch (error) {
      if (!isAbortError(error))
        message.error(
          error instanceof Error ? error.message : '操作失败，请重试'
        )
      return false
    }
  }

  /** 清空真实表格勾选与当前页 ID。 */
  const clearSelection = (): void => {
    selectedIds.value = []
    tableRef.value?.clearSelection()
  }

  /** 使用完整筛选条件查询第一页，日期按当地自然日包含结束日。 */
  const search = (submitted: InboxSearchFilters): Promise<boolean> => {
    clearSelection()
    const [start, end] = submitted.dateRange ?? []
    const endDate = end === undefined ? undefined : new Date(end)
    endDate?.setHours(23, 59, 59, 999)
    return queryList(() =>
      store.search({
        keyword: submitted.keyword.trim(),
        category: submitted.category ?? undefined,
        priority: submitted.priority ?? undefined,
        source: submitted.source.trim() || undefined,
        workflowStatus: submitted.workflowStatus ?? undefined,
        taskStatus: submitted.taskStatus ?? undefined,
        relationship: submitted.relationship ?? undefined,
        dateFrom:
          start === undefined ? undefined : new Date(start).toISOString(),
        dateTo: endDate?.toISOString(),
        page: 1,
      })
    )
  }

  /** 状态切换始终重新查询第一页。 */
  const changeStatus = (status: NotificationStatus) => {
    clearSelection()
    return queryList(() => store.search({ status, page: 1 }))
  }

  /** 业务入口对应完整的新查询，失败保留原列表与已提交条件。 */
  const changeView = async (patch: Partial<NotificationQuery>) => {
    clearSelection()
    const next: NotificationQuery = {
      status: 'all',
      keyword: '',
      page: 1,
      pageSize: store.query.pageSize,
      topic: undefined,
      category: undefined,
      source: undefined,
      priority: undefined,
      dateFrom: undefined,
      dateTo: undefined,
      workflowStatus: undefined,
      taskStatus: undefined,
      relationship: undefined,
      ...patch,
    }
    if (!(await queryList(() => store.search(next)))) return false
    filters.value = {
      keyword: next.keyword,
      category: next.category ?? null,
      source: next.source ?? '',
      priority: next.priority ?? null,
      dateRange: null,
      workflowStatus: next.workflowStatus ?? null,
      taskStatus: next.taskStatus ?? null,
      relationship: next.relationship ?? null,
    }
    return true
  }

  /** 翻页前清理当前页选择，远端总数由领域服务提供。 */
  const changePage = async (page: number, pageSize: number): Promise<void> => {
    clearSelection()
    await queryList(() => store.changePage(page, pageSize))
  }

  /** 基于稳定 ID 提交单条或批量命令。 */
  const mutate = async (
    type: NotificationMutation,
    ids = selectedIds.value
  ): Promise<void> => {
    if (!ids.length || commandLoading.value) return
    commandLoading.value = true
    const request = queryRequest
    const snapshot = [...ids]
    try {
      const updated = await run(
        () => store.mutate(type, snapshot),
        '消息状态已更新'
      )
      if (updated && request === queryRequest) clearSelection()
    } finally {
      commandLoading.value = false
    }
  }

  /** 删除属于不可恢复动作，确认后再执行。 */
  const confirmDelete = (): void => {
    if (!selectedIds.value.length) return
    const ids = [...selectedIds.value]
    confirm({
      title: '删除消息',
      content: `确认删除选中的 ${ids.length} 条消息？删除后无法恢复。`,
      positiveText: '确认删除',
      onPositiveClick: () => mutate('delete', ids),
    })
  }

  /** 全部已读明确按当前分类及调用时的收件边界执行。 */
  const markAllRead = (): void => {
    const { category, topic } = store.query
    const throughRevision = store.revision
    confirm({
      type: 'info',
      title: '全部标为已读',
      content: `将${topic ? getNotificationTopicLabel(topic) : '全部消息'}${category ? `中的${getOptionLabel(CATEGORY_OPTIONS, category)}` : ''}当前已收到的消息标为已读。办理与审批状态保持独立，之后收到的新消息仍保持未读。`,
      positiveText: '标为已读',
      onPositiveClick: () =>
        run(
          () => store.markAllRead(category, throughRevision, topic),
          '已标记为已读'
        ),
    })
  }

  const columns = useMessageColumns({
    store,
    busy: () => commandLoading.value,
    open,
    star: row => {
      void mutate(row.starred ? 'unstar' : 'star', [row.id])
    },
  })
  const actions = computed<ActionItem[]>(() => [
    {
      key: 'read',
      label: '标为已读',
      icon: 'mdi:email-open-outline',
      disabled: !selectedIds.value.length || commandLoading.value,
      onClick: () => mutate('read'),
    },
    {
      key: 'unread',
      label: '标为未读',
      icon: 'mdi:email-outline',
      disabled: !selectedIds.value.length || commandLoading.value,
      onClick: () => mutate('unread'),
    },
    {
      key: 'archive',
      label: store.query.status === 'archived' ? '移回收件箱' : '归档',
      icon: 'mdi:archive-outline',
      disabled: !selectedIds.value.length || commandLoading.value,
      onClick: () =>
        mutate(store.query.status === 'archived' ? 'unarchive' : 'archive'),
    },
    {
      key: 'delete',
      label: '删除',
      type: 'error',
      disabled: !selectedIds.value.length || commandLoading.value,
      onClick: confirmDelete,
    },
  ])
  const pagination = computed(() => ({
    page: store.query.page,
    pageSize: store.query.pageSize,
    total: store.total,
    remote: true,
    showSizePicker: true,
    pageSizes: [10, 20, 50],
  }))
  watch(
    () => store.scopeKey,
    () => {
      invalidateQuery()
      clearSelection()
    }
  )
  return {
    store,
    tableRef,
    run,
    confirm,
    changeView,
    changeStatus,
    invalidateQuery,
    list: proxyRefs({
      filters,
      columns,
      pagination,
      search,
      changePage,
      actions,
      selectedIds,
      commandLoading,
      clearSelection,
      selectionChange,
      mutate,
      markAllRead,
    }),
  }
}
