import type { GridApi } from '@agile-team/mach-table-vue'

/** 业务操作提交当前编辑。公开的 stop() 在无活动编辑器时也返回 false。 */
export function useMachTableEditCommit<T>(
  getApi: () => GridApi<T> | null | undefined
) {
  let cellEditing = false

  watch(
    getApi,
    (api, _, onCleanup) => {
      cellEditing = false
      if (!api) return
      const removeStarted = api.on('cellEditingStarted', () => {
        cellEditing = true
      })
      const removeStopped = api.on('cellEditingStopped', () => {
        cellEditing = false
      })
      onCleanup(() => {
        removeStarted()
        removeStopped()
      })
    },
    { immediate: true, flush: 'sync' }
  )

  return async (): Promise<boolean> => {
    const current = getApi()
    if (!current) return true
    if (current.isDestroyed()) return false
    const committed =
      (!cellEditing && !current.editing.isRowActive()) ||
      (await current.editing.stop())
    return committed && current === getApi() && !current.isDestroyed()
  }
}
