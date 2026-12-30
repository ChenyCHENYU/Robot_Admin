<!--
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-10-18
 * @Description: 消息草稿、模板、定时发送、投递与审计闭环
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
-->
<template>
  <section class="message-governance">
    <NAlert
      v-if="store.mode === 'demo'"
      type="info"
      :bordered="false"
      >本地演示支持完整状态流转。部门、公司仅模拟受众范围，所有站内收件均只出现在当前演示账户；邮件、短信、企业微信显示“模拟送达”，不向真实用户发送。</NAlert
    >
    <NResult
      v-if="!store.capabilities.manage"
      status="403"
      title="当前账户无消息管理权限"
      description="请联系管理员开通管理能力。收件箱仍可正常使用。"
    />
    <NSpin
      v-else
      :show="store.governanceLoading"
    >
      <NCard
        v-if="section === 'templates'"
        title="消息模板"
        :bordered="false"
      >
        <template #header-extra
          ><NButton
            type="primary"
            :disabled="busy"
            @click="openTemplate()"
            >新建模板</NButton
          ></template
        >
        <C_Table
          :data="store.templates"
          :columns="templateColumns"
          row-key="id"
          :config="{
            toolbar: { show: false },
            pagination: { pageSize: 10 },
            display: { scrollX: 760 },
          }"
        />
      </NCard>
      <template v-else>
        <NCard
          title="发送与记录"
          :bordered="false"
        >
          <template #header-extra
            ><NButton
              type="primary"
              :disabled="busy"
              @click="openDispatch()"
              >撰写消息</NButton
            ></template
          >
          <C_Table
            :data="store.dispatches"
            :columns="dispatchColumns"
            row-key="id"
            :config="{
              toolbar: { show: false },
              pagination: { pageSize: 10 },
              display: { scrollX: 1020 },
            }"
          />
        </NCard>
        <NCard
          title="操作审计"
          :bordered="false"
        >
          <template #header-extra
            ><NButton
              size="small"
              :loading="auditLoading"
              @click="refreshAudit"
              >刷新审计</NButton
            ></template
          >
          <C_Table
            :data="store.audit"
            :columns="auditColumns"
            row-key="id"
            :config="{
              toolbar: { show: false },
              pagination: { pageSize: 8 },
              display: { scrollX: 1000 },
            }"
          />
        </NCard>
      </template>
    </NSpin>

    <NModal
      v-model:show="showEditor"
      preset="card"
      :title="
        editorKind === 'template'
          ? editId
            ? '编辑模板'
            : '新建模板'
          : editId
            ? '编辑消息草稿'
            : '撰写消息'
      "
      class="message-editor-modal"
      :mask-closable="!busy"
      :closable="!busy"
    >
      <NAlert
        v-if="editorKind === 'dispatch'"
        type="info"
        :show-icon="false"
        class="editor-note"
      >
        先保存草稿，再在发送记录中明确发送。定时消息只有确认发送后才进入计划。
        <span v-if="store.mode === 'demo'"
          >演示定时仅在页面运行期间推进，关闭浏览器后不会真实投递。</span
        >
      </NAlert>
      <div
        v-if="editorKind === 'dispatch'"
        class="template-picker"
      >
        <NSelect
          v-model:value="selectedTemplate"
          clearable
          placeholder="选择已启用模板（可选）"
          :options="templateOptions"
          :disabled="busy"
        />
        <NButton
          :disabled="!selectedTemplate || busy"
          @click="applyTemplate"
          >使用模板</NButton
        >
      </div>
      <C_Form
        ref="formRef"
        v-model="editor"
        :options="editorOptions"
        :config="editorConfig"
      />
      <template v-if="editorKind === 'dispatch'">
        <NFormItem label="受众范围"
          ><NSelect
            v-model:value="audience"
            :disabled="busy"
            :options="audienceOptions"
        /></NFormItem>
        <NFormItem label="定时发送"
          ><NDatePicker
            v-model:value="scheduledAt"
            type="datetime"
            clearable
            :disabled="busy"
            :is-date-disabled="isPastDay"
        /></NFormItem>
      </template>
      <template #footer
        ><NSpace justify="end"
          ><NButton
            :disabled="busy"
            @click="showPreview = true"
            >预览</NButton
          ><NButton
            :disabled="busy"
            @click="showEditor = false"
            >取消</NButton
          ><NButton
            type="primary"
            :loading="busy"
            @click="formRef?.submit()"
            >{{ editorKind === 'template' ? '保存模板' : '保存草稿' }}</NButton
          ></NSpace
        ></template
      >
    </NModal>
    <NModal
      v-model:show="showPreview"
      preset="card"
      title="消息预览"
      class="message-preview-modal"
    >
      <NText depth="3"
        >{{ getOptionLabel(CATEGORY_OPTIONS, editor.category) }}
        ·
        {{ getOptionLabel(PRIORITY_OPTIONS, editor.priority) }}</NText
      >
      <h2>{{ editor.title || '未填写标题' }}</h2
      ><p class="preview-body">{{ editor.content || '未填写正文' }}</p>
      <NText depth="3"
        >通道：{{
          editor.channels
            .map(channel => getOptionLabel(CHANNEL_OPTIONS, channel))
            .join('、') || '未选择'
        }}</NText
      >
    </NModal>
    <NModal
      :show="!!deliveryDispatchId"
      preset="card"
      title="投递记录"
      class="message-preview-modal"
      @update:show="!$event && (deliveryDispatchId = null)"
    >
      <NEmpty
        v-if="!currentDeliveries.length"
        description="草稿尚未投递；确认发送后会生成记录"
      />
      <NList v-else>
        <NListItem
          v-for="delivery in currentDeliveries"
          :key="delivery.id"
        >
          <div
            ><strong>{{
              getOptionLabel(CHANNEL_OPTIONS, delivery.channel)
            }}</strong>
            · {{ deliveryLabel(delivery.status) }}</div
          >
          <NText depth="3"
            >尝试 {{ delivery.attempts }} 次 ·
            {{ formatMessageTime(delivery.updatedAt) }}</NText
          >
          <p
            v-if="delivery.error"
            class="delivery-error"
            >{{ delivery.error }}</p
          >
          <template #suffix
            ><NButton
              v-if="['failed', 'pending'].includes(delivery.status)"
              size="small"
              :loading="busy"
              @click="retry(delivery.id)"
              >重试投递</NButton
            ></template
          >
        </NListItem>
      </NList>
    </NModal>
  </section>
