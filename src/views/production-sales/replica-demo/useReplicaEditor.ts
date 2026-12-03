/**
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-03 08:50:00
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2026-12-03 08:50:00
 * @FilePath: \Robot_Admin\src\views\production-sales\replica-demo\useReplicaEditor.ts
 * @Description: 本地演示列表复用 CRUD 编辑器的接入
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import {
  useTableCrud,
  type DataRecord,
  type UseTableCrudConfig,
} from '@robot-admin/request-core/vue'

type EditorOptions<Row extends DataRecord> = Pick<
  UseTableCrudConfig<Row>,
  'createNewRow' | 'editor' | 'mutations' | 'onError'
>

/** 列表由页面持有，只复用编辑器的草稿、提交及错误处理。 */
export function useReplicaEditor<Row extends DataRecord>(
  options: EditorOptions<Row>
) {
  return useTableCrud<Row>({
    ...options,
    query: async () => ({ items: [], total: 0 }),
    autoLoad: false,
    refreshAfterMutation: false,
  }).editor
}
