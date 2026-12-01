/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-11-30
 * @FilePath: \Robot_Admin\e2e\fixtures\production-performance\seed.ts
 * @Description: 仅用于生产预览性能构建的合成业务规模
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import type { ProductionPlan } from '../../../src/views/production-sales/production-plan/data'
import type { MatrixRow } from '../../../src/views/production-sales/production-matrix/model'

export const productionPerformanceScale = {
  plans: 900,
  heatsPerPlan: 16,
  matrixRowGroups: 20,
  matrixRows: 240,
  matrixShifts: 28 * 3,
}

/** 保留三条产线和样例状态分布，为每个合成计划分配独立身份。 */
export function scaleProductionPlans(seed: readonly ProductionPlan[]) {
  const { plans, heatsPerPlan } = productionPerformanceScale
  return Array.from({ length: plans }, (_, index) => ({
    ...seed[index % seed.length],
    id: `PLAN-${index + 1}`,
    planNo: `PERF-PLAN-${String(index + 1).padStart(4, '0')}`,
    heats: heatsPerPlan,
  }))
}

/** 维持原样例的零、空和精度，避免多行共用单元格数据影响内存测量。 */
export function scaleMatrixRows(seed: readonly MatrixRow[]) {
  const { matrixRowGroups } = productionPerformanceScale
  return Array.from({ length: matrixRowGroups }, (_, group) =>
    seed.map(row => ({
      ...row,
      id: `${row.id}-${group}`,
      tank: `${row.tank} · ${group + 1}组`,
      samples: Object.fromEntries(
        Object.entries(row.samples).map(([key, sample]) => [
          key,
          sample && Object.freeze({ ...sample }),
        ])
      ),
    }))
  ).flat()
}
