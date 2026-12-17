/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-10-03
 * @FilePath: \Robot_Admin\tests\mock-directory-migration.test.ts
 * @Description: 演示公司改名后旧目录迁移与本地权限保持
 * Copyright (c) 2026 by CHENY, All Rights Reserved.
 */

import { expect, test } from 'bun:test'
import {
  getMockAdminExample,
  getMockAuthContexts,
  getMockDirectoryUser,
} from '../src/api/auth.mock-directory'
import { getCompanyInitial } from '../src/utils/d_avatar'

test('演示公司标记能区分同名分支，普通名称沿用首字', () => {
  expect(
    getMockAdminExample().map(company => getCompanyInitial(company.companyName))
  ).toEqual(['总', '运', '小'])
  expect(getCompanyInitial('示例公司')).toBe('示')
})

test('旧公司 ID 迁移后保留用户设置的主公司与角色', () => {
  const oldStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const values = new Map<string, string>([
    ['robot-admin:mock-enterprise-directory:v2', '{invalid-json'],
    [
      'robot-admin:mock-enterprise-directory:v1',
      JSON.stringify([
        {
          username: 'CHENY',
          enabled: true,
          memberships: [
            {
              contextId: 'starlab-suzhou',
              isPrimary: true,
              roleId: 'auditor',
            },
            {
              contextId: 'northstar-hangzhou',
              isPrimary: false,
              roleId: 'operations-manager',
            },
          ],
        },
      ]),
    ],
  ])
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
    },
  })

  try {
    expect(getMockAdminExample().map(company => company.companyName)).toEqual([
      '小金科技（总部）',
      '小金科技（运营中心）',
      '小金智造',
    ])
    const user = getMockDirectoryUser('CHENY')
    expect(user?.memberships).toEqual([
      { contextId: 'jinheng-xian', isPrimary: true, roleId: 'auditor' },
      {
        contextId: 'tianzhi-xian',
        isPrimary: false,
        roleId: 'operations-manager',
      },
    ])
    expect(values.get('robot-admin:mock-enterprise-directory:v2')).toContain(
      'jinheng-xian'
    )
    expect(
      getMockAuthContexts('CHENY').map(context => context.companyName)
    ).toEqual(['小金科技（运营中心）', '小金智造'])
  } finally {
    if (oldStorage)
      Object.defineProperty(globalThis, 'localStorage', oldStorage)
    else Reflect.deleteProperty(globalThis, 'localStorage')
  }
})
