/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-02
 * @FilePath: \\Robot_Admin\\scripts\\release-sync.ts
 * @Description: 以远端分支为基线，顺序同步个人分支、dev 和 main
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, rmdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline/promises'
import {
  inspectWorktree,
  preflight,
  readGit,
  readOriginHeads,
} from './release-preflight.ts'

type Release = ReturnType<typeof preflight>
type SharedBranch = 'dev' | 'main'
const sharedBranches = ['dev', 'main'] as const

/** 执行 Git 写操作并保留 Git 自身的失败原因和冲突输出。 */
function runGit(cwd: string, ...args: string[]): void {
  const result = spawnSync('git', args, {
    cwd,
    stdio: 'inherit',
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
    timeout: 120_000,
  })
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error(`Git ${args[0]} 失败，已停止同步`)
}

/** 区分无祖先关系和 Git 查询失败。 */
function isAncestor(cwd: string, before: string, after: string): boolean {
  const result = spawnSync(
    'git',
    ['merge-base', '--is-ancestor', before, after],
    { cwd }
  )
  if (result.status === 0) return true
  if (result.status === 1) return false
  throw new Error('无法确认提交的祖先关系')
}

/** 读取指定引用，允许尚未创建的本地分支返回空值。 */
function ref(cwd: string, name: string): string {
  const refs = readGit(
    ['for-each-ref', '--format=%(refname) %(objectname)', name],
    `无法检查引用 ${name}`,
    cwd
  )
  return (
    refs
      .split('\n')
      .find(line => line.startsWith(`${name} `))
      ?.slice(name.length + 1) ?? ''
  )
}

/** 远端读取失败或已拉取的引用发生漂移时立即停止。 */
function refresh(release: Release) {
  const { root, source, local } = release
  runGit(root, 'fetch', 'origin', '--prune')
  const heads = readOriginHeads(source, local, root)
  if (
    ref(root, `refs/remotes/origin/${source}`) !== (heads.remoteSource ?? '') ||
    sharedBranches.some(
      branch => ref(root, `refs/remotes/origin/${branch}`) !== heads[branch]
    )
  ) {
    throw new Error('origin 引用在核对期间发生变化，请重新执行同步')
  }
  return heads
}

/** 及早发现占用和未同步的本地共享提交。 */
function inspectTarget(
  root: string,
  target: SharedBranch,
  remote: string
): string {
  const { worktrees } = inspectWorktree(root)
  const branchRef = `refs/heads/${target}`
  if (worktrees.split('\n').includes(`branch ${branchRef}`)) {
    throw new Error(`${target} 正在其他工作区使用，请先切换该工作区的分支`)
  }
  const local = ref(root, branchRef)
  if (local && !isAncestor(root, local, remote)) {
    throw new Error(`本地 ${target} 有独立提交，请先核对再同步`)
  }
  return local
}

/** 仅在本次创建的工作区执行合并，失败时清理其中的冲突状态。 */
function inWorktree(
  root: string,
  args: (path: string) => string[],
  operation: (path: string) => void
): void {
  const directory = mkdtempSync(join(tmpdir(), 'robot-deploy-'))
  const path = join(directory, 'worktree')
  try {
    runGit(root, 'worktree', 'add', ...args(path))
    try {
      operation(path)
    } finally {
      const mergeHead = readGit(
        ['rev-parse', '--path-format=absolute', '--git-path', 'MERGE_HEAD'],
        '无法检查临时合并状态',
        path
      )
      if (existsSync(mergeHead)) runGit(path, 'merge', '--abort')
      runGit(root, 'worktree', 'remove', path)
    }
  } finally {
    try {
      rmdirSync(directory)
    } catch {
      console.error(`临时工作区保留在 ${directory}，请检查 Git 状态`)
    }
  }
}

