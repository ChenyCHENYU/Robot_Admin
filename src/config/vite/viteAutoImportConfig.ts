/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2025-06-17 15:11:10
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2025-07-01 16:02:03
 * @FilePath: \Robot_Admin\src\config\vite\viteAutoImportConfig.ts
 * @Description: Vite 自动导入配置
 * Copyright (c) 2025 by CHENY, All Rights Reserved 😎.
 */

import AutoImport from 'unplugin-auto-import/vite'

/** 测试复用同一导入清单，但不写入应用的声明文件。 */
export const createAutoImportConfig = (
  dts: string | false = 'src/types/auto-imports.d.ts'
) =>
  AutoImport({
    // 本地链接的包会解析到仓库 dist，已编译产物不能再次注入自动导入。
    exclude: [/[\\/]node_modules[\\/]/, /[\\/]dist[\\/]/, /[\\/]\.git[\\/]/],
    imports: [
      'vue',
      'vue-router',
      'pinia',
      { vue: ['proxyRefs'] },
      {
        '@vueuse/core': ['useLocalStorage', 'useClipboard', 'useDebounceFn'],
      },
      {
        'naive-ui': [
          'useDialog',
          'useMessage',
          'useNotification',
          'useLoadingBar',
          'NCard',
          'NSpace',
          'NTag',
          'NBadge',
          'NCollapse',
          'NCollapseItem',
          'NCode',
          'NAlert',
          'NSpin',
          'NInputNumber',
          'NDatePicker',
          'NSelect',
          'NInput',
          'NSwitch',
          'NIcon',
          'NTooltip',
          'NButton',
          'NButtonGroup',
          'NModal',
          'NPopconfirm',
          'NDropdown',
          'NDataTable',
        ],
      },
    ],
    dts,
    dtsMode: 'overwrite', // 以当前目录为准，删除组合函数后不保留旧声明
    dirs: ['src/composables'], // 自动导入自定义组合式函数
    vueTemplate: true, // 支持模板自动导入
  })

export default createAutoImportConfig()
