/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-11-02
 * @FilePath: \Robot_Admin\src\config\dictionary.ts
 * @Description: 应用统一字典配置，远程原码共用接口，稳定枚举按需覆盖
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import { getDictionaryOptionsApi } from '@/api/dictionary-options'
import { ORDER_STATUS_OPTIONS } from './enums'

export default {
  load: getDictionaryOptionsApi,
  dictionaries: {
    'order-status': ORDER_STATUS_OPTIONS,
    'demo-acid-pickling-header-help': [
      { value: 'tank', label: '按槽位归组，同一槽位包含多个检测项目。' },
      {
        value: 'standard',
        label:
          '按每个项目的内控上下限判定，低于下限或高于上限时标记为超出内控。',
      },
    ],
  },
}
