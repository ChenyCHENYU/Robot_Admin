/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-02
 * @FilePath: \\Robot_Admin\\scripts\\release-git.ts
 * @Description: 发布同步共用的远端核对、工作区隔离与真实合并
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, rmdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  inspectWorktree,
  readGit,
  readOriginHeads,
} from './release-preflight.ts'

export const sharedBranches = ['dev', 'main'] as const
export type SharedBranch = (typeof sharedBranches)[number]

/** 执行 Git 写操作并保留 Git 自身的失败原因和冲突输出。 */
export function runGit(cwd: string, ...args: string[]): void {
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
export function isAncestor(
  cwd: string,
  before: string,
  after: string
): boolean {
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
export function ref(cwd: string, name: string): string {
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
export function refreshOrigin(
  root: string,
  personal?: { source: string; local: string }
) {
  runGit(root, 'fetch', 'origin', '--prune')
  const heads = readOriginHeads(root, personal)
  if (
    (personal &&
      ref(root, `refs/remotes/origin/${personal.source}`) !==
        (heads.remoteSource ?? '')) ||
    sharedBranches.some(
      branch => ref(root, `refs/remotes/origin/${branch}`) !== heads[branch]
    )
  ) {
    throw new Error('origin 引用在核对期间发生变化，请重新执行同步')
  }
  return heads
}

/** 及早发现其他工作区占用和未同步的本地共享提交。 */
export function inspectTarget(
  root: string,
  target: SharedBranch,
  remote: string
): string {
  const { branch, worktrees } = inspectWorktree(root)
  const branchRef = `refs/heads/${target}`
  const checkedOut = worktrees
    .split('\n')
    .filter(line => line === `branch ${branchRef}`)
  if (checkedOut.length > Number(branch === target)) {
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

/** 在验证过的基线上建立合并，复核父提交和远端后推送目标。 */
export function mergeSharedBranch(
  root: string,
  plan: {
    target: SharedBranch
    upstream: string
    before: string
    incoming: string
  },
  verifyBeforePush: (merged: string) => void
): string {
  const { target, upstream, before, incoming } = plan
  let merged = ''
  inWorktree(
    root,
    path => ['--detach', path, before],
    path => {
      const snapshot = inspectWorktree(path)
      if (snapshot.branch || snapshot.local !== before) {
        throw new Error('临时工作区的合并基线异常')
      }
      runGit(
        path,
        'merge',
        '--no-ff',
        '-m',
        `Merge branch '${upstream}' into '${target}'`,
        incoming
      )
      const parents = readGit(
        ['log', '-1', '--format=%P'],
        '无法核对合并的两个父提交',
        path
      )
      merged = inspectWorktree(path).local
      if (parents !== `${before} ${incoming}`)
        throw new Error('合并父提交与预检不一致')
      verifyBeforePush(merged)
      runGit(path, 'push', 'origin', `${merged}:refs/heads/${target}`)
      if (readOriginHeads(root)[target] !== merged) {
        throw new Error(`origin/${target} 推送后的提交核对失败`)
      }
    }
  )
  return merged
}

/** 把本地共享分支快进到已同步的远端提交。 */
export function syncLocalBranch(
  root: string,
  target: SharedBranch,
  expected: string
): void {
  const local = inspectTarget(root, target, expected)
  if (local === expected) return
  if (!local) {
    runGit(root, 'branch', '--track', target, `origin/${target}`)
    return
  }

  /** 仅更新干净的目标分支，拒绝核对期间变化的远端提交。 */
  const fastForward = (path: string) => {
    const snapshot = inspectWorktree(path)
    if (
      snapshot.branch !== target ||
      refreshOrigin(root)[target] !== expected
    ) {
      throw new Error(`无法更新本地 ${target}，请核对其工作区与上游`)
    }
    runGit(path, 'merge', '--ff-only', expected)
  }
  if (inspectWorktree(root).branch === target) fastForward(root)
  else inWorktree(root, path => [path, target], fastForward)
}
