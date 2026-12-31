/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-09-08
 * @FilePath: \Robot_Admin\src\stores\theme\index.ts
 * @Description: 主题管理与 Naive UI、菜单风格的应用级适配
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */

import { computed, ref, watch, type WatchStopHandle } from 'vue'
import { defineStore, storeToRefs } from 'pinia'
import {
  mergeNaiveThemeOverrides,
  useNaiveTheme,
  useThemeStore as useBaseThemeStore,
  type DesignStyle,
  type ThemeMode,
} from '@robot-admin/theme/naive'
import { createComponentTheme } from '@robot-admin/naive-ui-components/config'
import {
  SIDEBAR_BACKGROUND,
  resolveBrandColors,
  darkThemeOverrides,
  lightThemeOverrides,
  PROJECT_COMPONENT_COLORS,
  type GlobalThemeOverrides,
} from '../../config/theme'
import { s_settingsStore } from '../settings'

/** 菜单风格标识。 */
export type MenuThemeType = 'signature' | 'standard'

const MENU_THEME_KEY = 'robot-admin-menu-theme'
const MENU_THEME_TYPES: ReadonlySet<string> = new Set(['signature', 'standard'])
const STANDARD_MENU_OVERRIDES: NonNullable<GlobalThemeOverrides['Menu']> = {
  itemHeight: '44px',
}

/** 判断未知值是否为支持的菜单风格。 */
function isMenuTheme(value: unknown): value is MenuThemeType {
  return typeof value === 'string' && MENU_THEME_TYPES.has(value)
}

/** 安全读取菜单风格，并清理历史脏值。 */
function readMenuTheme(): MenuThemeType {
  if (typeof window === 'undefined') return 'signature'
  try {
    const saved = window.localStorage.getItem(MENU_THEME_KEY)
    if (saved === null) return 'signature'
    if (isMenuTheme(saved)) return saved
    window.localStorage.removeItem(MENU_THEME_KEY)
  } catch {
    // 浏览器存储不可用时回退到内存默认值。
  }
  return 'signature'
}

/** 安全保存菜单风格。 */
function saveMenuTheme(theme: MenuThemeType): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(MENU_THEME_KEY, theme)
  } catch {
    // 配额或隐私限制不得阻断菜单风格切换。
  }
}

/** 为标准菜单移除签名模式的颜色配置，仅保留结构属性。 */
function resolveMenuOverrides(
  overrides: GlobalThemeOverrides,
  menuTheme: MenuThemeType
): GlobalThemeOverrides {
  if (menuTheme === 'signature') return overrides
  return { ...overrides, Menu: STANDARD_MENU_OVERRIDES }
}

/**
 * 主题 Store：包内 Store 是明暗/设计风格唯一来源，本层只组合应用 Token 和菜单呈现。
 */
