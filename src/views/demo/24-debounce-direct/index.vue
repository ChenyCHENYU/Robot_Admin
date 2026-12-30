<!--
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2025-06-26 11:08:55
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2025-06-26 16:28:18
 * @FilePath: \Robot_Admin\src\views\demo\24-debounce-direct\index.vue
 * @Description: 防抖指令演示页面
 * Copyright (c) 2025 by CHENY, All Rights Reserved 😎. 
-->

<template>
  <div class="debounce-demo-page">
    <c_vTitle
      title="v-debounce 防抖指令场景示例"
      icon="mdi:timer-outline"
      description="通过 v-debounce 指令对事件进行防抖处理，避免高频操作导致重复执行"
    />

    <NGrid
      cols="1 820:2"
      :x-gap="24"
      :y-gap="16"
    >
      <!-- 左侧演示区 -->
      <NGridItem>
        <NSpace
          vertical
          size="large"
        >
          <!-- 基础防抖演示 -->
          <NCard
            title="基础防抖演示"
            size="small"
          >
            <div class="demo-container">
              <div class="demo-row">
                <NButton
                  v-debounce="DEMO_CONFIG.DEFAULT_DELAY"
                  type="primary"
                  @click="basic.custom++"
                >
                  防抖按钮 (300ms)
                </NButton>
                <NText depth="3">点击计数: {{ basic.custom }}</NText>
              </div>

              <div class="demo-row">
                <NButton
                  v-debounce
                  type="default"
                  @click="basic.default++"
                >
                  默认防抖按钮 (300ms)
                </NButton>
                <NText depth="3">点击计数: {{ basic.default }}</NText>
              </div>

              <div class="demo-row">
                <NButton
                  type="warning"
                  @click="basic.normal++"
                >
                  普通按钮 (无防抖)
                </NButton>
                <NText depth="3">点击计数: {{ basic.normal }}</NText>
              </div>
            </div>
            <NDivider />
            <NText depth="3">
              快速连续点击对比：防抖按钮会延迟执行，普通按钮立即响应每次点击
            </NText>
          </NCard>

          <!-- 高级配置演示 -->
          <NCard
            title="高级配置演示"
            size="small"
          >
            <div class="demo-container">
              <div class="demo-row">
                <NButton
                  v-debounce="{
                    delay: DEMO_CONFIG.SLOW_DELAY,
                  }"
                  type="info"
                  @click="config.slow++"
                >
                  慢速防抖 (1000ms)
                </NButton>
                <NText depth="3">执行计数: {{ config.slow }}</NText>
              </div>

              <div class="demo-row">
                <NButton
                  v-debounce="{
                    delay: DEMO_CONFIG.IMMEDIATE_DELAY,
                    immediate: true,
                  }"
                  type="success"
                  @click="config.immediate++"
                >
                  立即执行防抖 (500ms)
                </NButton>
                <NText depth="3">执行计数: {{ config.immediate }}</NText>
              </div>

              <div class="demo-row">
                <NButton
                  v-debounce="{
                    delay: DEMO_CONFIG.CALLBACK_DELAY,
                    handler: () => config.executed++,
                    onCancel: () => config.canceled++,
                  }"
                  type="error"
                >
                  回调演示 (800ms)
                </NButton>
                <NSpace>
                  <NText depth="3">执行: {{ config.executed }}</NText>
                  <NText depth="3">取消: {{ config.canceled }}</NText>
                </NSpace>
              </div>
            </div>
            <NDivider />
            <NText depth="3">
              支持延迟时间、立即执行、执行和取消回调等配置
            </NText>
          </NCard>

          <!-- 动态配置演示 -->
          <NCard
            title="动态配置演示"
            size="small"
          >
            <NSpace vertical>
              <NSpace>
                <NSwitch v-model:value="dynamic.enabled" />
                <NText>启用防抖</NText>

                <NInputNumber
                  v-model:value="dynamic.delay"
                  :min="DEMO_CONFIG.DELAY_MIN"
                  :max="DEMO_CONFIG.DELAY_MAX"
                  :step="DEMO_CONFIG.DELAY_STEP"
                  placeholder="延迟时间"
                  style="width: 120px"
                  class="mt--6px"
                />
                <NText>ms</NText>

                <NSwitch v-model:value="dynamic.immediate" />
                <NText>立即执行</NText>
              </NSpace>

              <div class="demo-container">
                <div class="demo-row">
                  <NButton
                    v-debounce="{
                      disabled: !dynamic.enabled,
                      delay: dynamic.delay,
                      immediate: dynamic.immediate,
                      handler: () => dynamic.executed++,
                      onCancel: () => dynamic.canceled++,
                    }"
                    type="primary"
                  >
                    动态配置按钮
                  </NButton>
                  <NSpace>
                    <NText depth="3">执行: {{ dynamic.executed }}</NText>
                    <NText depth="3">取消: {{ dynamic.canceled }}</NText>
                  </NSpace>
                </div>
              </div>

              <NSpace>
                <NTag>防抖状态: {{ dynamic.enabled ? '启用' : '禁用' }}</NTag>
                <NTag type="info">延迟: {{ dynamic.delay }}ms</NTag>
                <NTag type="success">
                  模式:
                  {{ dynamic.immediate ? '立即执行' : '延迟执行' }}
                </NTag>
              </NSpace>
            </NSpace>
            <NDivider />
            <NText depth="3">支持响应式配置，实时修改防抖参数</NText>
          </NCard>

          <!-- 实际应用场景 -->
          <NCard
            title="实际应用场景"
            size="small"
          >
            <NTabs
              v-model:value="tabs.scenario"
              type="line"
              size="small"
            >
              <!-- 表单提交场景 -->
              <NTabPane
                name="submit"
                tab="表单提交"
              >
                <div class="demo-container">
                  <C_Form
                    :key="formKey"
                    v-model="model"
                    :options="FORM_OPTIONS"
                    :config="formConfig"
                    @submit="showSubmitSuccess()"
                  >
                    <template #action="{ submit, submitting }">
                      <NSpace>
                        <NButton
                          v-debounce="{
                            delay: DEMO_CONFIG.SUBMIT_DELAY,
                            handler: submit,
                          }"
                          type="primary"
                          :loading="submitting"
                        >
                          提交表单 (防重复点击)
                        </NButton>
                        <NButton
                          type="default"
                          @click="resetForm"
                        >
                          重置
                        </NButton>
                      </NSpace>
                    </template>
                  </C_Form>

                  <div class="form-status">
                    <NSpace>
                      <NTag>提交次数: {{ submissionCount }}</NTag>
                      <NTag
                        type="success"
                        v-if="submitSucceeded"
                      >
                        模拟提交完成
                      </NTag>
                    </NSpace>
                  </div>
                </div>
              </NTabPane>

              <!-- 操作按钮场景 -->
              <NTabPane
                name="action"
                tab="操作按钮"
              >
                <div class="demo-container">
                  <NSpace vertical>
                    <div class="demo-row">
                      <NButton
                        v-debounce="500"
                        type="error"
                        @click="actions.deleted++"
                      >
                        删除操作 (防误删)
                      </NButton>
                      <NText depth="3">删除次数: {{ actions.deleted }}</NText>
                    </div>

                    <div class="demo-row">
                      <NButton
                        v-debounce="{
                          delay: 600,
                          immediate: false,
                        }"
                        type="warning"
                        @click="actions.saved++"
                      >
                        保存数据 (防抖保存)
                      </NButton>
                      <NText depth="3">保存次数: {{ actions.saved }}</NText>
                    </div>

                    <div class="demo-row">
                      <NButton
                        v-debounce="800"
                        type="info"
                        @click="actions.refreshed++"
                      >
                        刷新数据 (防抖刷新)
                      </NButton>
                      <NText depth="3">刷新次数: {{ actions.refreshed }}</NText>
                    </div>
                  </NSpace>
                </div>
              </NTabPane>
            </NTabs>
            <NDivider />
            <NText depth="3">防止重复点击、误操作等实际业务场景</NText>
          </NCard>
        </NSpace>
      </NGridItem>

      <!-- 右侧代码展示 -->
      <NGridItem>
        <NCard
          title="使用示例"
          size="small"
        >
          <NTabs
            v-model:value="tabs.code"
            type="line"
            size="small"
          >
            <NTabPane
              v-for="(code, key) in CODE_EXAMPLES"
              :key="key"
              :name="key"
              :tab="TAB_TITLES[key as keyof typeof TAB_TITLES]"
            >
              <C_Code
                :code="code"
                language="html"
              />
            </NTabPane>
          </NTabs>
        </NCard>
      </NGridItem>
    </NGrid>
  </div>
