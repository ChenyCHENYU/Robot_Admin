/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2025-05-31 11:00:46
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2025-06-01 14:09:17
 * @FilePath: \Robot_Admin\src\types\env.d.ts
 * @Description: 环境变量和模块声明
 * Copyright (c) 2025 by CHENY, All Rights Reserved 😎.
 */

/// <reference types="vite/client" />

import type { DefineComponent, App } from 'vue'

declare global {
  const __LOGIN_ICONS__: import('@iconify-json/mdi').IconifyJSON
  const __TREE_ICONS__: import('@iconify-json/mdi').IconifyJSON
  const __SPLIT_PANE_ICONS__: import('@iconify-json/mdi').IconifyJSON
  const __CHAT_ICONS__: import('@iconify-json/mdi').IconifyJSON
  const __COLLAPSE_ICONS__: import('@iconify-json/mdi').IconifyJSON
  const __TRANSFER_ICONS__: import('@iconify-json/mdi').IconifyJSON
  const __FLOW_ICONS__: import('@iconify-json/mdi').IconifyJSON
  const __DIAGRAM_ICONS__: import('@iconify-json/mdi').IconifyJSON
  const __FILE_PREVIEW_ICONS__: import('@iconify-json/mdi').IconifyJSON
  const __GANTT_ICONS__: import('@iconify-json/mdi').IconifyJSON
  const __AVATAR_ICONS__: import('@iconify-json/mdi').IconifyJSON
  const __SKELETON_ICONS__: import('@iconify-json/mdi').IconifyJSON
  const __PREVIEW_ICONS__: import('@iconify-json/mdi').IconifyJSON
  const __WORKSPACE_ICONS__: import('@iconify-json/mdi').IconifyJSON
}

// =================== Vite 环境变量扩展 ===================
interface ImportMetaEnv {
  readonly BASE_URL: string
  readonly VITE_ROUTER_MODE: 'hash' | 'history'
  readonly VITE_API_BASE?: string
  readonly VITE_AUTH_MODE?: 'mock' | 'remote'
  readonly VITE_DATA_MODE?: 'mock' | 'remote'
  readonly VITE_DEPLOYMENT_PROFILE?: 'application' | 'demo'
  readonly VITE_APP_TITLE?: string
  readonly VITE_APP_VERSION?: string
  readonly VITE_APP_ENV?: 'development' | 'test' | 'staging' | 'production'
  readonly VITE_PORT?: string
  readonly VITE_I18N_ENABLED?: string
  readonly VITE_ANALYTICS_ENABLED?: 'true' | 'false'
  readonly VITE_OBSERVABILITY_ENABLED?: 'true' | 'false'
  readonly VITE_TELEMETRY_COLLECT_ENDPOINT?: string
  readonly VITE_TELEMETRY_SUMMARY_ENDPOINT?: string
  readonly VITE_ROUTE_IDLE_PREFETCH?: 'true' | 'false'
  readonly VITE_ERROR_REPORT_ENDPOINT?: string
  readonly VITE_CAPTCHA_PROVIDER?: 'puzzle-captcha' | 'altcha'
  readonly VITE_CAPTCHA_CHALLENGE_URL?: string
  readonly VITE_CAPTCHA_VERIFY_ENDPOINT?: string
  readonly VITE_MAP_KEY?: string
  readonly VITE_AMAP_SERVICE_HOST?: string
  // 可以根据需要添加更多环境变量
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