export const s_themeStore = defineStore('theme-extended', () => {
  const baseThemeStore = useBaseThemeStore()
  const settingsStore = s_settingsStore()
  const { mode, systemIsDark, isDark, designStyle, currentDesignStyleConfig } =
    storeToRefs(baseThemeStore)

  const menuTheme = ref<MenuThemeType>(readMenuTheme())

  /** 标准模式随明暗主题变化；签名模式始终使用深色菜单。 */
  const isMenuLight = computed(
    () => menuTheme.value === 'standard' && !isDark.value
  )

  /** 由同一模式和设置派生组件主题，不维护另一份状态或持久化覆盖。 */
  const settingsOverrides = computed<GlobalThemeOverrides>(() => {
    const { primaryColor, borderRadiusValue: borderRadius } = settingsStore
    const colorMode = isDark.value ? 'dark' : 'light'
    const componentTheme = createComponentTheme({
      ...PROJECT_COMPONENT_COLORS[colorMode],
      // 设置抽屉是主色和圆角的唯一来源，优先于静态项目色板。
      mode: colorMode,
      ...resolveBrandColors(primaryColor, isDark.value),
      radius: Number.parseFloat(borderRadius),
    })
    return mergeNaiveThemeOverrides(componentTheme.themeOverrides, {
      common: { dividerColor: isDark.value ? '#253147' : '#e4e9f2' },
      Button: {
        borderRadiusSmall:
          componentTheme.themeOverrides.common?.borderRadiusSmall,
      },
      // Radio 的按钮圆角不是 common 字段，保留设置抽屉的原有控制能力。
      Radio: {
        buttonBorderRadius: borderRadius,
      },
    })
  })

  const lightOverrides = computed(() =>
    resolveMenuOverrides(lightThemeOverrides, menuTheme.value)
  )
  const darkOverrides = computed(() =>
    resolveMenuOverrides(darkThemeOverrides, menuTheme.value)
  )
  const { currentTheme, themeOverrides } = useNaiveTheme({
    isDark,
    lightOverrides,
    darkOverrides,
    overrides: settingsOverrides,
  })

  let stopThemeSync: WatchStopHandle | null = null
  let removeMenuStorageListener: (() => void) | null = null

  /** 同步菜单属性和布局包消费的 CSS 变量。 */
  const syncMenuPresentation = (): void => {
    if (typeof document === 'undefined') return
    const root = document.documentElement
    root.setAttribute('data-menu-theme', menuTheme.value)

    const appearance = isDark.value ? 'dark' : 'light'
    const bg =
      menuTheme.value === 'signature'
        ? SIDEBAR_BACKGROUND[appearance]
        : themeOverrides.value.common?.cardColor
    for (const name of ['--app-bg-menu', '--app-menu-bg']) {
      if (bg) root.style.setProperty(name, bg)
      else root.style.removeProperty(name)
    }
  }

  /** 清理本层写入的菜单 DOM 状态。 */
  const clearMenuPresentation = (): void => {
    if (typeof document === 'undefined') return
    const root = document.documentElement
    root.removeAttribute('data-menu-theme')
    for (const variable of ['--app-bg-menu', '--app-menu-bg']) {
      root.style.removeProperty(variable)
    }
  }

  /** 将包内主题模式投影到布局设置，保持设置抽屉与快捷入口一致。 */
  const syncSettingsMode = (): void => {
    if (settingsStore.themeMode !== mode.value) {
      settingsStore.themeMode = mode.value
    }
  }

  /** 响应其他同源标签页的菜单风格变化。 */
  const handleMenuStorage = (event: StorageEvent): void => {
    if (event.key !== MENU_THEME_KEY) return
    const nextTheme = event.newValue === null ? 'signature' : event.newValue
    if (!isMenuTheme(nextTheme)) return
    menuTheme.value = nextTheme
    syncMenuPresentation()
  }

  /** 初始化主题系统和应用级同步，重复调用安全。 */
  const init = (): void => {
    baseThemeStore.init()
    syncSettingsMode()
    syncMenuPresentation()

    if (!stopThemeSync) {
      stopThemeSync = watch([mode, isDark], () => {
        syncSettingsMode()
        syncMenuPresentation()
      })
    }

    if (
      !removeMenuStorageListener &&
      typeof window !== 'undefined' &&
      typeof window.addEventListener === 'function'
    ) {
      window.addEventListener('storage', handleMenuStorage)
      removeMenuStorageListener = () =>
        window.removeEventListener('storage', handleMenuStorage)
    }
  }

  /** 释放主题监听并清理本层写入的菜单 DOM 状态。 */
  const destroy = (): void => {
    stopThemeSync?.()
    stopThemeSync = null
    removeMenuStorageListener?.()
    removeMenuStorageListener = null
    clearMenuPresentation()
    baseThemeStore.destroy()
  }

  /** 设置主题模式，并立即同步布局设置投影。 */
  const setMode = async (newMode: ThemeMode): Promise<void> => {
    await baseThemeStore.setMode(newMode)
    syncSettingsMode()
  }

  /** 循环切换主题模式。 */
  const toggleMode = async (): Promise<void> => {
    await baseThemeStore.toggleMode()
    syncSettingsMode()
  }

  /** 在亮色和暗色之间切换。 */
  const toggleDark = async (): Promise<void> => {
    await baseThemeStore.toggleDark()
    syncSettingsMode()
  }

  /** 设置设计风格，并同步可能被兼容性规则归一化的主题模式。 */
  const setDesignStyle = async (style: DesignStyle): Promise<void> => {
    await baseThemeStore.setDesignStyle(style)
    syncSettingsMode()
  }

  /** 循环切换设计风格。 */
  const toggleDesignStyle = async (): Promise<void> => {
    await baseThemeStore.toggleDesignStyle()
    syncSettingsMode()
  }

  /** 设置菜单风格并同步 DOM。 */
  const setMenuTheme = (theme: MenuThemeType): void => {
    if (!isMenuTheme(theme)) {
      throw new RangeError(`未知的菜单风格: ${String(theme)}`)
    }
    menuTheme.value = theme
    saveMenuTheme(theme)
    syncMenuPresentation()
  }

  return {
    mode,
    systemIsDark,
    isDark,
    designStyle,
    currentDesignStyleConfig,
    currentTheme,
    themeOverrides,
    menuTheme,
    isMenuLight,
    init,
    destroy,
    setMode,
    toggleMode,
    toggleDark,
    setDesignStyle,
    toggleDesignStyle,
    setMenuTheme,
  }
})

export type { DesignStyle, ThemeMode } from '@robot-admin/theme/core'
