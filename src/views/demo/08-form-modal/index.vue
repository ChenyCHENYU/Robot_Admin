<!--
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2025-06-04 19:20:15
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2026-03-28 12:25:44
 * @FilePath: \Robot_Admin\src\views\demo\08-form-modal\index.vue
 * @Description: 多模态表单 - 演示页面
 * Copyright (c) 2025 by CHENY, All Rights Reserved 😎.
-->

<template>
  <div class="form-modal-demo">
    <c_vTitle
      title="表单容器组件场景示例"
      icon="mdi:form-dropdown"
      description="支持模态框、抽屉、侧边栏、气泡卡片、向导等5种表单容器场景"
    />

    <!-- 卡片网格 -->
    <div class="demo-grid">
      <NCard
        v-for="card in cards"
        :key="card.key"
        class="demo-card"
        :bordered="false"
        hoverable
        @click="containerActions[card.key]()"
      >
        <template #header>
          <div class="card-header">
            <h3>{{ card.title }}</h3>
            <NTag
              :type="card.tagType"
              size="small"
              round
            >
              {{ card.tag }}
            </NTag>
          </div>
          <p class="card-desc">{{ card.description }}</p>
        </template>

        <div class="card-features">
          <NTag
            v-for="f in card.features"
            :key="f"
            size="small"
            round
          >
            {{ f }}
          </NTag>
        </div>

        <template #action>
          <!-- Popover 特殊处理：按钮即触发器 -->
          <NPopover
            v-if="card.key === 'popover'"
            v-model:show="showPopover"
            trigger="click"
            placement="top"
            @click.stop
          >
            <template #trigger>
              <NButton
                type="primary"
                secondary
                block
              >
                <template #icon>
                  <C_Icon
                    :name="card.icon"
                    aria-hidden="true"
                  />
                </template>
                {{ card.buttonText }}
              </NButton>
            </template>
            <div class="popover-form">
              <C_Form
                v-if="showPopover"
                @submit="showPopover = false"
                :options="popoverOptions"
                :config="popoverConfig"
                v-model="popoverData"
              >
                <template #action="{ submit, submitting }">
                  <NSpace justify="end">
                    <NButton
                      :disabled="submitting"
                      @click="showPopover = false"
                      >取消</NButton
                    >
                    <NButton
                      type="primary"
                      :loading="submitting"
                      @click="submit"
                      >保存</NButton
                    >
                  </NSpace>
                </template>
              </C_Form>
            </div>
          </NPopover>

          <NButton
            v-else
            type="primary"
            :secondary="card.key !== 'modal'"
            block
          >
            <template #icon>
              <C_Icon
                :name="card.icon"
                aria-hidden="true"
              />
            </template>
            {{
              card.key === 'sidebar' && showSidebar
                ? '收起侧边栏'
                : card.buttonText
            }}
          </NButton>
        </template>
      </NCard>
    </div>

    <!-- 模态框 -->
    <C_FormModal
      ref="modalRef"
      :editor="editor"
      :options="modalOptions"
      :config="modalConfig"
      :before-close="confirmDiscard"
      :renderers="renderers"
      save-text="保存用户资料"
    />

    <!-- 抽屉 -->
    <NDrawer
      v-model:show="showDrawer"
      :width="500"
      placement="right"
    >
      <NDrawerContent>
        <template #header>
          <div class="drawer-header">
            <span>商品详情配置</span>
            <NTag
              type="success"
              size="small"
              >默认布局</NTag
            >
          </div>
        </template>
        <C_Form
          v-if="showDrawer"
          @submit="showDrawer = false"
          ref="drawerFormRef"
          :options="drawerOptions"
          :config="drawerConfig"
          v-model="drawerData"
        />
        <template #footer>
          <NSpace justify="end">
            <NButton
              :disabled="drawerSubmitting"
              @click="showDrawer = false"
              >取消</NButton
            >
            <NButton
              type="primary"
              :loading="drawerSubmitting"
              :disabled="!drawerFormRef || drawerSubmitting"
              @click="drawerFormRef?.submit()"
              >保存</NButton
            >
          </NSpace>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 侧边栏 -->
    <div
      class="sidebar"
      :class="{ collapsed: !showSidebar }"
    >
      <NCard
        v-if="showSidebar"
        class="sidebar-card"
      >
        <template #header>
          <div class="sidebar-header">
            <div class="header-info">
              <i class="i-mdi-air-filter mr-2" />
              <span>筛选条件</span>
              <NTag
                type="warning"
                size="small"
                class="ml-2"
                >紧凑布局</NTag
              >
            </div>
            <NButton
              quaternary
              circle
              size="small"
              @click="showSidebar = false"
            >
              <template #icon>
                <i class="i-mdi-close-octagon" />
              </template>
            </NButton>
          </div>
        </template>
        <C_Form
          :options="sidebarOptions"
          :config="sidebarConfig"
          v-model="sidebarData"
        />
      </NCard>
    </div>

    <!-- 步骤向导 -->
    <NModal
      v-model:show="showWizard"
      preset="card"
      title="项目创建向导"
      :style="{ width: '900px' }"
      size="huge"
      :closable="false"
    >
      <template #header-extra>
        <NTag
          type="success"
          size="small"
          >步骤布局</NTag
        >
      </template>
      <C_Form
        v-if="showWizard"
        @submit="showWizard = false"
        ref="wizardFormRef"
        :options="wizardOptions"
        :config="wizardConfig"
        v-model="wizardData"
      />
      <template #action>
        <NSpace justify="end">
          <NButton
            :disabled="wizardSubmitting"
            @click="showWizard = false"
            >取消</NButton
          >
          <NButton
            :disabled="wizardSubmitting"
            @click="wizardFormRef?.resetFields()"
            >重置</NButton
          >
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<script setup lang="ts">
  import type {
    FormInstance,
    FormRenderer,
  } from '@robot-admin/naive-ui-components/C_Form'
  import {
    useFormModalEditor,
    type FormModalBeforeCloseContext,
    type FormModalInstance,
  } from '@robot-admin/naive-ui-components/C_FormModal'
  import {
    cards,
    modalOptions,
    modalUsers,
    modalConfig,
    drawerOptions,
    drawerConfig,
    sidebarOptions,
    sidebarConfig,
    popoverOptions,
    popoverConfig,
    wizardOptions,
    wizardConfig,
    type ContainerKey,
    type ModalUser,
  } from './data'

  defineOptions({ name: 'FormModalDemo' })

  const dialog = useDialog()
  const { record } = useComponentDemoProgress()
  const users = ref(modalUsers.map(user => ({ ...user })))
  const modalRef = ref<FormModalInstance>()
  const activeIndex = ref(0)
  const { editor, open } = useFormModalEditor<ModalUser>(draft => {
    users.value[activeIndex.value] = draft
    record('edit')
  })

  /** 每次打开或切换时，从最近保存的记录建立新表单会话。 */
  function openUserModal(index = activeIndex.value) {
    const user = users.value[index]
    if (!user) return
    activeIndex.value = index
    open(user, `用户信息管理 · 记录 ${index + 1}`)
  }

  /** 沿用弹窗的未保存保护执行切换。 */
  function switchUser() {
    const nextIndex = (activeIndex.value + 1) % users.value.length
    return modalRef.value?.requestDiscard(() => openUserModal(nextIndex))
  }

  /** 由宿主展示确认，旧会话取消时同时收起确认框。 */
  function confirmDiscard({ signal }: FormModalBeforeCloseContext) {
    return new Promise<boolean>(resolve => {
      const settle = (discard: boolean) => {
        signal.removeEventListener('abort', abort)
        resolve(discard)
      }
      const abort = () => {
        confirmation.destroy()
        settle(false)
      }
      const confirmation = dialog.warning({
        title: '放弃未保存的修改？',
        content: '继续编辑会保留当前草稿，放弃后将恢复最近保存的资料。',
        positiveText: '放弃修改',
        negativeText: '继续编辑',
        onPositiveClick: () => settle(true),
        onAfterLeave: () => settle(false),
      })
      signal.addEventListener('abort', abort, { once: true })
    })
  }

  const renderers: Record<string, FormRenderer> = {
    demoUserSwitcher: () =>
      h(
        NButton,
        { size: 'small', onClick: switchUser },
        {
          icon: () =>
            h('span', {
              class: 'i-mdi:swap-horizontal',
              'aria-hidden': 'true',
            }),
          default: () => '切换到另一条记录',
        }
      ),
  }

  const showDrawer = ref(false)
  const showSidebar = ref(false)
  const showPopover = ref(false)
  const showWizard = ref(false)

  // ============ 表单引用 ============
  const drawerFormRef = ref<FormInstance>()
  const wizardFormRef = ref<FormInstance>()
  // 组件实例公开属性由 Vue 自动解包；组合函数返回的 Ref 才需要 .value。
  const drawerSubmitting = computed(
    () => drawerFormRef.value?.isSubmitting ?? false
  )
  const wizardSubmitting = computed(
    () => wizardFormRef.value?.isSubmitting ?? false
  )

  // ============ 表单数据 ============
  const drawerData = ref({})
  const sidebarData = ref({})
  const popoverData = ref({})
  const wizardData = ref({})

  const containerActions: Record<ContainerKey, () => void> = {
    modal: openUserModal,
    drawer: () => {
      showDrawer.value = true
    },
    sidebar: () => {
      showSidebar.value = !showSidebar.value
    },
    popover: () => {
      showPopover.value = true
    },
    wizard: () => {
      showWizard.value = true
    },
  }
</script>

<style lang="scss" scoped>
  @use './index.scss';

  .drawer-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    width: 100%;
  }
</style>
