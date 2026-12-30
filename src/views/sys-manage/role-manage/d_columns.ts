/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-10-08
 * @FilePath: \Robot_Admin\src\views\sys-manage\role-manage\d_columns.ts
 * @Description: 表格展示配置；业务变更通过明确的回调注入
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import { computed, h } from 'vue'
import { NTag, NTooltip, NSpace, NButton } from 'naive-ui/es'
import { C_Icon } from '@robot-admin/naive-ui-components/C_Icon'
import '@robot-admin/naive-ui-components/C_Icon/style.css'
import type { TableColumn } from '@robot-admin/naive-ui-components/C_Table'
import { type RoleData, ROLE_TYPE_CONFIG, STATUS_CONFIG } from './data'

/** 创建列配置，保留页面统一表格行为。 */
export function createRoleColumns(
  handleViewRoleUsers: (row: RoleData) => void
) {
  const tableColumns = computed<TableColumn<RoleData>[]>(() => [
    {
      key: 'name',
      title: '角色名称',
      minWidth: 120,
      editable: true,
      required: true,
    },
    {
      key: 'type',
      title: '角色类型',
      minWidth: 100,
      editable: false,
      render: row => {
        const { type, icon, text } = ROLE_TYPE_CONFIG[row.type]
        return h(
          NTag,
          { type, size: 'small' },
          {
            icon: () => h(C_Icon, { name: icon, size: 10 }),
            default: () => text,
          }
        )
      },
    },
    { key: 'code', title: '角色编码', minWidth: 120, editable: false },
    {
      key: 'description',
      title: '描述',
      minWidth: 180,
      editable: true,
      editType: 'textarea',
    },
    {
      key: 'permissionNames',
      autoWidth: false,
      ellipsis: false,
      title: '权限',
      minWidth: 200,
      align: 'center',
      editable: false,
      render: row => {
        const { permissionNames } = row
        if (!permissionNames?.length) {
          return h('div', { style: { textAlign: 'center' } }, '-')
        }

        return h(
          NTooltip,
          { style: { maxWidth: 'min(360px, 85vw)', overflowWrap: 'anywhere' } },
          {
            trigger: () =>
              h(
                NSpace,
                {
                  inline: true,
                  size: 4,
                  align: 'center',
                  wrapItem: false,
                  wrap: false,
                  class: 'table-tag-group',
                },
                () => [
                  h(
                    NTag,
                    { size: 'small', type: 'primary' },
                    () => permissionNames[0]
                  ),
                  permissionNames.length > 1 &&
                    h(
                      NTag,
                      { size: 'small', class: 'tag-count' },
                      () => `+${permissionNames.length - 1}`
                    ),
                ]
              ),
            default: () =>
              h('div', { style: { maxHeight: '200px', overflowY: 'auto' } }, [
                h('strong', `权限列表 (${permissionNames.length})`),
                ...permissionNames.map(name => h('div', name)),
              ]),
          }
        )
      },
    },
    {
      key: 'userCount',
      title: '用户数',
      minWidth: 80,
      align: 'center',
      editable: false,
      render: row =>
        row.userCount
          ? h(
              NButton,
              {
                text: true,
                type: 'primary',
                size: 'small',
                onClick: () => handleViewRoleUsers(row),
              },
              () => `${row.userCount} 人`
            )
          : h('span', '0'),
    },
    {
      key: 'sort',
      title: '排序',
      minWidth: 80,
      editable: true,
      editType: 'number',
    },
    {
      key: 'status',
      title: '状态',
      minWidth: 80,
      editable: true,
      editType: 'switch',
      render: row =>
        h(
          NTag,
          {
            type: STATUS_CONFIG[row.status as keyof typeof STATUS_CONFIG].type,
            size: 'small',
          },
          () => STATUS_CONFIG[row.status as keyof typeof STATUS_CONFIG].text
        ),
    },
    { key: 'createTime', title: '创建时间', minWidth: 160, editable: false },
  ])

  return { tableColumns }
}
