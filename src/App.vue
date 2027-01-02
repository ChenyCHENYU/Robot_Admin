<!--
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2025-03-30 17:45:29
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2025-08-06 14:07:01
 * @FilePath: \Robot_Admin\src\App.vue
 * @Description: 根入口文件
 * Copyright (c) 2025 by CHENY, All Rights Reserved 😎.
-->

<template>
  <NConfigProvider
    :theme="themeStore.currentTheme"
    :theme-overrides="themeStore.themeOverrides"
    :locale="languageStore.naiveLocale"
    :date-locale="languageStore.naiveDateLocale"
    :hljs="hljs"
    class="global-config-provider"
  >
    <!-- 添加 NGlobalStyle 同步 body 样式 -->
    <NGlobalStyle />

    <NLoadingBarProvider>
      <NDialogProvider>
        <NNotificationProvider>
          <NMessageProvider>
            <RouterView />
            <C_PageLoading
              :show="pageLoadingVisible"
              :description="loadingTitle"
            />
            <!-- 全局重新登录弹框 -->
            <C_ReLoginDialog
              v-model="reLoginStore.visible"
              :username="reLoginStore.username"
              @success="handleReLoginSuccess"
            />
          </NMessageProvider>
        </NNotificationProvider>
      </NDialogProvider>
    </NLoadingBarProvider>
  </NConfigProvider>
</template>

<script setup lang="ts">
  defineOptions({ name: 'RobotAdminApp' })
  import { provideMachTableConfig } from '@agile-team/mach-table-vue'
  import { useHighlight } from '@/plugins/highlight'
  import { s_themeStore } from '@/stores/theme'
  import { s_languageStore } from '@/stores/language'
  import { s_reLoginStore } from '@/stores/reLogin'
  import { loadingTitle, pageLoading } from '@/router/pageLoading'
  import '@/utils/d_version'

  // 与 C_Code 共享应用实例，无需向 window 暴露语言注册表。
  const hljs = useHighlight().getHljs()

  const themeStore = s_themeStore()
  provideMachTableConfig(() => ({
    defaults: { theme: themeStore.isDark ? 'dark' : 'light' },
  }))
  const languageStore = s_languageStore()
  const reLoginStore = s_reLoginStore()
  const { visible: pageLoadingVisible } = pageLoading

  // 重新登录成功处理
  const handleReLoginSuccess = () => {
    reLoginStore.hide()
  }
</script>
