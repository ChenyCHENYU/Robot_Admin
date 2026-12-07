/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-07 14:04:18
 * @FilePath: \Robot_Admin\src\views\production-sales\useAbortableConfirmation.ts
 * @Description: 产销页面可取消的异步确认
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import type { DialogOptions } from 'naive-ui'
import { C_Icon } from '@robot-admin/naive-ui-components/C_Icon'
import { useComponentFeedback } from '@robot-admin/naive-ui-components/config'
import '@/assets/data/production-sales-icons'

export type ConfirmationPrompt = Pick<
  DialogOptions,
  'title' | 'content' | 'type' | 'positiveText' | 'negativeText'
>

/** 只关闭本次确认。业务返回 false 时保留弹窗，允许重试。 */
export function useAbortableConfirmation() {
  const dialog = useDialog()
  const { error } = useComponentFeedback()

  return async function confirm(
    prompt: ConfirmationPrompt,
    signal: AbortSignal,
    apply: (signal: AbortSignal) => void | boolean | Promise<void | boolean>
  ): Promise<void> {
    if (signal.aborted) return

    await new Promise<void>(resolve => {
      const task = new AbortController()
      let settled = false
      const finish = () => {
        if (settled) return
        settled = true
        signal.removeEventListener('abort', abort)
        resolve()
      }
      const abort = () => {
        task.abort()
        finish()
        // 同一事件轮次打开并取消时，等 DialogProvider 注册实例再关闭。
        void nextTick(() => instance.destroy())
      }
      const cancel = () => (instance.loading ? false : finish())
      const type = prompt.type ?? 'warning'
      const instance = dialog.create({
        ...prompt,
        type,
        positiveText: prompt.positiveText ?? '确定',
        negativeText: prompt.negativeText ?? '取消',
        positiveButtonProps: {
          type: type === 'error' ? 'error' : 'primary',
          renderIcon: () =>
            h(C_Icon, { name: 'mdi:check', size: 14, 'aria-hidden': 'true' }),
        },
        negativeButtonProps: {
          ghost: false,
          renderIcon: () =>
            h(C_Icon, { name: 'mdi:close', size: 14, 'aria-hidden': 'true' }),
        },
        onPositiveClick: async () => {
          if (settled || signal.aborted || instance.loading) return false
          instance.loading = true
          instance.closeOnEsc = false
          instance.maskClosable = false
          try {
            if ((await apply(task.signal)) === false || task.signal.aborted)
              return false
            finish()
            return true
          } catch (cause) {
            if (!task.signal.aborted) error('操作失败，请重试', cause)
            return false
          } finally {
            instance.loading = false
            instance.closeOnEsc = true
            instance.maskClosable = true
          }
        },
        onNegativeClick: cancel,
        onClose: cancel,
        onEsc: cancel,
        onMaskClick: cancel,
        onAfterLeave: () => {
          if (!settled) task.abort()
          finish()
        },
      })
      signal.addEventListener('abort', abort, { once: true })
    })
  }
}
