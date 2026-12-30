<!--
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2025-06-26 19:06:26
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2025-06-27 09:20:21
 * @FilePath: \Robot_Admin\src\views\iframe\blank-docs.vue
 * @Description: 外链内嵌文档处理页面（勿改勿删☘️不想写守卫里面，就这里玩咯）
 * Copyright (c) 2025 by CHENY, All Rights Reserved 😎.
 -->

<template>
  <div class="h-full p-4">
    <!-- 新窗口可能被拦截，保留可直接操作的链接。 -->
    <section
      v-if="isExternal && frameSrc"
      class="flex flex-col items-center justify-center gap-4 h-full"
    >
      <h2 class="text-lg font-medium">{{ routeTitle }}</h2>
      <NButton
        tag="a"
        type="primary"
        :href="frameSrc"
        :target="target"
        rel="noopener noreferrer"
      >
        <template #icon><C_Icon name="mdi:open-in-new" /></template>
        {{ target === '_blank' ? '在新窗口打开' : '打开页面' }}
      </NButton>
      <NText
        depth="3"
        class="text-sm break-all"
        >{{ frameSrc }}</NText
      >
    </section>

    <!-- 内嵌 iframe（仅在设置为非外部时显示） -->
    <section
      v-else-if="frameSrc"
      class="flex flex-col h-full min-h-0 gap-3"
    >
      <header class="flex items-center justify-between gap-3">
        <h2 class="m-0 text-base font-medium">{{ routeTitle }}</h2>
        <NButton
          tag="a"
          text
          type="primary"
          :href="frameSrc"
          target="_blank"
          rel="noopener noreferrer"
        >
          在新窗口打开
        </NButton>
      </header>
      <iframe
        :src="frameSrc"
        class="w-full flex-1 min-h-0 border-0 rounded shadow-sm"
        allowfullscreen
        :sandbox="sandboxRules"
        referrerpolicy="no-referrer"
        :title="routeTitle"
      />
    </section>

    <!-- 无内容 -->
    <div
      v-else
      class="flex items-center justify-center h-full text-gray-500"
    >
      <div class="text-center">
        <C_Icon
          name="mdi:file-question"
          :size="36"
        />
        <p>暂无内容</p>
      </div>
    </div>
  </div>
</template>

<script lang="ts" setup>
  import {
    resolveExternalLink,
    resolveIframeSandbox,
  } from '@/utils/d_externalLink'

  defineOptions({ name: 'BlankDocs' })

  const route = useRoute()
  const router = useRouter()

  const frameSrc = computed(() => {
    return resolveExternalLink(route.meta?.link, window.location.origin) ?? ''
  })

  // 路由标题的计算属性
  const routeTitle = computed(() => {
    const title = route.meta?.title
    return typeof title === 'string' ? title : '外部页面'
  })

  // 默认为外部页面，只有明确设置 external: false 才内嵌
  const isExternal = computed(() => {
    return route.meta?.external !== false
  })

  const target = computed(() =>
    route.meta.target === '_self' ? '_self' : '_blank'
  )
  const sandboxRules = computed(() =>
    resolveIframeSandbox(frameSrc.value, window.location.origin)
  )

  // noopener 下新窗口成功打开也可能返回 null，不用返回值判断拦截。
  watch(
    () =>
      isExternal.value && route.meta.autoOpen !== false ? frameSrc.value : '',
    url => {
      if (!url) return
      if (target.value === '_self') return window.location.replace(url)
      // 站内点击沿用原页面；直达和刷新保留中转页，允许手动打开。
      const fromMenu =
        navigator.userActivation?.isActive && router.options.history.state.back
      window.open(url, '_blank', 'noopener,noreferrer')
      if (fromMenu) router.back()
    },
    { immediate: true }
  )
</script>