/** 合并已推送的上游，复核父提交和远端后推送目标。 */
function promote(
  release: Release,
  target: SharedBranch,
  upstream: string,
  expected: string
): string {
  const { root, source, local } = release
  const heads = refresh(release)
  const previous = heads[target]
  const remoteUpstream = target === 'dev' ? heads.remoteSource : heads.dev
  if (remoteUpstream !== expected)
    throw new Error(`origin/${upstream} 已变化，请重新执行同步`)
  inspectTarget(root, target, previous)
  if (isAncestor(root, expected, previous)) return previous

  let merged = ''
  inWorktree(
    root,
    path => ['--detach', path, previous],
    path => {
      const snapshot = inspectWorktree(path)
      if (snapshot.branch || snapshot.local !== previous)
        throw new Error('临时工作区的合并基线异常')
      runGit(
        path,
        'merge',
        '--no-ff',
        '-m',
        `Merge branch '${upstream}' into '${target}'`,
        expected
      )
      const next = refresh(release)
      const parents = readGit(
        ['log', '-1', '--format=%P'],
        '无法核对合并的两个父提交',
        path
      )
      merged = inspectWorktree(path).local
      if (
        next[target] !== previous ||
        next.remoteSource !== local ||
        (target === 'main' && next.dev !== expected) ||
        parents !== `${previous} ${expected}`
      ) {
        throw new Error(`origin/${target} 的合并基线发生变化，请重新执行同步`)
      }
      runGit(path, 'push', 'origin', `${merged}:refs/heads/${target}`)
      if (readOriginHeads(source, local, root)[target] !== merged) {
        throw new Error(`origin/${target} 推送后的提交核对失败`)
      }
    }
  )
  return merged
}

/** 把本地共享分支快进到已同步的远端提交。 */
function syncLocalBranch(
  release: Release,
  target: SharedBranch,
  expected: string
): void {
  const { root } = release
  const local = inspectTarget(root, target, expected)
  if (local === expected) return
  if (!local) {
    runGit(root, 'branch', '--track', target, `origin/${target}`)
    return
  }
  inWorktree(
    root,
    path => [path, target],
    path => {
      const snapshot = inspectWorktree(path)
      if (snapshot.branch !== target || refresh(release)[target] !== expected) {
        throw new Error(`无法更新本地 ${target}，请核对其工作区与上游`)
      }
      runGit(path, 'merge', '--ff-only', expected)
    }
  )
}

/** 清理前再次验证分支已进入两级上游，并保护并发更新的个人分支。 */
function verifyRelease(release: Release, dev: string, main: string): void {
  const { root, source, local } = release
  const actual = readOriginHeads(source, local, root)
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
  if (!process.stdin.isTTY || !process.stdout.isTTY) return
  const { root, source, local } = release
  const terminal = createInterface({
    input: process.stdin,
    output: process.stdout,
  })
  try {
    const answer = await terminal.question(
      `删除本地功能分支 ${source}？ [y/N] `
    )
    if (!/^y(es)?$/i.test(answer.trim())) return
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

    const remote = await terminal.question(`同时删除 origin/${source}？ [y/N] `)
    if (!/^y(es)?$/i.test(remote.trim())) return
    inspectWorktree(root)
    verifyRelease(release, dev, main)
    runGit(
      root,
      'push',
      `--force-with-lease=refs/heads/${source}:${local}`,
      'origin',
      `:refs/heads/${source}`
    )
  } finally {
    terminal.close()
  }
}

/** 执行已授权的本次同步，个人分支和共享分支依次核对。 */
async function syncRelease(release: Release): Promise<void> {
  const { root, source, local } = release
  const heads = refresh(release)
  sharedBranches.forEach(branch => inspectTarget(root, branch, heads[branch]))
  const current = inspectWorktree(root)
  if (current.branch !== source || current.local !== local)
    throw new Error('当前个人分支已变化')
  if (heads.remoteSource !== local) {
    runGit(root, 'push', 'origin', `${local}:refs/heads/${source}`)
    if (readOriginHeads(source, local, root).remoteSource !== local) {
      throw new Error('远端个人分支推送后的提交核对失败')
    }
    if (!current.upstream) {
      runGit(root, 'branch', `--set-upstream-to=origin/${source}`, '--', source)
    }
  }

  const dev = promote(release, 'dev', source, local)
  const main = promote(release, 'main', 'dev', dev)
  verifyRelease(release, dev, main)
  syncLocalBranch(release, 'dev', dev)
  syncLocalBranch(release, 'main', main)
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

try {
  const args = process.argv.slice(2)
  if (args.includes('--help')) {
    console.log(
      'bun run deploy <个人分支>           执行只读发布预检\nbun run deploy <个人分支> --sync    提交后依次推送个人分支、dev、main'
    )
  } else if (args.length === 2 && args[1] === '--sync') {
    await syncRelease(preflight(args.slice(0, 1)))
  } else {
    preflight(args)
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
}
