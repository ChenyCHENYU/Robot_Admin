/**
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-03 18:27:47
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2026-12-03 18:27:47
 * @FilePath: \Robot_Admin\src\views\production-sales\manufacturing\useDetailRecord.ts
 * @Description: 按记录 ID 定位联动明细，默认读取当前结果的首条
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import type { Ref } from 'vue'

/** 始终从当前结果取记录，同 ID 更新后可直接读取最新值。 */
export function useDetailRecord<Row extends { id: string }>(
  rows: Readonly<Ref<readonly Row[]>>
) {
  const activeId = ref<string>()
  const active = computed<Row | undefined>(() => {
    const list = rows.value
    const id = activeId.value
    if (id === undefined) return list[0]
    return list.find(row => row.id === id) ?? list[0]
  })

  /** 指定明细 ID，省略时回到当前结果的首条。 */
  function showDetail(id?: string) {
    activeId.value = id
  }

  return { active, showDetail }
}
