/**
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-13 04:00:00
 * @LastEditors: ChenYu ycyplus@gmail.com
 * @LastEditTime: 2026-12-13 04:00:00
 * @FilePath: \Robot_Admin\tests\components\demo-excel.component.ts
 * @Description: Excel 工作簿切换、受控分页和导出任务生命周期
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import { expect, test, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { computed, defineComponent, h } from 'vue'
import { NMessageProvider, NPagination, NSelect, NUpload } from 'naive-ui'
import { C_Table } from '@robot-admin/naive-ui-components/C_Table'
import ExcelDemo from '@/views/demo/30-excel-all/index.vue'
import { useExcelWorkflowDemo } from '@/views/demo/30-excel-all/useExcelWorkflowDemo'
import { deferred } from './d_deferred'

const exportToExcel = vi.hoisted(() => vi.fn())
vi.mock('@/plugins/file-utils', () => ({ setupFileUtils: vi.fn() }))
vi.mock('@robot-admin/file-utils', async importOriginal => {
  const api = await importOriginal<typeof import('@robot-admin/file-utils')>()
  return {
    ...api,
    /** 保留真实预览和工作表状态，使用固定数据控制切表规模。 */
    useExcel() {
      const excel = api.useExcel()
      return {
        ...excel,
        sheets: computed(() => Object.keys(excel.data.value)),
        /** 直接提供小表和大表，避免测试生成大体积的二进制文件。 */
        async readFile() {
          excel.data.value = {
            订单: Array.from({ length: 104 }, (_, i) => ({ 编号: 'A' + i })),
            明细: Array.from({ length: 50_000 }, (_, i) => ({ 编号: 'B' + i })),
          }
          return excel.data.value
        },
        exportToExcel,
      }
    },
  }
})

test('工作簿全览按页展示，切表、同名重导和清除重读均恢复十行，导出保留全表', async () => {
  const wrapper = mount(
    defineComponent({
      setup: () => () => h(NMessageProvider, null, () => h(ExcelDemo)),
    }),
    {
      global: {
        components: { C_Table },
        stubs: {
          C_Icon: true,
          C_Loading: true,
          C_ActionBar: true,
          C_ImportWizard: true,
          C_TaskPanel: true,
        },
      },
    }
  )
  const upload = async () => {
    const file = new File([], '样表.xlsx')
    const input = wrapper.getComponent(NUpload).get('input[type=file]')
    Object.defineProperty(input.element, 'files', {
      configurable: true,
      value: [file],
    })
    await input.trigger('change')
    await flushPromises()
  }
  const click = async (label: string) => {
    await wrapper
      .findAll('button')
      .find(button => button.text() === label)!
      .trigger('click')
    await flushPromises()
  }
  const rows = () => wrapper.findAll('.preview-table tbody tr')
  await upload()
  expect(rows()).toHaveLength(10)
  await click('查看全部')
  expect(rows()).toHaveLength(50)
  wrapper.getComponent(NPagination).vm.$emit('update:page', 3)
  await flushPromises()
  expect(rows()).toHaveLength(4)
  expect(rows()[0]?.text()).toContain('A100')
  await upload()
  expect(rows()).toHaveLength(10)
  await click('查看全部')
  wrapper.getComponent(NSelect).vm.$emit('update:value', '明细')
  await flushPromises()
  expect(rows()).toHaveLength(10)
  await click('查看全部')
  expect(rows()).toHaveLength(50)
  await click('导出当前工作表')
  expect(exportToExcel.mock.calls[0]?.[0]).toHaveLength(50_000)
  expect(exportToExcel.mock.calls[0]?.[0][0]).toEqual({ 编号: 'B0' })
  await click('清除')
  expect(rows()).toHaveLength(0)
  await upload()
  expect(rows()).toHaveLength(10)
})

test('清理导出任务保留下载中和失败任务，清理后无法再次下载旧快照', async () => {
  vi.useFakeTimers()
  let workflow!: ReturnType<typeof useExcelWorkflowDemo>
  const child = defineComponent({
    /** 让任务的清理逻辑跟随真实页面生命周期执行。 */
    setup() {
      workflow = useExcelWorkflowDemo()
      return () => h('div')
    },
  })
  mount(
    defineComponent({
      setup: () => () => h(NMessageProvider, null, () => h(child)),
    })
  )
  workflow.queueExport([{ 编号: 'A' }])
  workflow.failOnce.value = true
  workflow.queueExport([{ 编号: 'B' }])
  vi.advanceTimersByTime(1200)
  const [failed, complete] = workflow.tasks.value
  const pending = deferred<void>()
  exportToExcel.mockReturnValueOnce(pending.promise)
  const download = workflow.download(complete!)
  workflow.clearCompleted()
  expect(workflow.tasks.value).toHaveLength(2)
  pending.resolve()
  await download
  workflow.clearCompleted()
  expect(workflow.tasks.value).toEqual([failed])
  await workflow.download(complete!)
  expect(exportToExcel).toHaveBeenCalledTimes(1)
  workflow.retry(failed!)
  vi.advanceTimersByTime(1200)
  await workflow.download(workflow.tasks.value[0]!)
  expect(exportToExcel.mock.calls[1]?.[0]).toEqual([{ 编号: 'B' }])
})
