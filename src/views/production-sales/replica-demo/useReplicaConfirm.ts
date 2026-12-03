/**
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-03 08:50:00
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2026-12-03 08:50:00
 * @FilePath: \Robot_Admin\src\views\production-sales\replica-demo\useReplicaConfirm.ts
 * @Description: 将确认弹窗的生命周期交给调用动作等待
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import { onDeactivated, onScopeDispose } from 'vue'
import type { DialogOptions } from 'naive-ui'
import { BUSINESS_CONFIRM_DIALOG } from '../shared/actionIcons'

type ConfirmOptions = Pick<
  DialogOptions,
  'title' | 'content' | 'positiveText' | 'positiveButtonProps'
>

/** 确认结果在弹窗离场后交给调用方，同一页面一次仅处理一个确认。 */
export function useReplicaConfirm() {
  const dialog = useDialog()
  let cancel: (() => void) | undefined
  const close = () => cancel?.()
  onDeactivated(close)
  onScopeDispose(close)

  return (options: ConfirmOptions) =>
    new Promise<boolean>(resolve => {
      if (cancel) {
        resolve(false)
        return
      }

      let accepted = false
      const finish = () => {
        if (cancel !== abandon) return
        cancel = undefined
        resolve(accepted)
      }
      const popup = dialog.warning({
        ...BUSINESS_CONFIRM_DIALOG,
        positiveText: '确定',
        negativeText: '取消',
        ...options,
        onPositiveClick: () => {
          accepted = true
        },
        onAfterLeave: finish,
      })
      // 离开 KeepAlive 页面也要释放动作锁，且不提交已过期的确认。
      const abandon = () => {
        accepted = false
        void nextTick(popup.destroy)
        finish()
      }
      cancel = abandon
    })
}
