/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-02
 * @FilePath: \\Robot_Admin\\scripts\\release-sync.ts
 * @Description: 以远端分支为基线，顺序同步个人分支、dev 和 main
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import { once } from 'node:events'
import { createInterface } from 'node:readline/promises'
import {
  inspectWorktree,
  preflight,
  readGit,
  readOriginHeads,
} from './release-preflight.ts'
import {
  inspectTarget,
  isAncestor,
  mergeSharedBranch,
  ref,
  refreshOrigin,
  runGit,
  sharedBranches,
  syncLocalBranch,
  type SharedBranch,
} from './release-git.ts'

type Release = ReturnType<typeof preflight>
const interactive = Boolean(process.stdin.isTTY && process.stdout.isTTY)

/** 同步与清理均由明确的肯定答复授权，回车或关闭终端默认为取消。 */
async function confirm(question: string): Promise<boolean> {
  if (!interactive) return false
  const terminal = createInterface({
    input: process.stdin,
    output: process.stdout,
  })
  try {
    const answer = await Promise.race([
      terminal.question(`${question} [y/N] `),
      once(terminal, 'close').then(() => ''),
    ])
    return /^y(es)?$/i.test(answer.trim())
  } finally {
    terminal.close()
  }
}

/** 按正向发布路径合并已推送的上游。 */
function promote(
  release: Release,
  target: SharedBranch,
  upstream: string,
  expected: string
): string {
  const { root, local } = release
  const heads = refreshOrigin(root, release)
  const previous = heads[target]
  const remoteUpstream = target === 'dev' ? heads.remoteSource : heads.dev
  if (remoteUpstream !== expected) {
    throw new Error(`origin/${upstream} 已变化，请重新执行同步`)
  }
  inspectTarget(root, target, previous)
  if (isAncestor(root, expected, previous)) return previous

  return mergeSharedBranch(
    root,
    { target, upstream, before: previous, incoming: expected },
    () => {
      const next = refreshOrigin(root, release)
      if (
        next[target] !== previous ||
        next.remoteSource !== local ||
        (target === 'main' && next.dev !== expected)
      ) {
        throw new Error(`origin/${target} 的合并基线发生变化，请重新执行同步`)
      }
    }
  )
}

/** 清理前再次验证分支已进入两级上游，并保护并发更新的个人分支。 */
function verifyRelease(release: Release, dev: string, main: string): void {
  const { root, source, local } = release
  const actual = readOriginHeads(root, { source, local })
  if (
    actual.remoteSource !== local ||
    actual.dev !== dev ||
    actual.main !== main ||
    !isAncestor(root, local, dev) ||
    !isAncestor(root, dev, main)
  ) {
    throw new Error('发布分支的提交或祖先关系已变化，请重新预检')
  }
}

/** 同步成功后才询问清理，默认保留本地与远端功能分支。 */
async function offerCleanup(
  release: Release,
  dev: string,
  main: string
): Promise<void> {
  const { root, source, local } = release
  if (!(await confirm(`删除本地功能分支 ${source}？`))) return
  const state = inspectWorktree(root)
  verifyRelease(release, dev, main)
  if (
    state.branch !== source ||
    state.local !== local ||
    ref(root, 'refs/heads/dev') !== dev
  ) {
    throw new Error('当前功能分支或本地 dev 已变化，已保留分支')
  }
  runGit(root, 'switch', 'dev')
  runGit(root, 'branch', '-d', '--', source)

  if (!(await confirm(`同时删除 origin/${source}？`))) return
  inspectWorktree(root)
  verifyRelease(release, dev, main)
  runGit(
    root,
    'push',
    `--force-with-lease=refs/heads/${source}:${local}`,
    'origin',
    `:refs/heads/${source}`
  )
}

/** 执行已授权的本次同步，个人分支和共享分支依次核对。 */
async function syncRelease(release: Release): Promise<void> {
  const { root, source, local } = release
  const heads = refreshOrigin(root, release)
  sharedBranches.forEach(branch => inspectTarget(root, branch, heads[branch]))
  const current = inspectWorktree(root)
  if (current.branch !== source || current.local !== local)
    throw new Error('当前个人分支已变化')
  if (heads.remoteSource !== local) {
    runGit(root, 'push', 'origin', `${local}:refs/heads/${source}`)
    if (readOriginHeads(root, { source, local }).remoteSource !== local) {
      throw new Error('远端个人分支推送后的提交核对失败')
    }
    if (!current.upstream) {
      runGit(root, 'branch', `--set-upstream-to=origin/${source}`, '--', source)
    }
  }

  const dev = promote(release, 'dev', source, local)
  const main = promote(release, 'main', 'dev', dev)
  verifyRelease(release, dev, main)
  syncLocalBranch(root, 'dev', dev)
  syncLocalBranch(root, 'main', main)
  verifyRelease(release, dev, main)
  if (
    ref(root, 'refs/heads/dev') !== dev ||
    ref(root, 'refs/heads/main') !== main
  ) {
    throw new Error('本地 dev 或 main 已变化，请核对本地和远端分支')
  }
  console.log(`同步完成 · ${source} ${local} → dev ${dev} → main ${main}`)
  await offerCleanup(release, dev, main)
}

/** 交互入口预检当前分支，确认后仅同步已展示的提交。 */
async function deployCurrentBranch(): Promise<void> {
  if (!interactive) {
    throw new Error(
      '非交互环境请使用 bun run deploy <个人分支> 预检，或添加 --sync 执行同步'
    )
  }
  const source = readGit(['branch', '--show-current'], '无法识别当前分支')
  if (!source) throw new Error('当前处于游离 HEAD，请先切换到个人分支')
  const release = preflight([source])
  if (!(await confirm(`确认同步到 origin（${source} → dev → main）？`))) {
    console.log('已取消同步')
    return
  }
  const current = inspectWorktree(release.root)
  if (current.branch !== source || current.local !== release.local) {
    throw new Error('确认期间个人分支或提交已变化，请重新运行 deploy')
  }
  await syncRelease(release)
}

try {
  const args = process.argv.slice(2)
  if (args.includes('--help')) {
    console.log(
      [
        'bun run deploy                     识别当前个人分支，确认后同步',
        'bun run deploy <个人分支>           执行只读发布预检',
        'bun run deploy <个人分支> --sync    提交后依次推送个人分支、dev、main',
      ].join('\n')
    )
  } else if (args.length === 0) {
    await deployCurrentBranch()
  } else if (args.length === 2 && args[1] === '--sync') {
    await syncRelease(preflight(args.slice(0, 1)))
  } else {
    preflight(args)
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
}
