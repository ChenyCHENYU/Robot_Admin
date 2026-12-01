/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-11-30
 * @FilePath: \Robot_Admin\e2e\production-performance.perf.ts
 * @Description: 合成规模下的主从表、复合矩阵与路由离场性能
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import {
  expect,
  test,
  type CDPSession,
  type Locator,
  type Page,
} from '@playwright/test'
import { productionPerformanceScale as scale } from './fixtures/production-performance/seed'

const plan = {
  id: 'production-plan',
  path: '/preview/production-sales/production-plan',
}
const matrix = {
  id: 'production-matrix',
  path: '/preview/production-sales/production-matrix',
}
const idlePath = '/preview/progress'
const reopenRounds = 3
const measurements = expect.configure({ timeout: 12_000 })
const planCode = (index: number) =>
  `PERF-PLAN-${String(index).padStart(4, '0')}`
const matrixCell = (page: Page, shift: number) =>
  page
    .getByTestId(matrix.id)
    .locator(
      `.mach-pane--center .mach-row[data-index="0"] .mach-cell[data-col-id="2026-11-06_${shift}"]`
    )

/** 帧结束作为可视就绪边界，时延包括实际操作和可见结果确认。 */
async function elapsed(page: Page, action: () => Promise<void>) {
  const start = performance.now()
  await action()
  await page.evaluate(
    () =>
      new Promise<void>(resolve => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      })
  )
  return Math.round(performance.now() - start)
}

/** 记录浏览器实际派发点击的时刻，以区分点击前就绪等待与点击后的更新。 */
async function markClick(target: Locator) {
  await target.evaluate(element => {
    element.addEventListener(
      'click',
      () => performance.mark('production-perf-click'),
      {
        capture: true,
        once: true,
      }
    )
  })
}

/** 在当前帧就绪后读取点击耗时，并清理本次标记。 */
async function elapsedAfterClick(page: Page) {
  return page.evaluate(() => {
    const mark = performance
      .getEntriesByName('production-perf-click', 'mark')
      .at(-1)
    if (!mark) throw new Error('性能操作未收到实际点击事件')
    performance.clearMarks('production-perf-click')
    return Math.round(performance.now() - mark.startTime)
  })
}

/** 仅比较同一页面 CDP 会话的 GC 后信号，避免把资源缓存当成泄漏。 */
async function resources(cdp: CDPSession) {
  await cdp.send('HeapProfiler.collectGarbage')
  const { usedSize } = await cdp.send('Runtime.getHeapUsage')
  const { documents, nodes, jsEventListeners } = await cdp.send(
    'Memory.getDOMCounters'
  )
  return {
    heapMiB: Number((usedSize / 1024 ** 2).toFixed(2)),
    documents,
    nodes,
    jsEventListeners,
  }
}

/** 切换 hash 让应用 Router 正常卸载页面，保留同一 document 观察离场残留。 */
async function goTo(page: Page, path: string) {
  await page.evaluate(next => {
    window.location.hash = next
  }, path)
}

/** 用界面公布的条目数量和真实表体证明两个合成源已经接入。 */
async function planReady(page: Page) {
  const root = page.getByTestId(plan.id)
  const ledger = root.getByRole('region', { name: '排产计划台账' })
  const detail = root.getByRole('region', { name: '计划协同详情' })
  await measurements(ledger).toContainText(`${scale.plans} 项`)
  await measurements(
    detail.getByRole('heading', { name: `${planCode(1)} · 计划协同` })
  ).toBeVisible()
  await measurements(detail).toContainText(`${scale.heatsPerPlan} 炉`)
  await measurements(
    detail.locator('.mach-pane--center .mach-row').first()
  ).toBeVisible()
}

/** 矩阵按原业务配置先展示七天，最大范围仍由实际下拉框开启。 */
async function matrixReady(page: Page) {
  const root = page.getByTestId(matrix.id)
  await measurements(root.locator('.matrix-metrics')).toContainText(
    `/ ${scale.matrixRows * 7 * 3} 项`
  )
  await measurements(matrixCell(page, 0).locator('strong')).toBeVisible()
}

/** 样本量较小时同时保留原始值和最大值，避免单次 P95 误导。 */
function samples(values: number[]) {
  const sorted = [...values].sort((left, right) => left - right)
  const middle = Math.floor(sorted.length / 2)
  const median =
    sorted.length % 2
      ? sorted[middle]
      : (sorted[middle - 1] + sorted[middle]) / 2
  return { samplesMs: values, medianMs: median, maxMs: sorted.at(-1) }
}

/** 交互必须串行，保证下一次操作在上一轮真实提交后开始。 */
async function measureInOrder<T, R>(
  inputs: readonly T[],
  measure: (input: T, index: number) => Promise<R>
) {
  const results: R[] = []
  await inputs.reduce(async (previous, input, index) => {
    await previous
    results.push(await measure(input, index))
  }, Promise.resolve())
  return results
}

