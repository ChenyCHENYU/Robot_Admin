<!--
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-10-19
 * @Description: 审批流工作台，场景、设计画布和属性检查形成单一路径
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
-->
<template>
  <div class="plugin-workspace workflow-workspace">
    <header class="workspace-heading"
      ><div
        ><small>APPROVAL FLOW STUDIO</small><h1>工作流设计工作台</h1
        ><p>选择场景、配置节点、检查流程，再保存到本机或导出。</p></div
      ><div class="workspace-actions"
        ><span class="workspace-hint">{{
          saved ? `本机保存 ${saved}` : '演示流程 · 尚未保存到本机'
        }}</span
        ><NButton
          size="small"
          secondary
          @click="showApprovalSample = true"
        >
          <template #icon><span class="i-mdi-history" /></template>
          查看审批实例 </NButton
        ><NButton
          size="small"
          @click="exportJson"
          >导出当前流程</NButton
        ><NButton
          size="small"
          type="primary"
          @click="save"
          >保存到本机</NButton
        ></div
      ></header
    >
    <nav
      class="flow-scenarios"
      aria-label="流程场景"
    >
      <button
        v-for="item in workflowScenarios"
        :key="item.id"
        type="button"
        :title="item.description"
        :aria-pressed="currentScenario === item.id"
        @click="currentScenario = item.id"
      >
        <C_Icon
          :name="item.icon"
          :size="20"
        /><span
          ><strong>{{ item.name }}</strong
          ><small>{{ item.description }}</small></span
        >
      </button>
    </nav>
    <div class="flow-layout">
      <main class="workspace-panel"
        ><header class="workspace-toolbar"
          ><div
            ><h2>{{ current.name }}</h2
            ><small
              >{{ data.nodes.length }} 个节点 ·
              {{ data.edges.length }} 条连接</small
            ></div
          ><div class="workspace-actions"
            ><NRadioGroup
              v-model:value="mode"
              size="small"
              ><NRadioButton value="edit">编辑</NRadioButton
              ><NRadioButton value="preview"
                >只读预览</NRadioButton
              ></NRadioGroup
            ><NButton
              size="tiny"
              @click="validate"
              >检查流程</NButton
            ><NButton
              size="tiny"
              :disabled="mode !== 'edit'"
              @click="restore"
              >恢复模板</NButton
            ></div
          ></header
        >
        <div
          class="flow-canvas"
          :class="{ 'is-preview': mode === 'preview' }"
          ><C_WorkFlow
            ref="workflowRef"
            :key="currentScenario"
            v-model="data"
            :users="userList"
            :departments="deptList"
            :condition-fields="CONDITION_FIELDS"
            :readonly="mode === 'preview'"
            :allow-cycles="false"
            :theme="themeStore.isDark ? 'dark' : 'light'"
            @node-click="node => selectNode(node.id)"
            @edge-click="selectEdge"
            @save="save" /></div
        ><footer class="workspace-footer"
          ><span>{{
            mode === 'edit'
              ? '点击画布节点打开完整配置；节点下方 + 添加后续步骤'
              : '只读预览中，拖动和配置操作已禁用'
          }}</span
          ><span>各场景草稿独立保留</span></footer
        ></main
      >
      <aside class="workspace-panel flow-inspector">
        <section
          v-if="selectedEdge"
          class="workspace-section"
          aria-label="选中连线"
        >
          <h2>连线详情</h2>
          <p
            >{{ nodeTitle(selectedEdge.source) }} →
            {{ nodeTitle(selectedEdge.target) }}</p
          >
          <p class="workspace-hint">{{
            selectedEdge.label || '未设置连线标签'
          }}</p>
          <small>{{ selectedEdge.id }}</small>
        </section>
        <section class="workspace-section">
          <div class="flow-inspector-heading"
            ><span class="i-mdi-tune-variant" /><h2>节点属性</h2
            ><span class="flow-node-type">{{
              selected ? NODE_LABELS[selected.type] : '未选择'
            }}</span></div
          >
          <NSelect
            :value="selectedId"
            size="small"
            aria-label="选择流程节点"
            :options="
              data.nodes.map(node => ({
                label: node.data.title,
                value: node.id,
              }))
            "
            @update:value="selectNode"
          />
          <template v-if="selected">
            <label class="workspace-label"
              ><span>节点名称</span
              ><NInput
                :value="selected.data.title"
                :disabled="mode !== 'edit'"
                :maxlength="80"
                :input-props="{ 'aria-label': '节点名称' }"
                @update:value="updateTitle"
            /></label>
            <template v-if="selected.type !== 'condition'">
              <label class="workspace-label"
                ><span>{{
                  selected.type === 'start'
                    ? '发起人员'
                    : selected.type === 'copy'
                      ? '抄送人员'
                      : '审批人员'
                }}</span
                ><NSelect
                  :value="selectedUsers.map(user => user.id)"
                  multiple
                  filterable
                  :disabled="mode !== 'edit'"
                  :options="USER_OPTIONS"
                  aria-label="配置节点人员"
                  @update:value="updateMembers"
              /></label>
              <div class="flow-people"
                ><div
                  v-for="user in selectedUsers"
                  :key="user.id"
                  class="flow-person"
                  ><img
                    :src="user.avatar"
                    :alt="user.name"
                  /><span
                    ><strong>{{ user.name }}</strong
                    ><small
                      >{{ user.department }} · {{ user.role }}</small
                    ></span
                  ></div
                ><p
                  v-if="!selectedUsers.length"
                  class="workspace-hint"
                  >选择人员后，头像会同步显示在画布。</p
                ></div
              >
            </template>
            <label
              v-if="selected.type === 'approval'"
              class="workspace-label"
              ><span>审批方式</span
              ><NSelect
                :value="selected.data.approvalMode ?? 'any'"
                :disabled="mode !== 'edit'"
                :options="[
                  { label: '或签 · 一人同意即可', value: 'any' },
                  { label: '会签 · 所有人同意', value: 'all' },
                  { label: '顺序 · 按人员顺序审批', value: 'sequence' },
                ]"
                aria-label="审批方式"
                @update:value="updateApprovalMode"
            /></label>
            <template v-if="selected.type === 'condition'">
              <div
                v-for="(condition, index) in selected.data.conditions ?? []"
                :key="condition.id"
                class="flow-condition"
              >
                <NInput
                  :value="condition.name"
                  placeholder="分支名称"
                  :disabled="mode !== 'edit'"
                  :input-props="{ 'aria-label': `分支名称 ${index + 1}` }"
                  @update:value="
                    setConditions(
                      (selected.data.conditions ?? []).map((item, i) =>
                        i === index ? { ...item, name: $event } : item
                      )
                    )
                  "
                />
                <p>{{
                  condition.isDefault
                    ? '默认分支 · 其他条件均未命中时使用'
                    : `${condition.field} ${condition.operator} ${condition.value}`
                }}</p
                ><span class="workspace-hint"
                  >去向：{{
                    condition.targetNodeId
                      ? nodeTitle(condition.targetNodeId)
                      : '尚未绑定'
                  }}。点击条件节点可编辑规则与去向。</span
                >
              </div>
            </template>
            <p class="flow-inspector-note"
              ><span
                class="i-mdi-information-outline"
              />属性即时同步到画布；点击节点可打开完整配置。</p
            >
          </template>
          <NEmpty
            v-else
            description="点击画布节点开始配置"
          />
        </section>
        <section class="workspace-section"
          ><h2>检查结果</h2
          ><p v-if="validationErrors === null"
            >点击“检查流程”验证审批人、分支配置和节点连接。</p
          ><NTag
            v-else
            :type="validationErrors.length ? 'warning' : 'success'"
            size="small"
            >{{
              validationErrors.length
                ? `${validationErrors.length} 项待处理`
                : '当前规则检查通过'
            }}</NTag
          ><button
            v-for="(issue, index) in validationErrors"
            :key="index"
            class="flow-issue"
            type="button"
            @click="selectNode(issue.nodeId)"
            ><strong>{{ issue.nodeName }}</strong
            ><span>{{ issue.message }}</span></button
          ></section
        ></aside
      >
    </div>
    <C_ApprovalViewer
      v-if="showApprovalSample"
      v-model:show="showApprovalSample"
      :business-key="demoApprovalKey"
      :source="demoApprovalSource"
      title="请假审批 · 演示实例"
    />
  </div>
