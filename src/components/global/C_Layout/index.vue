<!--
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2025-05-11 14:22:31
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2026-03-12
 * @FilePath: \Robot_Admin\src\components\global\C_Layout\index.vue
 * @Description: 布局组件 - 使用 @robot-admin/layout 包
 * Copyright (c) 2025 by CHENY, All Rights Reserved 😎.
-->
<template>
  <div>
    <C_LayoutContainer :key="layoutInstanceKey">
      <!-- Side 布局的垂直菜单 -->
      <template #menu="{ collapsed, collapsedWidth }">
        <div
          class="sidebar-menu-surface"
          :class="{ 'menu-signature': themeStore.menuTheme === 'signature' }"
        >
          <C_MenuTop
            id="guide-menu-top"
            :collapsed="collapsed"
          />
          <div
            id="guide-menu"
            data-guide="navigation"
            role="navigation"
            aria-label="主导航"
            class="menu-scroll-container"
            :class="{
              'menu-light': isMenuLight,
            }"
          >
            <template v-if="menuExpandMode === 'inline'">
              <div
                v-for="(group, gIdx) in groupedMenuData"
                :key="group.label"
                class="menu-group"
              >
                <div
                  v-if="!collapsed"
                  class="menu-group-title"
                >
                  {{ group.label }}
                </div>
                <div
                  v-else
                  class="menu-group-dot"
                  :style="{ background: getMenuGroupColor(gIdx) }"
                ></div>
                <C_Menu
                  data-ra-sidebar-menu
                  :routes="group.items"
                  :model-value="route.path"
                  mode="vertical"
                  :collapsed="collapsed"
                  :collapsed-width="collapsedWidth"
                  :icon-size="18"
                  :collapsed-icon-size="18"
                  :root-indent="20"
                  :indent="16"
                  :theme-overrides="sidebarMenuTheme"
                  :label-formatter="translateRouteTitle"
                  @intent="prefetchRoute"
                  @update:expanded-keys="keys => prioritizeMenu(keys.at(-1))"
                  @select="navigateTo"
                />
              </div>
            </template>
            <C_MenuGrouped
              v-else
              :routes="menuData"
              :collapsed="collapsed"
              :inverted="!isMenuLight"
              :menu-theme="themeStore.menuTheme"
              :label-formatter="translateRouteTitle"
              @select="navigateTo"
            />
          </div>
        </div>
      </template>

      <!-- Side / Mix 布局的完整头部 -->
      <template #header>
        <C_Header />
      </template>

      <!-- Top / MixTop / Reverse / Card 布局头部右侧操作区 -->
      <template #header-extra>
        <C_NavbarRight v-model:show-settings="showSettings" />
      </template>

      <!-- 标签页 -->
      <template #tags-view>
        <div
          data-guide="tags"
          class="workspace-tags-target"
        >
          <C_TagsView :label-formatter="translateRouteTitle" />
        </div>
      </template>

      <!-- 页脚 -->
      <template #footer>
        <C_Footer />
      </template>
    </C_LayoutContainer>

    <!-- 快切只在正文中央跳动一次，慢导航交给 C_PageLoading。 -->
    <svg
      v-if="showRouteWave"
      :key="route.path"
      class="route-wave"
      viewBox="0 0 56 56"
      fill="none"
      stroke="currentColor"
      stroke-linecap="round"
      aria-hidden="true"
      focusable="false"
      @animationend.self="showRouteWave = false"
    >
      <circle
        cx="28"
        cy="28"
        r="24"
        stroke-opacity=".15"
      />
      <circle
        cx="28"
        cy="28"
        r="24"
        stroke-dasharray="48 103"
        stroke-width="2"
      />
      <path
        d="M12 28h6l4-6 5 14 5-18 4 10h8"
        stroke-width="2.5"
        stroke-linejoin="round"
      />
    </svg>

    <!-- 全局设置抽屉 - 提升到布局切换之外，避免切换时被销毁 -->
    <C_Settings v-model:show="showSettings" />
  </div>
</template>

<script setup lang="ts">
  import '@robot-admin/layout/naive/style'
  import { addCollection } from '@iconify/vue'
  import {
    C_LayoutContainer,
    normalizeLayoutMenus,
    type LayoutMenuItem,
  } from '@robot-admin/layout/naive'
  import { useLayoutBridge } from '@/composables/useLayoutBridge'
  import { s_themeStore } from '@/stores/theme'
  import { s_permissionStore } from '@/stores/permission'
  import { getCurrentTablePreferenceScope } from '@/composables/useScopedMachTableConfig'
  import { s_settingsStore } from '@/stores/settings'
  import { translateRouteTitle } from '@/utils/plugins/i18n-route'
  import { prefetchRoute, prioritizeMenu } from '@/router/routePrefetch'
  import { pageLoading } from '@/router/pageLoading'
  import { createSidebarMenuTheme } from '@/config/theme/sidebar-menu'
  import { buildGroupedMenuData, getMenuGroupColor } from './data'
  import { SETTINGS_DRAWER_KEY } from './d_context'

  defineOptions({ name: 'C_Layout' })
  addCollection(__WORKSPACE_ICONS__)

  // 创建并提供布局上下文（业务 Store → 包标准接口）
  useLayoutBridge()

  const permissionStore = s_permissionStore()
  /** 连同 KeepAlive 所有者重建，避免新账号复用旧实例内存中的表格偏好。 */
  const layoutInstanceKey = computed(() =>
    JSON.stringify([
      permissionStore.requestGeneration,
      getCurrentTablePreferenceScope(),
    ])
  )
  const themeStore = s_themeStore()
  const settingsStore = s_settingsStore()
  const route = useRoute()
  const router = useRouter()
  const showRouteWave = ref(false)
  watch(
    [() => route.path, pageLoading.visible],
    ([path, loading], [previousPath]) => {
      showRouteWave.value =
        path !== previousPath &&
        !loading &&
        settingsStore.shouldEnableTransition &&
        !matchMedia('(prefers-reduced-motion: reduce)').matches &&
        // 加载结束后遮罩仍有离场过渡，连点时跳过这次心跳。
        !document.querySelector('.c-page-loading')
    }
  )

  /** 菜单事件不向 Vue 返回导航 Promise；导航异常统一交给 router.onError。 */
  const navigateTo = (path: string): void => {
    void router.push(path).catch(() => undefined)
  }

  const menuExpandMode = computed<'inline' | 'panel'>(
    () => settingsStore.menuExpandMode
  )

  /**
   * 菜单是否为亮色背景（决定 inverted 和文本配色方案）
   */
  const isMenuLight = computed(() => themeStore.isMenuLight)
  // 侧栏独立消费同一主色；显式实例配色避免深色品牌背景依赖页面明暗模式。
  const sidebarMenuTheme = computed(() =>
    createSidebarMenuTheme(
      isMenuLight.value,
      themeStore.themeOverrides.common?.primaryColor ??
        settingsStore.primaryColor,
      themeStore.isDark
    )
  )

  /**
   * 最终菜单数据：响应式 + 分组模式下自动包装 type:'group'
   */
  const menuData = computed<LayoutMenuItem[]>(() =>
    normalizeLayoutMenus(permissionStore.showMenuListGet)
  )

  const groupedMenuData = computed(() => buildGroupedMenuData(menuData.value))

  // 设置抽屉状态 - 提升到全局
  const showSettings = ref(false)

  // 提供设置抽屉状态给子组件
  provide(SETTINGS_DRAWER_KEY, {
    showSettings,
  })
</script>

<style scoped lang="scss">
  @use './index.scss';
</style>
