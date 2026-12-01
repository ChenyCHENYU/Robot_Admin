/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-01
 * @FilePath: \Robot_Admin\src\views\production-sales\remote-workbench\remoteApi.ts
 * @Description: 业务部署的订单与明细只读网关接口
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import { getData } from '@robot-admin/request-core/axios'
import type {
  DetailEnvelope,
  DetailSearch,
  OrderSearch,
  PageEnvelope,
  PageRequest,
  RemoteOrder,
} from './api'

const ORDERS_ENDPOINT = '/production-sales/orders'

/** 分页总数和行键直接交给 MachTable，拦截缺失或重复的业务标识。 */
function validateOrderPage<T extends { id: string }>(
  data: PageEnvelope<T>['data'],
  pageSize: number
) {
  if (!Array.isArray(data?.records) || !Number.isSafeInteger(data.total))
    throw new TypeError('订单分页响应缺少记录或总数')
  const { records, total } = data
  if (total < records.length || records.length > pageSize)
    throw new TypeError('订单分页记录数与总数或页大小不一致')
  const ids = records.map(row => row?.id)
  if (
    ids.some(id => typeof id !== 'string' || !id.trim()) ||
    new Set(ids).size !== records.length
  )
    throw new TypeError('订单响应缺少稳定且唯一的行键')
}

/** 查询带稳定业务键的订单页，取消信号由表格查询传入。 */
export async function getRemoteOrdersApi({
  page,
  pageSize,
  query,
  sortModel,
  signal,
}: PageRequest<OrderSearch>) {
  const response = await getData<PageEnvelope<RemoteOrder>>(ORDERS_ENDPOINT, {
    params: { ...query, page, pageSize, sort: JSON.stringify(sortModel ?? []) },
    signal,
  })
  validateOrderPage(response?.data, pageSize)
  if (
    response.data.records.some(
      row => !Number.isFinite(row.weight) || typeof row.orderNo !== 'string'
    )
  )
    throw new TypeError('订单响应缺少有效的订货量或订单编号')
  return response
}

/** 明细与动态列使用同一响应，校验结果属于当前订单和方案。 */
export async function getRemoteOrderLinesApi({
  query: { orderId, variant },
  page,
  pageSize,
  sortModel,
  signal,
}: PageRequest<DetailSearch>) {
  const response = await getData<DetailEnvelope>(
    `${ORDERS_ENDPOINT}/${encodeURIComponent(orderId)}/lines`,
    {
      params: {
        variant,
        page,
        pageSize,
        sort: JSON.stringify(sortModel ?? []),
      },
      signal,
    }
  )
  validateOrderPage(response?.data, pageSize)
  if (
    response.data.variant !== variant ||
    response.data.records.some(row => row.orderId !== orderId)
  )
    throw new TypeError('订单明细与请求的订单或方案不一致')
  return response
}
