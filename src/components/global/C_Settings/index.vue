<!--
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-09-06
 * @FilePath: \Robot_Admin\src\components\global\C_Settings\index.vue
 * @Description: 布局设置抽屉与项目级设置扩展
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 -->
<template>
  <SettingsDrawer
    v-model:show="visible"
    :actions="settingsActions"
    :presets="presets"
    :style="{
      '--ra-settings-accent': 'var(--app-primary)',
      '--ra-settings-menu': 'var(--app-menu-bg)',
      '--ra-settings-menu-text': 'var(--app-menu-text)',
    }"
    @reset-appearance="themeStore.setMenuTheme('signature')"
  >
    <template #appearance-prepend="{ settings, ...options }">
      <div class="setting-item">
        <span>菜单风格</span>
        <NRadioGroup
          aria-label="菜单风格"
          name="ra-settings-menu"
          :value="themeStore.menuTheme"
          @update:value="themeStore.setMenuTheme"
        >
          <NRadioButton value="signature">个性</NRadioButton>
          <NRadioButton value="standard">标准</NRadioButton>
        </NRadioGroup>
      </div>
      <!-- 3.3.5 尚未提供自定义色板，正式升级后可移除。 -->
      <div
        v-if="!('presets' in options)"
        class="setting-item"
      >
        <span>工作台配色</span>
        <NButtonGroup size="small">
          <NButton
            v-for="item in brandColors"
            :key="item.primaryColor"
            :type="
              settings.primaryColor === item.primaryColor
                ? 'primary'
                : 'default'
            "
            @click="settings.primaryColor = item.primaryColor"
            >{{ item.name }}</NButton
          >
        </NButtonGroup>
      </div>
    </template>
  </SettingsDrawer>
</template>

<script setup lang="ts">
  import {
    SettingsDrawer,
    THEME_PRESETS,
    type SettingsDrawerActions,
  } from '@robot-admin/layout/naive'
  import { BRAND_BLUE, PINE_GREEN } from '@/config/theme/tokens'
  import { s_themeStore } from '@/stores/theme'

  defineOptions({ name: 'CSettings' })

  const visible = defineModel<boolean>('show', { default: false })
  const themeStore = s_themeStore()

  /** 只清理明确登记的可丢弃缓存，绝不触碰认证、主题与语言数据。 */
  const CLEARABLE_CACHE_KEYS = [
    'github_stats_cache',
    '__tags_view_list__',
  ] as const

  const settingsActions: SettingsDrawerActions = {
    clearCache: () => {
      for (const key of CLEARABLE_CACHE_KEYS) {
        localStorage.removeItem(key)
      }
    },
    reloadPage: () => window.location.reload(),
  }

  const brandColors = [
    { name: '深蓝', primaryColor: BRAND_BLUE, icon: 'mdi:water' },
    { name: '松青', primaryColor: PINE_GREEN, icon: 'mdi:leaf' },
  ]
  const presets = [...brandColors, ...THEME_PRESETS]
</script>
