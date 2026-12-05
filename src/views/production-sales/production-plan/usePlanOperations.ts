/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-04 14:22:14
 * @FilePath: /Robot_Admin/src/views/production-sales/production-plan/usePlanOperations.ts
 * @Description: 生产计划调度的编制、复制与下达确认
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import type { Ref } from 'vue'
import { useFormModalEditor } from '@robot-admin/naive-ui-components/C_FormModal'
import {
  changePlanIssueStatus,
  planIdentity,
  PLAN_DRAFT_DEFAULTS,
  type ProductionPlan,
} from './data'

interface PlanOperationsOptions {
  rows: Ref<ProductionPlan[]>
  currentId: Ref<string>
  line: Readonly<Ref<string>>
  selectedPlans: Readonly<Ref<readonly ProductionPlan[]>>
  notice: Ref<string>
}

interface PendingPlanAction {
  type: 'info' | 'warning'
  title: string
  content: string
  positiveText: string
  icon: string
  apply: () => void
}

/** 编制和下达共用确认流程，确认时读取当前台账。 */
export function usePlanOperations({
  rows,
  currentId,
  line,
  selectedPlans,
  notice,
}: PlanOperationsOptions) {
  const message = useMessage()
  const confirmation = proxyRefs({
    visible: ref(false),
    prompt: shallowRef<PendingPlanAction>(),
    /** 先关闭确认框，再执行此次确认对应的操作。 */
    confirm(): void {
      if (!confirmation.visible) return
      const action = confirmation.prompt
      closeConfirmation()
      action?.apply()
    },
  })
  const openConfirmation = (action: PendingPlanAction) => {
    if (confirmation.visible) return
    confirmation.prompt = action
    confirmation.visible = true
  }
  const closeConfirmation = () => {
    confirmation.visible = false
  }
  onDeactivated(closeConfirmation)
  onScopeDispose(closeConfirmation)
  let sequence = rows.value.length
  const findPlan = (id: string) => rows.value.find(row => row.id === id)
  const editPlan = (row: ProductionPlan) => {
    const target = findPlan(row.id)
    if (target?.status === 'draft') open(target, `编辑计划 · ${target.planNo}`)
  }
  const insertDraft = (row: ProductionPlan) => {
    rows.value = [...rows.value, { ...row, status: 'draft' }]
    currentId.value = row.id
  }
  const nextPlanIdentity = () => {
    let identity: ReturnType<typeof planIdentity>
    do {
      identity = planIdentity(++sequence)
    } while (
      rows.value.some(
        row => row.id === identity.id || row.planNo === identity.planNo
      )
    )
    return identity
  }
  const createPlan = () =>
    open(
      {
        ...PLAN_DRAFT_DEFAULTS,
        ...nextPlanIdentity(),
        line: line.value === 'all' ? 'CC1' : line.value,
      },
      '新增生产计划',
      'create'
    )
  const { editor, open } = useFormModalEditor<ProductionPlan>((row, mode) => {
    if (mode === 'create') {
      insertDraft(row)
      notice.value = `${row.planNo} 已保存为待下达计划（本地演示）。`
      message.success('新增成功')
      return
    }
    if (findPlan(row.id)?.status !== 'draft')
      throw new Error('仅待下达计划可编辑，请刷新当前状态')
    rows.value = rows.value.map(item =>
      item.id === row.id ? { ...row, status: 'draft' } : item
    )
    notice.value = `${row.planNo} 计划编制已更新。`
    message.success('更新成功')
  })
  /** 复制是新增命令，不打开编辑器；确认时才分配身份并读取当前源记录。 */
  const copyPlan = (row: ProductionPlan) => {
    if (editor.visible.value) return
    const source = findPlan(row.id)
    if (!source) return
    openConfirmation({
      type: 'info',
      icon: 'mdi:content-copy',
      title: '复制生产计划',
      content: `将 ${source.planNo} 的编制信息复制为一份新的待下达计划，自动生成新计划号。原计划保持不变，需要调整时可编辑新计划。`,
      positiveText: '确认复制',
      apply: () => {
        const latest = findPlan(source.id)
        if (!latest) {
          notice.value = '原计划已不存在，无法复制。'
          return
        }
        const { id, planNo } = nextPlanIdentity()
        insertDraft({ ...latest, id, planNo })
        notice.value = `已将 ${latest.planNo} 复制为 ${planNo}，新计划为待下达状态（本地演示）。`
      },
    })
  }
  const removePlan = (target: ProductionPlan) => {
    if (target.status !== 'draft') return
    openConfirmation({
      type: 'warning',
      icon: 'mdi:delete-outline',
      title: '删除待下达计划',
      content: `确认删除 ${target.planNo}？已下达及执行中的计划不能删除。`,
      positiveText: '确认删除',
      apply: () => {
        if (findPlan(target.id)?.status !== 'draft') return
        rows.value = rows.value.filter(row => row.id !== target.id)
        if (currentId.value === target.id)
          currentId.value = rows.value[0]?.id ?? ''
        notice.value = `${target.planNo} 已删除（本地演示）。`
      },
    })
  }
  const withdrawable = computed(() =>
    selectedPlans.value.filter(row => row.status === 'issued')
  )
  const releasable = computed(() =>
    selectedPlans.value.filter(row => row.status === 'draft')
  )
  const applyIssueStatus = (
    ids: ReadonlySet<string>,
    status: 'draft' | 'issued'
  ) => {
    const result = changePlanIssueStatus(rows.value, ids, status)
    if (result.count) rows.value = result.rows
    return result.count
  }
  const releaseSelected = () => {
    const ids = new Set(releasable.value.map(row => row.id))
    if (!ids.size) {
      notice.value = '请先勾选待下达计划，已下达及执行中的计划不会重复处理。'
      return
    }
    openConfirmation({
      type: 'info',
      icon: 'mdi:send-outline',
      title: '下达生产计划',
      content: `确认下达 ${ids.size} 项待下达计划？下达后锁定编制与顺序，执行前可撤销。`,
      positiveText: '确认下达',
      apply: () => {
        const count = applyIssueStatus(ids, 'issued')
        notice.value = count
          ? `已下达 ${count} 项计划，炉次与产线安排保持不变（本地演示）。`
          : '所选计划已不再待下达，未修改台账。'
      },
    })
  }
  const withdraw = () => {
    const ids = new Set(withdrawable.value.map(row => row.id))
    if (!ids.size) {
      notice.value = '请勾选已下达且尚未执行的计划。'
      return
    }
    openConfirmation({
      type: 'warning',
      icon: 'mdi:undo-variant',
      title: '撤销计划下达',
      content: `将 ${ids.size} 项尚未执行的计划退回待下达。执行中的计划保持原状态。`,
      positiveText: '确认撤销',
      apply: () => {
        const count = applyIssueStatus(ids, 'draft')
        notice.value = count
          ? `已撤销 ${count} 项计划的下达指示（本地演示）。`
          : '所选计划已无法撤销下达。'
      },
    })
  }

  return {
    editor,
    confirmation,
    createPlan,
    editPlan,
    copyPlan,
    removePlan,
    releaseSelected,
    withdraw,
    readyToRelease: computed(() => releasable.value.length),
    canWithdraw: computed(() => withdrawable.value.length > 0),
  }
}
