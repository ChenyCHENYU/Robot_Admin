/**
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-03 08:41:12
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2026-12-03 08:41:12
 * @FilePath: \\Robot_Admin\\src\\config\\vite\\viteDemoOfficePlugin.ts
 * @Description: 为开发服务和构建产物生成可离线使用的文档演示样例
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import type { Plugin } from 'vite'
import {
  createSampleDocument,
  createSampleWorkbook,
  DOCX_TYPE,
  XLSX_TYPE,
} from './demoOfficeFiles.ts'

const phases = ['需求梳理', '界面设计', '系统集成', '交付验证']
const owners = ['张宁', '王悦', '陈晨']
const mergedDeliveryRows = Array.from({ length: 72 }, (_, index) => {
  const number = index + 1
  const phase = phases[Math.floor(index / 18)]
  const stage =
    number === 48
      ? '联调验收（跨页合并）'
      : number > 48 && number <= 54
        ? null
        : phase
  return [
    `P-${String(number).padStart(3, '0')}`,
    stage,
    `${phase}任务 ${number}`,
    owners[index % owners.length],
    number % 3 ? '已确认' : '待确认',
  ]
})

const samples = {
  'project-brief.docx': () =>
    createSampleDocument('Robot Admin 项目协作说明', [
      [
        '一、工作目标',
        '把需求、设计与交付放在同一条清晰的协作路径中。本文档为本地演示文件，不包含真实业务信息。',
      ],
      [
        '二、交付节奏',
        '每周一确认计划；周三进行设计与技术走查；周五完成验收并整理发布说明。',
      ],
      [
        '三、验收要点',
        '检查主要操作、异常状态、键盘可用性、明暗主题和窄屏布局。',
      ],
    ]),
  'delivery-review-example.docx': () =>
    createSampleDocument('交付验收记录', [
      ['验收范围', '包含需求项、测试环境和交付文件。所有内容为本地演示数据。'],
      ['复查事项', '按交付项记录已核对的结果与需要复查的问题。'],
    ]),
  'delivery-merge-example.xlsx': () =>
    createSampleWorkbook([
      {
        name: '交付计划',
        rows: [
          ['编号', '阶段', '交付事项', '负责人', '状态'],
          ...mergedDeliveryRows,
        ],
        mergedRange: 'B49:B55',
      },
      {
        name: '交付口径',
        rows: [
          ['字段', '说明'],
          ['状态', '已确认或待确认'],
          ['阶段', '联调验收使用跨页合并单元格'],
        ],
      },
    ]),
  'delivery-plan.xlsx': () =>
    createSampleWorkbook([
      {
        name: '交付计划',
        rows: [
          ['任务', '负责人', '状态', '计划日期'],
          ['需求梳理', '产品团队', '已完成', '2026-10-19'],
          ['界面走查', '设计团队', '进行中', '2026-10-21'],
          ['联调验收', '研发团队', '待开始', '2026-10-23'],
        ],
      },
      {
        name: '验收清单',
        rows: [
          ['检查项', '结论'],
          ['主要交互', '验证中'],
          ['明暗主题', '验证中'],
          ['窄屏布局', '验证中'],
        ],
      },
    ]),
  'users-report.xlsx': () =>
    createSampleWorkbook([
      {
        name: 'Sheet1',
        rows: [
          ['序号', '姓名', '邮箱', '部门', '入职日期', '薪资'],
          [1, '张三', 'zhangsan@example.com', '技术部', 44941, 15000],
          [2, '李四', 'lisi@example.com', '市场部', 44977, 12000],
          [3, '王五', 'wangwu@example.com', '人事部', 44995, 10000],
          [4, '赵六', 'zhaoliu@example.com', '财务部', 45021, 13000],
          [5, '刘七', 'liuqi@example.com', '技术部', 45058, 16000],
        ],
      },
    ]),
}

/** 保持静态示例 URL，避免在浏览器中引入 Office 写入代码。 */
export function createDemoOfficePlugin(): Plugin {
  const files = new Map(
    Object.entries(samples).map(([name, generate]) => [
      `/demo-files/${name}`,
      { generate, type: name.endsWith('.xlsx') ? XLSX_TYPE : DOCX_TYPE },
    ])
  )

  return {
    name: 'robot-admin:demo-office-files',
    /** 开发服务按旧地址提供样例，其他请求继续交给 Vite。 */
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const file = files.get(request.url?.split('?', 1)[0] ?? '')
        if (!file || (request.method !== 'GET' && request.method !== 'HEAD')) {
          next()
          return
        }
        void file.generate().then(bytes => {
          response.setHeader('Content-Type', file.type)
          response.setHeader('Content-Length', bytes.byteLength)
          response.end(request.method === 'HEAD' ? undefined : bytes)
        }, next)
      })
    },
    /** 生产部署通过静态文件提供相同的内容。 */
    async generateBundle() {
      const assets = await Promise.all(
        Array.from(files, async ([path, file]) => ({
          fileName: path.slice(1),
          source: await file.generate(),
        }))
      )
      for (const asset of assets) {
        this.emitFile({
          type: 'asset',
          ...asset,
        })
      }
    },
  }
}
