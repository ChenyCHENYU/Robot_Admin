/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-01
 * @FilePath: \Robot_Admin\scripts\release-preflight.ts
 * @Description: 核对个人发布分支、工作区与 origin 引用
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */

import { spawnSync } from 'node:child_process'

/** 执行只读 Git 查询，并为连接失败保留简短提示。 */
export function readGit(
  args: string[],
  failure: string,
  cwd = process.cwd()
): string {
  const result = spawnSync('git', ['--no-optional-locks', ...args], {
    cwd,
    encoding: 'utf8',
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
    timeout: 20_000,
  })
  if (result.status !== 0) throw new Error(failure)
  return result.stdout.trimEnd()
}

/** 查询远端共享分支，发布个人分支时一并核对其祖先关系。 */
export function readOriginHeads(
  cwd: string,
  personal?: { source: string; local: string }
) {
  const sourceRef = personal ? `refs/heads/${personal.source}` : ''
  const devRef = 'refs/heads/dev'
  const mainRef = 'refs/heads/main'
  // 直接查询远端声明的分支头，保持本地引用和 Git index 无写入。
  const advertised = readGit(
    [
      'ls-remote',
      '--exit-code',
      '--refs',
      'origin',
      devRef,
      mainRef,
      ...(sourceRef ? [sourceRef] : []),
    ],
    '无法核实 origin 的发布分支，请检查远端连接和访问权限',
    cwd
  )
  const heads = new Map(
    advertised.split('\n').map(line => {
      const [sha, ref] = line.split('\t')
      return [ref, sha]
    })
  )
  const dev = heads.get(devRef)
  const main = heads.get(mainRef)
  if (!dev || !main) throw new Error('origin 缺少 dev 或 main 分支')

  const remoteSource = heads.get(sourceRef)
  if (personal && remoteSource && remoteSource !== personal.local) {
    readGit(
      ['merge-base', '--is-ancestor', remoteSource, personal.local],
      `本地分支与 origin/${personal.source} 的关系需核实，请拉取最新远端后重新预检`,
      cwd
    )
  }
  return { dev, main, remoteSource }
}

/** 核对待操作工作区，包含 Git 配置可能默认隐藏的未跟踪文件。 */
export function inspectWorktree(cwd = process.cwd()) {
  const root = readGit(
    ['rev-parse', '--show-toplevel'],
    '找不到 Git 工作区',
    cwd
  )
  const branch = readGit(['branch', '--show-current'], '无法确定当前分支', cwd)
  const status = readGit(
    ['status', '--short', '--branch', '--untracked-files=normal'],
    '无法检查工作区',
    cwd
  )
  if (status.includes('\n')) {
    throw new Error(`工作区有未提交的文件\n${status}`)
  }

  const worktrees = readGit(
    ['worktree', 'list', '--porcelain'],
    '无法检查工作区列表',
    cwd
  )
  const local = readGit(
    ['rev-parse', '--verify', 'HEAD^{commit}'],
    '当前分支没有提交',
    cwd
  )
  const upstream = branch
    ? readGit(
        ['for-each-ref', '--format=%(upstream:short)', `refs/heads/${branch}`],
        '无法检查当前分支上游',
        cwd
      )
    : ''
  return { root, branch, status, worktrees, local, upstream }
}

/** 验证当前发布源分支并打印各 worktree 和相关引用的快照。 */
export function preflight(args: string[]) {
  const [source] = args
  if (args.length !== 1 || !source) {
    throw new Error('用法：bun run release:preflight <明确授权的个人分支>')
  }
  if (['dev', 'main', 'sit'].includes(source)) {
    throw new Error(`共享分支 ${source} 不能作为发布源，请切换到个人分支`)
  }

  readGit(['check-ref-format', `refs/heads/${source}`], '个人分支名称无效')
  const { root, branch, status, worktrees, local, upstream } = inspectWorktree()
  if (branch !== source) {
    throw new Error(`请在个人分支 ${source} 所在的工作区执行预检`)
  }
  const { dev, main, remoteSource } = readOriginHeads(root, { source, local })
  console.log(
    [
      `工作区 ${root}`,
      status,
      worktrees.replaceAll('\n\n', '\n'),
      `本地 ${source} ${local}（上游 ${upstream || '未设置'}）`,
      `origin/${source} ${remoteSource ?? '未推送'}`,
      `origin/dev ${dev}`,
      `origin/main ${main}`,
      remoteSource === local
        ? '个人分支已与 origin 同步'
        : '个人分支有待推送的提交',
      `只读预检完成 · ${source} → dev → main · 流程见 docs/development.md`,
    ].join('\n')
  )
  return { root, source, local }
}

if (import.meta.main) {
  try {
    preflight(process.argv.slice(2))
  } catch (error) {
    console.error(error instanceof Error ? error.message : error)
    process.exitCode = 1
  }
}
