/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-11-05
 * @FilePath: \\Robot_Admin\\src\\views\\production-sales\\shipping\\components\\ShippingReport\\data.ts
 * @Description: 发运报表的分组维度与重量汇总
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import type { ReportFetcher } from '@agile-team/mach-report'
import { SHIPMENT_STATES, type Shipment } from '../../data'

export const REPORT_DIMENSIONS = [
  { key: 'destination', label: '目的地' },
  { key: 'status', label: '任务状态' },
  { key: 'grade', label: '钢种' },
  { key: 'customer', label: '客户' },
] as const

export type ReportDimension = (typeof REPORT_DIMENSIONS)[number]['key']

interface ReportTotals {
  count: number
  departedCount: number
  plannedKg: number
  departedKg: number
}

export interface ShipmentGroup extends ReportTotals {
  key: string
  dimensions: readonly string[]
  tasks: Shipment[]
}

const emptyTotals = (): ReportTotals => ({
  count: 0,
  departedCount: 0,
  plannedKg: 0,
  departedKg: 0,
})

const addShipment = (totals: ReportTotals, shipment: Shipment) => {
  totals.count++
  totals.plannedKg += shipment.weightKg
  if (shipment.status === 'departed') {
    totals.departedCount++
    totals.departedKg += shipment.weightKg
  }
}

/** 在同一轮扫描中生成分组与总计。重量以整数千克累计，吨位仅在展示时换算。 */
export const summarizeShipments = (
  shipments: readonly Shipment[],
  dimensions: readonly ReportDimension[]
) => {
  const totals = emptyTotals()
  const groups = new Map<string, ShipmentGroup>()
  for (const shipment of shipments) {
    const values = dimensions.map(dimension => shipment[dimension])
    const key = JSON.stringify(values)
    let group = groups.get(key)
    if (!group) {
      group = { key, dimensions: values, tasks: [], ...emptyTotals() }
      groups.set(key, group)
    }
    group.tasks.push(shipment)
    addShipment(group, shipment)
    addShipment(totals, shipment)
  }
  return { totals, groups: [...groups.values()] }
}

/** 汇总、下钻与打印共享同一批分组，不再按页面可见行二次统计。 */
export function shippingReport(
  groups: ShipmentGroup[],
  dimensions: readonly (typeof REPORT_DIMENSIONS)[number][]
): ReportFetcher {
  return async input => {
    const { createReportSource, createTableTemplate } =
      await import('@agile-team/mach-report')
    const format = { kind: 'number', digits: 3 } as const
    const template = createTableTemplate({
      title: '发运汇总表',
      landscape: true,
      columns: [
        ...dimensions.map(({ key, label }) => ({ field: key, header: label })),
        { field: 'count', header: '发运任务' },
        { field: 'departedCount', header: '已出厂任务' },
        { field: 'planned', header: '计划重量 (t)', format },
        { field: 'departed', header: '已出厂重量 (t)', format },
      ],
      listOptions: {
        align: 'center',
        headerStyle: { backgroundColor: '#e7f0fc', color: '#234669' },
      },
    })
    const detail = groups.map(group => ({
      ...Object.fromEntries(
        dimensions.map(({ key }, index) => {
          const value = group.dimensions[index]
          return [
            key,
            key === 'status'
              ? SHIPMENT_STATES[value as Shipment['status']].label
              : value,
          ]
        })
      ),
      count: group.count,
      departedCount: group.departedCount,
      planned: group.plannedKg / 1000,
      departed: group.departedKg / 1000,
    }))
    return createReportSource({ shipping: { template, datasets: { detail } } })(
      input
    )
  }
}