</template>
<script setup lang="ts">
  import { addCollection } from '@iconify/vue'
  import '@vue-flow/core/dist/style.css'
  import '@vue-flow/core/dist/theme-default.css'
  import { downloadBlob } from '@robot-admin/file-utils'
  import type {
    WorkflowData,
    WorkflowNode,
    WorkflowEdge,
    ValidationError,
    WorkflowExpose,
    ApprovalMode,
    Condition,
  } from '@robot-admin/naive-ui-components/C_WorkFlow'
  import { restoreWorkflowDrafts } from './workflowDrafts'
  import { s_themeStore } from '@/stores/theme'
  import {
    workflowScenarios,
    userList,
    hydrateWorkflowPeople,
    deptList,
    CONDITION_FIELDS,
    NODE_LABELS,
    USER_OPTIONS,
    demoApprovalKey,
    demoApprovalSource,
  } from './data'
  defineOptions({ name: 'Demo28WorkFlowEditor' })
  addCollection(__FLOW_ICONS__)
  const themeStore = s_themeStore()
  const showApprovalSample = ref(false)
  onDeactivated(() => {
    showApprovalSample.value = false
  })

  const STORAGE_KEY = 'robot-admin:workflow-workspace:v1'
  const clone = (data: WorkflowData): WorkflowData =>
    JSON.parse(JSON.stringify(data))

  const message = useMessage()
  const dialog = useDialog()
  const currentScenario = ref('leave-approval')
  const mode = ref('edit')
  const drafts = ref<Record<string, WorkflowData>>(
    Object.fromEntries(
      workflowScenarios.map(item => [item.id, clone(item.template)])
    )
  )
  const saved = ref('')
  const selectedId = ref('start-1')
  const selectedEdgeId = ref('')
  const validationErrors = ref<ValidationError[] | null>(null)
  const workflowRef = ref<WorkflowExpose | null>(null)
  const current = computed(() =>
    workflowScenarios.find(item => item.id === currentScenario.value)!
  )
  const data = computed({
    get: () => drafts.value[currentScenario.value],
    set: (value: WorkflowData) => {
      drafts.value = { ...drafts.value, [currentScenario.value]: value }
      validationErrors.value = null
    },
  })
  const selected = computed(() =>
    data.value.nodes.find(item => item.id === selectedId.value)
  )
  const selectedEdge = computed(() =>
    data.value.edges.find(edge => edge.id === selectedEdgeId.value)
  )
  /** 详情始终读取当前模型名称，避免沿用点击时的旧节点快照。 */
  const nodeTitle = (id: string) =>
    data.value.nodes.find(node => node.id === id)?.data.title ?? id
  const selectedUsers = computed(() => {
    const node = selected.value
    if (!node) return []
    return node.type === 'approval'
      ? (node.data.approvers ?? [])
      : node.type === 'copy'
        ? (node.data.copyUsers ?? [])
        : (node.data.initiators ?? [])
  })
  const updateSelected = (update: (node: WorkflowNode) => WorkflowNode) => {
    if (mode.value !== 'edit' || !selected.value) return
    const node = selected.value
    const next = update(node)
    if (next === node) return
    data.value = {
      ...data.value,
      nodes: data.value.nodes.map(item => (item.id === node.id ? next : item)),
    }
  }

  /** 顺序审批沿用用户的选择顺序。 */
  const updateMembers = (ids: string[]) => {
    const members = ids.flatMap(
      id => userList.find(user => user.id === id) ?? []
    )
    updateSelected(node => {
      if (node.type === 'approval')
        return { ...node, data: { ...node.data, approvers: members } }
      if (node.type === 'copy')
        return { ...node, data: { ...node.data, copyUsers: members } }
      if (node.type === 'start')
        return { ...node, data: { ...node.data, initiators: members } }
      return node
    })
  }
  const updateApprovalMode = (approvalMode: ApprovalMode) =>
    updateSelected(node =>
      node.type === 'approval'
        ? { ...node, data: { ...node.data, approvalMode } }
        : node
    )
  const setConditions = (conditions: Condition[]) =>
    updateSelected(node =>
      node.type === 'condition'
        ? { ...node, data: { ...node.data, conditions } }
        : node
    )
  const save = () => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ version: 1, drafts: drafts.value })
      )
      saved.value = new Date().toLocaleTimeString('zh-CN', {
        hour: '2-digit',
        minute: '2-digit',
      })
      message.success('所有场景草稿已保存到当前浏览器')
    } catch {
      message.error('本机保存失败，请导出 JSON 留存')
    }
  }
  const selectNode = (id: string | null) => {
    selectedId.value = id ?? ''
    selectedEdgeId.value = ''
  }
  /** 连线点击只接收组件公开快照，详情跟随当前流程数据更新。 */
  const selectEdge = (edge: WorkflowEdge) => {
    selectedEdgeId.value = edge.id
  }
  const updateTitle = (title: string) =>
    updateSelected(node => {
      const updated = { ...node }
      updated.data = { ...node.data, title }
      return updated
    })
  const validate = () => {
    const editor = workflowRef.value
    if (!editor) return
    validationErrors.value = editor.validateWorkflow()
  }
  const restore = () => {
    const scenario = current.value
    dialog.warning({
      title: '恢复当前场景模板',
      content: '当前场景的修改将被示例模板替换，其他场景草稿会保留。',
      positiveText: '恢复模板',
      negativeText: '保留修改',
      onPositiveClick: () => {
        const template = clone(scenario.template)
        if (currentScenario.value === scenario.id) {
          data.value = template
          selectNode(template.nodes[0]?.id ?? '')
        } else {
          drafts.value[scenario.id] = template
        }
      },
    })
  }
  const exportJson = () => {
    const blob = new Blob([JSON.stringify(data.value, null, 2)], {
      type: 'application/json',
    })
    downloadBlob(blob, `${currentScenario.value}-workflow.json`)
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const restored = restoreWorkflowDrafts(raw)
      drafts.value = {
        ...drafts.value,
        ...Object.fromEntries(
          Object.entries(restored).map(([id, value]) => [
            id,
            hydrateWorkflowPeople(value),
          ])
        ),
      }
      saved.value = '已恢复'
    }
  } catch {
    message.warning('本机草稿无法恢复，已使用内置模板')
  }
  watch(currentScenario, () => {
    selectNode(data.value.nodes[0]?.id ?? '')
    validationErrors.value = null
  })
</script>
<style lang="scss" scoped>
  @use './index.scss';
</style>
