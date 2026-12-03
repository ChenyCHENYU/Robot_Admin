/**
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-03 16:30:00
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2026-12-03 16:30:00
 * @FilePath: \Robot_Admin\src\config\table-pagination.ts
 * @Description: 两类表格共用的分页外观，页码、条数和请求仍由各业务持有
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */

/** 普通台账默认显示数字页码；修改此处即可同时调整两类表格的全局外观。 */
export const TABLE_PAGINATION = { variant: 'numbered' } as const

/** 小型明细和窄分栏可局部采用经典分页，不覆盖业务的分页状态。 */
export const COMPACT_TABLE_PAGINATION = { variant: 'classic' } as const