</template>

<script setup lang="ts">
  import { useTimeoutFn } from '@vueuse/core'
  import { defineFormConfig } from '@robot-admin/naive-ui-components/C_Form'
  import { delayWithSignal } from '@/utils/abort'
  import { CODE_EXAMPLES, DEMO_CONFIG, FORM_OPTIONS, TAB_TITLES } from './data'

  defineOptions({ name: 'Demo24DebounceDirect' })
  const tabs = reactive({ code: 'basic', scenario: 'submit' })
  const basic = reactive({ custom: 0, default: 0, normal: 0 })
  const config = reactive({ slow: 0, immediate: 0, executed: 0, canceled: 0 })
  const dynamic = reactive({
    enabled: true,
    delay: 500,
    immediate: false,
    executed: 0,
    canceled: 0,
  })
  const actions = reactive({ deleted: 0, saved: 0, refreshed: 0 })
  const model = ref({ username: '', email: '' })
  const submissionCount = ref(0)
  const formKey = ref(0)
  const feedback = useTimeoutFn(
    () => undefined,
    DEMO_CONFIG.SUCCESS_DISPLAY_DURATION,
    { immediate: false }
  )
  const { isPending: submitSucceeded, start: showSubmitSuccess } = feedback

  const formConfig = defineFormConfig<typeof model.value>({
    labelPlacement: 'left',
    labelWidth: 80,
    submitSuccessText: '',
    /** 延迟只模拟提交接口，组件负责提交互斥和取消。 */
    async onSubmit(_payload, context) {
      submissionCount.value++
      feedback.stop()
      await delayWithSignal(DEMO_CONFIG.SUBMIT_RESPONSE_DELAY, context?.signal)
    },
  })

  /** 重建表单时由组件取消提交，指令同时取消尚未触发的点击。 */
  const cancelSubmission = () => {
    feedback.stop()
    formKey.value++
  }

  const resetForm = () => {
    model.value = { username: '', email: '' }
    cancelSubmission()
  }

  watch(() => tabs.scenario, cancelSubmission)
  onDeactivated(cancelSubmission)
</script>

<style lang="scss" scoped>
  @use './index.scss';
</style>
