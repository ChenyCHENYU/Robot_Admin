/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-11-24
 * @FilePath: \Robot_Admin\src\views\sys-manage\menu-manage\useMenuNavigationSync.ts
 * @Description: 菜单提交后，同一会话的导航及页面缓存更新
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import { applyDynamicRoutes } from '@/router/dynamicRouter'
import { getAuthorizedLandingPath } from '@/router/d_routeRecords'
import { getAuthMenuListApi } from '@/api/auth'
import { isMockDataMode } from '@/config/dataMode'
import { s_userStore } from '@/stores/user'
import { s_permissionStore } from '@/stores/permission'
import { getRequestErrorMessage } from '@/utils/d_request'

/** 独立持有导航待同步状态；确认接口可用后才清理旧路由。 */
export function useMenuNavigationSync(blocked: () => boolean) {
  const router = useRouter()
  const route = useRoute()
  const message = useMessage()
  const users = s_userStore()
  const permissions = s_permissionStore()
  const pending = ref(false)
  const syncing = ref(false)

  const markChanged = (changedCache = false) => {
    pending.value ||= !isMockDataMode() || changedCache
  }
  const sync = async () => {
    if (syncing.value || blocked()) return
    syncing.value = true
    const sameSession = users.captureSession()
    let generation = permissions.requestGeneration
    const isCurrent = () =>
      sameSession() && permissions.requestGeneration === generation

    try {
      const response = await getAuthMenuListApi(users.activeContext)
      if (!isCurrent()) return
      applyDynamicRoutes(response, 'sync')
      generation = permissions.requestGeneration
      await router.replace(
        permissions.hasRoutePermission(route.path)
          ? route.fullPath
          : getAuthorizedLandingPath(permissions.authMenuList)
      )
      if (!isCurrent()) return
      pending.value = false
      message.success(
        isMockDataMode() ? '页面缓存配置已应用' : '导航与页面缓存配置已应用'
      )
    } catch (error) {
      if (isCurrent()) message.error(getRequestErrorMessage(error))
    } finally {
      syncing.value = false
    }
  }
  return proxyRefs({ pending, syncing, markChanged, sync })
}