</template>

<script setup lang="ts">
  import type {
    FormConfig,
    FormInstance,
    TableColumn,
  } from '@robot-admin/naive-ui-components'
  import type {
    NotificationAudit,
    NotificationDelivery,
    NotificationDispatch,
    NotificationTemplate,
  } from '@/api/notifications.contract'
  import { s_notificationStore } from '@/stores/notification'
  import { useMessageConfirmation } from '../../composables/useMessageInbox'
  import {
    AUDIT_ACTION_LABELS,
    CATEGORY_OPTIONS,
    CHANNEL_OPTIONS,
    PRIORITY_OPTIONS,
    DELIVERY_STATUS,
    DISPATCH_STATUS,
    createMessageEditor,
    formatMessageTime,
    getEditorOptions,
    getOptionLabel,
    type MessageEditor,
  } from '../../data'

  defineOptions({ name: 'MessageGovernance' })
  defineProps<{ section: 'sending' | 'templates' }>()

  const store = s_notificationStore()
  const message = useMessage()
  const confirm = useMessageConfirmation()
  const busy = ref(false)
  const auditLoading = ref(false)
  const showEditor = ref(false)
  const showPreview = ref(false)
  const editorKind = ref<'template' | 'dispatch'>('dispatch')
  const editId = ref<string | undefined>()
  const editRevision = ref<number | undefined>()
  const editor = ref(createMessageEditor())
  const formRef = ref<FormInstance<MessageEditor> | null>(null)
  const selectedTemplate = ref<string | null>(null)
  const scheduledAt = ref<number | null>(null)
  const audience = ref<NotificationDispatch['audience']>('self')
  const deliveryDispatchId = ref<string | null>(null)
  const audienceOptions = [
    { label: '本人', value: 'self' },
    { label: '本部门', value: 'department' },
    { label: '本公司', value: 'company' },
  ]
  const templateOptions = computed(() =>
    store.templates
      .filter(item => item.enabled)
      .map(item => ({ label: item.name, value: item.id }))
  )
  const currentDeliveries = computed(() =>
    store.deliveries.filter(
      item => item.dispatchId === deliveryDispatchId.value
    )
  )
  const editorOptions = computed(() =>
    getEditorOptions(editorKind.value === 'template').map(option => ({
      ...option,
      disabled: busy.value,
    }))
  )

  /** 所有治理动作保留单一执行锁，并将服务端错误反馈为可重试状态。 */
  const run = async (
    operation: () => Promise<unknown>,
    text: string
  ): Promise<boolean> => {
    if (busy.value || !store.capabilities.manage) return false
    busy.value = true
    try {
      await operation()
      message.success(text)
      return true
    } catch (error) {
      message.error(error instanceof Error ? error.message : '操作失败，请重试')
      return false
    } finally {
      busy.value = false
    }
  }

  /** 打开模板编辑，复制嵌套通道数组以隔离未保存修改。 */
  const openTemplate = (item?: NotificationTemplate): void => {
    editorKind.value = 'template'
    editId.value = item?.id
    editRevision.value = item?.revision
    editor.value = item
      ? { ...item, channels: [...item.channels] }
      : createMessageEditor()
    selectedTemplate.value = null
    showEditor.value = true
  }

  /** 只有草稿可编辑；发送后的消息通过撤回实现明确状态迁移。 */
  const openDispatch = (item?: NotificationDispatch): void => {
    editorKind.value = 'dispatch'
    editId.value = item?.id
    editRevision.value = item?.revision
    editor.value = item
      ? { ...item, name: '', enabled: true, channels: [...item.channels] }
      : createMessageEditor()
    audience.value = item?.audience ?? 'self'
    scheduledAt.value = item?.scheduledAt
      ? new Date(item.scheduledAt).getTime()
      : null
    selectedTemplate.value = item?.templateId ?? null
    showEditor.value = true
  }

  /** 应用模板只是复制内容，后续编辑不会污染模板。 */
  const applyTemplate = (): void => {
    const template = store.templates.find(
      item => item.id === selectedTemplate.value && item.enabled
    )
    if (!template) {
      message.warning('模板不存在或已停用')
      return
    }
    editor.value = {
      ...editor.value,
      title: template.title,
      content: template.content,
      category: template.category,
      priority: template.priority,
      channels: [...template.channels],
    }
  }

  /** 仅禁用过去的自然日，精确发送时间在保存与服务端再次校验。 */
  const isPastDay = (time: number): boolean =>
    time < new Date().setHours(0, 0, 0, 0)

  /** 表单验证完成后保存快照；草稿保存不会隐式发送。 */
  const saveEditor = async (model: MessageEditor): Promise<void> => {
    if (
      editorKind.value === 'dispatch' &&
      scheduledAt.value &&
      scheduledAt.value <= Date.now()
    ) {
      message.warning('定时发送时间必须晚于当前时间')
      throw new Error('定时发送时间必须晚于当前时间')
    }
    const saved = await run(
      () =>
        editorKind.value === 'template'
          ? store.saveTemplate({
              ...model,
              channels: [...model.channels],
              id: editId.value,
              revision: editRevision.value,
            })
          : store.saveDispatch({
              title: model.title,
              content: model.content,
              category: model.category,
              priority: model.priority,
              channels: [...model.channels],
              audience: audience.value,
              scheduledAt: scheduledAt.value
                ? new Date(scheduledAt.value).toISOString()
                : null,
              templateId: selectedTemplate.value ?? undefined,
              id: editId.value,
              revision: editRevision.value,
            }),
      editorKind.value === 'template'
        ? '模板已保存'
        : '草稿已保存，可在记录中确认发送'
    )
    if (saved) showEditor.value = false
  }
  const editorConfig = computed<FormConfig<MessageEditor>>(() => ({
    labelPlacement: 'top',
    showActions: false,
    onSubmit: payload => saveEditor(payload.model),
  }))

  /** 发送确认展示真实受众、通道和计划时间，重试不会重复创建消息。 */
  const confirmSend = (item: NotificationDispatch): void => {
    const scope =
      store.mode === 'demo' ? '仅本演示账户模拟接收' : '按所选受众发送'
    confirm({
      title: item.scheduledAt ? '确认定时发送' : '确认发送消息',
      content: `“${item.title}”将${item.scheduledAt ? `于 ${formatMessageTime(item.scheduledAt)}` : '立即'}发送，${scope}。`,
      positiveText: '确认发送',
      onPositiveClick: () =>
        run(
          () => store.sendDispatch(item.id, item.revision),
          item.scheduledAt
            ? '消息已加入发送计划'
            : store.mode === 'demo'
              ? '模拟发送已执行，请查看投递记录'
              : '发送请求已提交'
        ),
    })
  }

  /** 撤回会取消未来计划并更新已投递消息状态，审计记录保留。 */
  const confirmWithdraw = (item: NotificationDispatch): void => {
    confirm({
      title: '撤回消息',
      content: '确认撤回此消息？已撤回记录仍会保留在投递和审计记录中。',
      positiveText: '确认撤回',
      onPositiveClick: () =>
        run(() => store.withdrawDispatch(item.id, item.revision), '消息已撤回'),
    })
  }

  /** 删除模板须确认，不影响已经生成的发送记录。 */
  const confirmDelete = (item: NotificationTemplate): void => {
    confirm({
      title: '删除模板',
      content: `确认删除模板“${item.name}”？已发送消息保持不变。`,
      positiveText: '删除模板',
      onPositiveClick: () =>
        run(() => store.deleteTemplate(item.id, item.revision), '模板已删除'),
    })
  }

  /** 失败投递仅重试指定记录，避免重复发送成功通道。 */
  const retry = async (id: string): Promise<void> => {
    await run(() => store.retryDelivery(id), '已重试投递，请查看最新状态')
  }
  /** 独立刷新审计，不重置收件箱查询。 */
  const refreshAudit = async (): Promise<void> => {
    if (auditLoading.value) return
    auditLoading.value = true
    try {
      await store.listAudit()
    } catch (error) {
      message.error(error instanceof Error ? error.message : '审计加载失败')
    } finally {
      auditLoading.value = false
    }
  }
  /** 演示通道送达明确标注模拟语义。 */
  const deliveryLabel = (status: NotificationDelivery['status']): string =>
    status === 'delivered' && store.mode === 'demo'
      ? '模拟送达'
      : DELIVERY_STATUS[status]
  /** 为治理表格创建一致的紧凑操作按钮。 */
  const button = (label: string, onClick: () => void, disabled = busy.value) =>
    h(
      NButton,
      { text: true, size: 'small', type: 'primary', disabled, onClick },
      { default: () => label }
    )
  const templateColumns = computed<TableColumn<NotificationTemplate>[]>(() => [
    { key: 'name', title: '模板名称', minWidth: 160 },
    { key: 'title', title: '标题', minWidth: 200 },
    {
      key: 'enabled',
      title: '状态',
      minWidth: 90,
      render: row =>
        h(
          NTag,
          {
            type: row.enabled ? 'success' : 'default',
            bordered: false,
            size: 'small',
          },
          { default: () => (row.enabled ? '已启用' : '已停用') }
        ),
    },
    {
      key: 'updatedAt',
      title: '更新时间',
      minWidth: 180,
      render: row => formatMessageTime(row.updatedAt),
    },
    {
      key: 'actions',
      title: '操作',
      width: 130,
      render: row =>
        h(
          NSpace,
          {},
          {
            default: () => [
              button('编辑', () => openTemplate(row)),
              button('删除', () => confirmDelete(row)),
            ],
          }
        ),
    },
  ])
  const dispatchColumns = computed<TableColumn<NotificationDispatch>[]>(() => [
    { key: 'title', title: '标题', minWidth: 220 },
    {
      key: 'status',
      title: '状态',
      minWidth: 120,
      render: row =>
        h(
          NTag,
          {
            type:
              row.status === 'sent'
                ? 'success'
                : row.status === 'scheduled'
                  ? 'warning'
                  : 'default',
            size: 'small',
            bordered: false,
          },
          { default: () => DISPATCH_STATUS[row.status] }
        ),
    },
    {
      key: 'channels',
      title: '通道',
      minWidth: 160,
      render: row =>
        row.channels
          .map(channel => getOptionLabel(CHANNEL_OPTIONS, channel))
          .join(' / '),
    },
    {
      key: 'scheduledAt',
      title: '计划时间',
      minWidth: 180,
      render: row =>
        row.scheduledAt ? formatMessageTime(row.scheduledAt) : '立即发送',
    },
    {
      key: 'actions',
      title: '操作',
      width: 260,
      render: row =>
        h(
          NSpace,
          {},
          {
            default: () => [
              ...(row.status === 'draft'
                ? [
                    button('编辑', () => openDispatch(row)),
                    button('发送', () => confirmSend(row)),
                  ]
                : []),
              ...(['sent', 'scheduled'].includes(row.status)
                ? [button('撤回', () => confirmWithdraw(row))]
                : []),
              button('投递记录', () => {
                deliveryDispatchId.value = row.id
              }),
            ],
          }
        ),
    },
  ])
  const auditColumns: TableColumn<NotificationAudit>[] = [
    {
      key: 'action',
      title: '操作',
      minWidth: 160,
      render: row => AUDIT_ACTION_LABELS[row.action] ?? row.action,
    },
    {
      key: 'resourceId',
      title: '目标记录',
      minWidth: 210,
      ellipsis: { tooltip: true },
    },
    { key: 'detail', title: '说明', minWidth: 260 },
    { key: 'actorId', title: '操作人', minWidth: 140 },
    {
      key: 'at',
      title: '时间',
      minWidth: 180,
      render: row => formatMessageTime(row.at),
    },
  ]
  watch(
    () => store.scopeKey,
    () => {
      showEditor.value = false
      showPreview.value = false
      deliveryDispatchId.value = null
    }
  )
</script>

<style lang="scss" scoped>
  @use './index.scss';
</style>
