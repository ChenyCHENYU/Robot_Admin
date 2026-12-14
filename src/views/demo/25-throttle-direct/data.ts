/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2025-06-26 12:16:30
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2025-06-26 14:42:25
 * @FilePath: \Robot_Admin\src\views\demo\25-throttle-direct\data.ts
 * @Description: 节流指令演示页面数据
 * Copyright (c) 2025 by CHENY, All Rights Reserved 😎.
 */

/**
 * * @description Tab 标题映射常量
 */
export const TAB_TITLES = {
  basic: '基础用法',
  config: '配置选项',
  callback: '回调函数',
  dynamic: '动态配置',
  scenarios: '实际应用场景',
} as const

/**
 * * @description 演示配置常量，定义各种延迟时间和参数
 */
export const DEMO_CONFIG = {
  // 节流配置
  DEFAULT_DELAY: 300,
  SLOW_DELAY: 1000,
  LEADING_DELAY: 500,
  TRAILING_DELAY: 600,

  // 动态配置范围
  DELAY_MIN: 100,
  DELAY_MAX: 3000,
  DELAY_STEP: 100,

  // 应用场景延迟
  SEARCH_DELAY: 500,
  LOAD_DELAY: 800,
  LIKE_DELAY: 400,
  SHARE_DELAY: 600,
  DOWNLOAD_DELAY: 1000,
  SEARCH_RESPONSE_DELAY: 800,
  LOAD_RESPONSE_DELAY: 1000,
} as const

export const SEARCH_EXAMPLES = [
  {
    id: 1,
    title: 'Vue 3 节流指令使用指南',
    description: '深入了解 Vue 3 节流指令的使用方法和最佳实践',
  },
  {
    id: 2,
    title: 'JavaScript 节流与防抖详解',
    description: '详细对比节流和防抖的区别，及其在实际项目中的应用',
  },
  {
    id: 3,
    title: '前端性能优化之函数节流',
    description: '使用函数节流技术优化前端应用性能的实践方案',
  },
  {
    id: 4,
    title: 'React 中的节流处理',
    description: '在 React 应用中实现函数节流的多种方案对比',
  },
  {
    id: 5,
    title: '移动端滚动优化实践',
    description: '使用节流技术优化移动端滚动事件的性能表现',
  },
  {
    id: 6,
    title: 'API 请求频率控制',
    description: '通过节流机制控制API请求频率，提升用户体验',
  },
] as const

/** 生成具有连续键的本地演示记录。 */
export function makeScrollItems(start: number, count: number) {
  const timestamp = new Date().toLocaleTimeString()
  return Array.from({ length: count }, (_, offset) => ({
    id: start + offset,
    timestamp,
  }))
}

/**
 * * @description 脚本标签常量，避免字符串中的转义问题
 */
const SCRIPT_END_TAG = '<' + '/script>'

/**
 * * @description 代码示例常量，展示节流指令的各种用法
 */
export const CODE_EXAMPLES = {
  basic: `<!-- 指定延迟时间 -->
<NButton v-throttle="300" @click="handleClick">
  节流按钮 (300ms)
</NButton>

<!-- 使用默认配置 -->
<NButton v-throttle @click="handleClick">
  默认节流按钮
</NButton>

<!-- 普通按钮对比 -->
<NButton @click="handleClick">
  普通按钮 (无节流)
</NButton>`,

  config: `<!-- 自定义延迟时间和回调 -->
<NButton v-throttle="{
  delay: 1000,
  onExecute: handleExecute,
  onThrottle: handleThrottle
}" @click="handleClick">
  慢速节流 (1000ms)
</NButton>

<!-- 仅前缘执行 -->
<NButton v-throttle="{
  delay: 500,
  leading: true,
  trailing: false
}" @click="handleClick">
  仅前缘执行
</NButton>

<!-- 仅后缘执行 -->
<NButton v-throttle="{
  delay: 600,
  leading: false,
  trailing: true
}" @click="handleClick">
  仅后缘执行
</NButton>`,

  callback: `<script setup>
// 回调函数
const handleExecute = () => {
  console.log('节流执行')
}

const handleThrottle = () => {
  console.log('触发节流')
}
${SCRIPT_END_TAG}

<!-- 回调函数演示 -->
<NButton v-throttle="{
  delay: 500,
  onExecute: handleExecute,
  onThrottle: handleThrottle
}" @click="handleClick">
  回调演示按钮
</NButton>`,

  dynamic: `<script setup>
const throttleEnabled = ref(true)
const throttleDelay = ref(500)
const leadingMode = ref(true)
const trailingMode = ref(true)

const handleExecute = () => {
  console.log('节流执行')
}

const handleThrottle = () => {
  console.log('触发节流')
}
${SCRIPT_END_TAG}

<!-- 动态配置 -->
<template>
  <NSpace>
    <NSwitch v-model:value="throttleEnabled" />
    <NText>启用节流</NText>

    <NInputNumber v-model:value="throttleDelay" :min="100" :max="3000" />
    <NText>延迟时间(ms)</NText>

    <NSwitch v-model:value="leadingMode" />
    <NText>前缘执行</NText>

    <NSwitch v-model:value="trailingMode" />
    <NText>后缘执行</NText>
  </NSpace>

  <NButton v-throttle="{
    disabled: !throttleEnabled,
    delay: throttleDelay,
    leading: leadingMode,
    trailing: trailingMode,
    onExecute: handleExecute,
    onThrottle: handleThrottle
  }" @click="handleClick">
    动态配置节流
  </NButton>
</template>`,

  scenarios: `<!-- 1. 搜索优化 -->
<NButton
  v-throttle="{
    delay: 500,
    onExecute: () => console.log('搜索执行')
  }"
  type="primary"
  @click="handleSearch"
  :loading="isSearching"
>
  搜索 (节流 500ms)
</NButton>

<!-- 2. 滚动加载 -->
<NButton
  v-throttle="{
    delay: 800,
    leading: true,
    trailing: false
  }"
  @click="handleLoadMore"
  :loading="isLoading"
>
  加载更多 (前缘节流)
</NButton>

<!-- 3. 点赞操作 -->
<NButton
  v-throttle="400"
  type="primary"
  @click="handleLike"
>
  点赞 ❤️ (节流 400ms)
</NButton>

<!-- 4. 分享功能 -->
<NButton
  v-throttle="{
    delay: 600,
    leading: true,
    trailing: false,
    onExecute: handleShareExecute
  }"
  @click="handleShare"
>
  分享 📤 (前缘节流)
</NButton>`,
} as const