for (const cpuRate of [1, 4]) {
  test(`合成产销调度和质量矩阵 · ${cpuRate}× CPU`, async ({
    page,
    context,
    baseURL,
    browser,
  }, info) => {
    if (!baseURL) throw new Error('缺少性能预览环境')
    const { origin } = new URL(baseURL)
    await context.route('**/*', route => {
      const url = new URL(route.request().url())
      if (url.origin !== origin || url.pathname.startsWith('/api/'))
        return route.abort()
      return route.continue()
    })
    const cdp = await context.newCDPSession(page)
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpuRate })
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))

    const planColdMs = await elapsed(page, async () => {
      await page.goto(`/?perf=plan#${plan.path}`, {
        waitUntil: 'domcontentloaded',
      })
      await planReady(page)
    })
    const ledger = page.getByRole('region', { name: '排产计划台账' })
    const detail = page.getByRole('region', { name: '计划协同详情' })
    const switches = await measureInOrder(
      [2, 3, 1, 4, 2, 1, 3, 4],
      async index => {
        const target = ledger.locator(
          `.mach-row[data-id="PLAN-${index}"] .mach-cell[data-col-id="line"]`
        )
        const totalMs = await elapsed(page, async () => {
          await markClick(target)
          await target.click()
          await measurements(
            detail.getByRole('heading', {
              name: `${planCode(index)} · 计划协同`,
            })
          ).toBeVisible()
          await measurements(detail).toContainText(
            `L261029${String(index * 20).padStart(4, '0')}`
          )
        })
        return { totalMs, afterClickMs: await elapsedAfterClick(page) }
      }
    )
    const planResources = await resources(cdp)
    const planRenderedRows = {
      master: await ledger.locator('.mach-pane--center .mach-row').count(),
      detail: await detail.locator('.mach-pane--center .mach-row').count(),
    }
    // 固定视口下保留缓冲行余量；只把确定性的渲染数量作为门槛。
    expect(
      planRenderedRows.master,
      '900 个计划只渲染视口和缓冲行'
    ).toBeLessThanOrEqual(48)
    const matrixColdMs = await elapsed(page, async () => {
      await page.goto(`/?perf=matrix#${matrix.path}`, {
        waitUntil: 'domcontentloaded',
      })
      await matrixReady(page)
    })
    const matrixRoot = page.getByTestId(matrix.id)
    const fullRange = page.getByText('完整 28 天', { exact: true })
    const matrixFullRangeMs = await elapsed(page, async () => {
      await matrixRoot.locator('.matrix-period').click()
      await markClick(fullRange)
      await fullRange.click()
      await measurements(matrixRoot.locator('.matrix-metrics')).toContainText(
        `/ ${scale.matrixRows * scale.matrixShifts} 项`
      )
    })
    const matrixRangeAfterClickMs = await elapsedAfterClick(page)
    const edits = await measureInOrder(
      ['0.00', '12.50', '56.72', '61.37', '42.05', '72.90', '74.55', '80.11'],
      (value, index) => {
        const time = `20:${String(index + 10).padStart(2, '0')}`
        const cell = matrixCell(page, index % 3)
        return elapsed(page, async () => {
          await cell.dblclick()
          await matrixRoot.getByTestId('matrix-value-input').fill(value)
          await matrixRoot.getByTestId('matrix-time-input').fill(time)
          await matrixRoot
            .getByRole('button', { name: 'Confirm edit', exact: true })
            .click()
          await measurements(cell.locator('strong')).toHaveText(value)
          await measurements(cell.locator('small')).toHaveText(time)
        })
      }
    )
    const matrixResources = await resources(cdp)
    const matrixRenderedRows = await matrixRoot
      .locator('.mach-pane--center .mach-row')
      .count()
    expect(
      matrixRenderedRows,
      '240 行检测数据只渲染视口和缓冲行'
    ).toBeLessThanOrEqual(52)
    const matrixRenderedReadings = await matrixRoot
      .locator('.matrix-reading')
      .count()
    const idle = async () => {
      await goTo(page, idlePath)
      await measurements(
        page.getByRole('heading', { name: '基础进度条', exact: true })
      ).toBeVisible()
      await measurements(page.getByTestId(plan.id)).toHaveCount(0)
      await measurements(page.getByTestId(matrix.id)).toHaveCount(0)
    }
    await elapsed(page, idle)
    // 冷启动包含完整文档导航，再预热计划路由后建立同文档复开基线。
    await goTo(page, plan.path)
    await planReady(page)
    await elapsed(page, idle)
    const idleBaseline = await resources(cdp)
    const rounds = Array.from({ length: reopenRounds }, (_, index) => index + 1)
    const reopen = await measureInOrder(rounds, async round => {
      const planMs = await elapsed(page, async () => {
        await goTo(page, plan.path)
        await planReady(page)
      })
      const leavePlanMs = await elapsed(page, idle)
      const matrixMs = await elapsed(page, async () => {
        await goTo(page, matrix.path)
        await matrixReady(page)
      })
      const leaveMatrixMs = await elapsed(page, idle)
      return {
        round,
        planMs,
        leavePlanMs,
        matrixMs,
        leaveMatrixMs,
        idle: await resources(cdp),
      }
    })
    await cdp.detach()
    expect(errors).toEqual([])
    await info.attach('production-performance', {
      body: JSON.stringify(
        {
          browser: browser.version(),
          cpuRate,
          scale,
          plan: {
            coldMs: planColdMs,
            switch: samples(switches.map(run => run.totalMs)),
            switchAfterClick: samples(switches.map(run => run.afterClickMs)),
            renderedRows: planRenderedRows,
            resources: planResources,
          },
          matrix: {
            coldMs: matrixColdMs,
            fullRangeMs: matrixFullRangeMs,
            fullRangeAfterClickMs: matrixRangeAfterClickMs,
            edit: samples(edits),
            renderedRows: matrixRenderedRows,
            renderedReadings: matrixRenderedReadings,
            resources: matrixResources,
          },
          idleBaseline,
          reopen,
        },
        null,
        2
      ),
      contentType: 'application/json',
    })
  })
}
