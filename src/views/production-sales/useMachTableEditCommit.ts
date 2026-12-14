import type { GridApi } from '@agile-team/mach-table-vue'

/** 编辑校验交给 MachTable，异步完成时仅允许原表格继续执行后续业务。 */
export function useMachTableEditCommit<T>(
  getApi: () => GridApi<T> | null | undefined
) {
  return async (): Promise<boolean> => {
    const current = getApi()
    if (!current) return true
    if (current.isDestroyed()) return false
    const committed = await current.editing.commit()
    return committed && current === getApi() && !current.isDestroyed()
  }
}
