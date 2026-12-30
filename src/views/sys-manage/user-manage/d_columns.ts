/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-10-08
 * @FilePath: \Robot_Admin\src\views\sys-manage\user-manage\d_columns.ts
 * @Description: 用户表格列与展示，独立于账号维护流程
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import { h } from 'vue'
import type { UserData } from '@/api/user-manage.contract'
import { NTag, NSpace, NTooltip } from 'naive-ui/es'
import { C_Icon } from '@robot-admin/naive-ui-components/C_Icon'
import '@robot-admin/naive-ui-components/C_Icon/style.css'
import type { TableColumn } from '@robot-admin/naive-ui-components/C_Table'
import {
  TABLE_COLUMN_CONFIG,
  getUserTypeConfig,
  getUserStatusConfig,
} from './data'

/** 创建用户列，保留状态及角色标签的展示。 */
export function createUserColumns() {
  const tag = (
    config: ReturnType<typeof getUserStatusConfig | typeof getUserTypeConfig>,
    disabled = false
  ) =>
    h(
      NTag,
      { type: config.type, size: 'small', class: { 'disabled-tag': disabled } },
      {
        icon: () => h(C_Icon, { name: config.icon, size: 10 }),
        default: () => config.text,
      }
    )

  const createTextRenderer =
    (key: keyof UserData, fallback = '-') =>
    (row: UserData) =>
      h(
        'div',
        { class: { 'disabled-text': row.status === 0 } },
        String(row[key] || fallback)
      )

  const tagGroup = {
    inline: true,
    align: 'center',
    wrap: false,
    wrapItem: false,
    size: 4,
  } as const

  const renderRoles = ({ roleNames, status }: UserData) => {
    if (!roleNames?.length) return '-'
    const extra = roleNames.length > 2 ? roleNames.length - 1 : 0
    const shown = extra ? roleNames.slice(0, 1) : roleNames
    return h(
      NTooltip,
      { style: { maxWidth: 'min(360px, 85vw)', overflowWrap: 'anywhere' } },
      {
        trigger: () =>
          h(NSpace, { ...tagGroup, class: 'table-tag-group' }, () => [
            ...shown.map(role =>
              h(
                NTag,
                {
                  size: 'small',
                  type: 'info',
                  class: { 'disabled-tag': status === 0 },
                },
                () => role
              )
            ),
            extra
              ? h(
                  NTag,
                  { size: 'small', class: 'tag-count' },
                  () => `+${extra}`
                )
              : null,
          ]),
        default: () => roleNames.join('、'),
      }
    )
  }

  const userColumns: TableColumn<UserData>[] = [
    { type: 'selection' },
    {
      title: TABLE_COLUMN_CONFIG.username.title,
      key: 'username',
      minWidth: TABLE_COLUMN_CONFIG.username.width,
      fixed: TABLE_COLUMN_CONFIG.username.fixed,
      render: createTextRenderer('username'),
    },
    {
      title: TABLE_COLUMN_CONFIG.userType.title,
      key: 'userType',
      minWidth: TABLE_COLUMN_CONFIG.userType.width,
      render: row => tag(getUserTypeConfig(row.userType), row.status === 0),
    },
    {
      title: TABLE_COLUMN_CONFIG.nickname.title,
      key: 'nickname',
      minWidth: TABLE_COLUMN_CONFIG.nickname.width,
      render: createTextRenderer('nickname'),
    },
    {
      title: TABLE_COLUMN_CONFIG.email.title,
      key: 'email',
      minWidth: TABLE_COLUMN_CONFIG.email.width,
      render: createTextRenderer('email'),
    },
    {
      title: TABLE_COLUMN_CONFIG.phone.title,
      key: 'phone',
      minWidth: TABLE_COLUMN_CONFIG.phone.width,
      render: createTextRenderer('phone'),
    },
    {
      title: TABLE_COLUMN_CONFIG.deptName.title,
      key: 'deptName',
      minWidth: TABLE_COLUMN_CONFIG.deptName.width,
      render: row =>
        h(
          'div',
          {
            class: { 'disabled-text': row.status === 0 },
          },
          row.userType === 'external'
            ? row.companyName || '-'
            : row.deptName || '-'
        ),
    },
    {
      title: TABLE_COLUMN_CONFIG.roleNames.title,
      key: 'roleNames',
      minWidth: TABLE_COLUMN_CONFIG.roleNames.width,
      autoWidth: false,
      ellipsis: false,
      render: renderRoles,
    },
    {
      title: TABLE_COLUMN_CONFIG.status.title,
      key: 'status',
      minWidth: TABLE_COLUMN_CONFIG.status.width,
      render: row =>
        h(NSpace, tagGroup, () => [
          tag(getUserStatusConfig(row.status)),
          row.accountStatus === 0
            ? h(NTag, { type: 'error', size: 'small' }, () => '账号停用')
            : null,
        ]),
    },
    {
      title: TABLE_COLUMN_CONFIG.createTime.title,
      key: 'createTime',
      minWidth: TABLE_COLUMN_CONFIG.createTime.width,
      render: createTextRenderer('createTime'),
    },
  ]

  return userColumns
}
