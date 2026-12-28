/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-03-10
 * @Description: Naive UI Discrete API 共享实例 — 全局唯一，跟随主题
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */

import { createDiscreteApi, type ConfigProviderProps } from 'naive-ui/es'

// 独立挂载的消息和通知不继承 App.vue 的 NConfigProvider。
export const discreteTheme = shallowRef<ConfigProviderProps>({})

/**
 * * @description: 全局唯一 Discrete API 实例
 * ! 所有需要在组件外使用 message / notification 的场景统一从此处导入
 */
const { message, notification } = createDiscreteApi(
  ['message', 'notification'],
  {
    configProviderProps: discreteTheme,
    messageProviderProps: { max: 3 },
    notificationProviderProps: {
      max: 3,
      placement: 'top-right',
      keepAliveOnHover: true,
      // 默认导航高 56px，下留 16px，通知悬停时也不遮挡头像与退出入口。
      containerStyle: { top: 'var(--app-notification-top, 72px)' },
    },
  }
)

export { message, notification }
