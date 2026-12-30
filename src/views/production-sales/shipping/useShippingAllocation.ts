/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-11-24
 * @FilePath: \Robot_Admin\src\views\production-sales\shipping\useShippingAllocation.ts
 * @Description: 车辆草稿、库存重量守恒、表单校验和装车提交
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import type { FormInstance } from '@robot-admin/naive-ui-components/C_Form'
import {
  defineVueColumns,
  indexColumn,
  selectionColumn,
  useMachTable,
} from '@agile-team/mach-table-vue'
import {
  createCargoLots,
  formatShippingWeight,
  STOCK_LIMITS,
  validateLoad,
  VEHICLE_CONFIG,
  type CargoLot,
  type Shipment,
  type VehicleForm,
} from './data'

interface ShippingAllocationOptions {
  current: Readonly<Ref<Shipment | undefined>>
  notice: Ref<string>
  assignLoad: (
    id: string,
    vehicle: VehicleForm,
    cargoLots: CargoLot[]
  ) => boolean
}

const emptyVehicle: VehicleForm = {
  plate: '',
  driver: '',
  phone: '',
  capacity: null,
  gate: '',
  note: '',
}

const defaultVehicle: VehicleForm = {
  ...emptyVehicle,
  plate: '样车-3510',
  driver: '驾驶员01',
  phone: '13800000000',
  capacity: 32,
  gate: 'A-01',
}

/** 当前任务的库存选择和车辆草稿属于同一配载流程，生成装车单前集中校验。 */
export function useShippingAllocation({
  current,
  notice,
  assignLoad,
}: ShippingAllocationOptions) {
  const form = ref<FormInstance<VehicleForm> | null>(null)
  const vehicle = ref<VehicleForm>({ ...defaultVehicle })
  const stock = useMachTable<CargoLot>({ selection: true })
  const busy = ref(false)
  let alive = true
  onScopeDispose(() => {
    alive = false
  })
  const lots = computed(() => {
    const task = current.value
    if (!task) return []
    return task.status === 'waiting'
      ? createCargoLots(task, STOCK_LIMITS.get(task.id))
      : (task.cargoLots ?? [])
  })
  const matchedLots = computed(() =>
    current.value?.status === 'waiting' ? stock.selectedRows.value : lots.value
  )
  const availableKg = computed(() =>
    lots.value.reduce((sum, lot) => sum + lot.weightKg, 0)
  )
  const matchedKg = computed(() =>
    matchedLots.value.reduce((sum, row) => sum + row.weightKg, 0)
  )
  const missingStockKg = computed(() =>
    Math.max(0, (current.value?.weightKg ?? 0) - availableKg.value)
  )
  const unallocatedKg = computed(() =>
    Math.max(0, (current.value?.weightKg ?? 0) - matchedKg.value)
  )
  const excessAllocationKg = computed(() =>
    Math.max(0, matchedKg.value - (current.value?.weightKg ?? 0))
  )
  const overloaded = computed(
    () =>
      vehicle.value.capacity !== null &&
      Math.round(vehicle.value.capacity * 1000) < matchedKg.value
  )
  const vehicleConfig = computed(() => ({
    ...VEHICLE_CONFIG,
    disabled: current.value?.status !== 'waiting',
  }))
  const lotColumns = defineVueColumns<CargoLot>([
    selectionColumn(),
    indexColumn({ headerName: '序号', width: 46 }),
    { field: 'batch', headerName: '库存批号' },
    { field: 'location', headerName: '库位' },
    { field: 'grade', headerName: '钢种' },
    { field: 'specification', headerName: '规格 (mm)', minWidth: 170 },
    {
      field: 'weightKg',
      headerName: '批次重量 (t)',
      valueFormatter: ({ value }) => formatShippingWeight(Number(value)),
    },
    {
      field: 'quality',
      headerName: '质量状态',
      width: 120,
      status: { 合格放行: 'success' },
    },
  ])
  const recommend = () => {
    const api = stock.api.value
    if (
      !api ||
      api.isDestroyed() ||
      !lots.value.length ||
      current.value?.status !== 'waiting'
    )
      return
    api.selection.selectAll(false)
    const total = formatShippingWeight(matchedKg.value)
    notice.value = missingStockKg.value
      ? `已选全部可用库存 ${total} t，仍缺 ${formatShippingWeight(missingStockKg.value)} t。`
      : `已匹配 ${lots.value.length} 个可追溯批次，共 ${total} t。`
  }
  const restore = (row: Shipment) => {
    const api = stock.api.value
    if (api && !api.isDestroyed()) {
      api.selection.clear()
      api.selection.clearRange()
    }
    const fallback = row.status === 'waiting' ? defaultVehicle : emptyVehicle
    vehicle.value = row.vehicle
      ? { ...row.vehicle }
      : { ...fallback, plate: row.plate || fallback.plate }
    form.value?.clearValidation()
    void nextTick(() => form.value?.markAsClean())
  }
  const matchesLoad = computed(() => {
    const task = current.value
    return (
      !!task &&
      !missingStockKg.value &&
      !validateLoad(task.weightKg, matchedKg.value, vehicle.value.capacity)
    )
  })
  const validateVehicle = async (
    editor: FormInstance<VehicleForm>,
    taskId: string
  ) => {
    const isCurrent = () =>
      alive && current.value?.id === taskId && form.value === editor
    try {
      // 同一轮更新货位或车辆后，等 v-model 同步到表单再校验这份配载草稿。
      await nextTick()
      if (!isCurrent()) return false
      await editor.validate()
      return isCurrent()
    } catch {
      if (isCurrent()) notice.value = '请补齐车辆与驾驶员信息。'
      return false
    }
  }
  const assign = async () => {
    const task = current.value
    const editor = form.value
    if (
      !editor ||
      busy.value ||
      task?.status !== 'waiting' ||
      missingStockKg.value
    )
      return
    busy.value = true
    try {
      if (!(await validateVehicle(editor, task.id))) return
      const error = validateLoad(
        task.weightKg,
        matchedKg.value,
        vehicle.value.capacity
      )
      if (error) {
        notice.value = error
        return
      }
      const cargoLots = matchedLots.value.map(lot => ({ ...lot }))
      if (!assignLoad(task.id, { ...vehicle.value }, cargoLots)) return
      editor.markAsClean()
      notice.value = `${task.no} 已生成装车单，安排至 ${vehicle.value.gate}（本地演示）。`
    } finally {
      busy.value = false
    }
  }
  const isDirty = () => form.value?.isDirty === true
  return {
    form,
    isDirty,
    restore,
    canAssign: () => matchesLoad.value,
    vehicle: proxyRefs({ data: vehicle, config: vehicleConfig, busy, assign }),
    inventory: proxyRefs({
      grid: stock,
      rows: lots,
      columns: lotColumns,
      availableKg,
      missingKg: missingStockKg,
      unallocatedKg,
      excessKg: excessAllocationKg,
      overloaded,
      matchedCount: computed(() => matchedLots.value.length),
      matchedKg,
      recommend,
    }),
  }
}
