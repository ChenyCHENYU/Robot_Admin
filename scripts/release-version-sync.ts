/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-02
 * @FilePath: \\Robot_Admin\\scripts\\release-version-sync.ts
 * @Description: 将 main 上的 Release Please 版本记录合回 dev
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */
import { isDeepStrictEqual } from 'node:util'
import {
  inspectTarget,
  isAncestor,
  mergeSharedBranch,
  ref,
  refreshOrigin,
  syncLocalBranch,
} from './release-git.ts'
import {
  inspectWorktree,
  readGit,
  readOriginHeads,
} from './release-preflight.ts'

const manifestPath = '.github/workflows/release-please-manifest.json'
const versionFields = [
  ['package.json', 'version'],
  [manifestPath, '.'],
] as const
const releaseFiles = ['package.json', manifestPath, 'CHANGELOG.md']

/** 直接从提交读取发布记录，工作区文件不参与版本核对。 */
function readRecord(
  root: string,
  commit: string,
  path: string
): Record<string, unknown> {
  return JSON.parse(
    readGit(['show', `${commit}:${path}`], `无法读取 ${path}`, root)
  )
}

/** 核对应用版本与 Release Please 清单使用同一版本号。 */
function readVersion(root: string, commit: string): string {
  const { version } = readRecord(root, commit, 'package.json')
  if (
    typeof version !== 'string' ||
    !version ||
    version !== readRecord(root, commit, manifestPath)['.']
  ) {
    throw new Error(`${commit.slice(0, 8)} 的项目版本与发布清单不一致`)
  }
  return version
}

/** 发布记录允许更新，包脚本、依赖及其他文件须沿正向流程进入 dev。 */
function verifyVersionChanges(
  root: string,
  before: string,
  after: string
): string[] {
  const paths = readGit(
    ['diff', '--no-renames', '--name-only', '-z', before, after],
    '无法检查版本同步的文件范围',
    root
  )
    .split('\0')
    .filter(Boolean)
  const unrelated = paths.filter(path => !releaseFiles.includes(path))
  if (unrelated.length) {
    throw new Error(
      `发现发布记录以外的改动，已停止版本同步：${unrelated.join('、')}`
    )
  }
  if (paths.includes('CHANGELOG.md')) {
    readGit(
      ['cat-file', '-e', `${after}:CHANGELOG.md`],
      '发布记录缺少 CHANGELOG.md',
      root
    )
  }
  for (const [path, versionKey] of versionFields) {
    if (!paths.includes(path)) continue
    const original = readRecord(root, before, path)
    const updated = readRecord(root, after, path)
    delete original[versionKey]
    delete updated[versionKey]
    if (!isDeepStrictEqual(original, updated)) {
      throw new Error(`${path} 包含版本字段以外的改动，已停止版本同步`)
    }
  }
  return paths
}

/** 以最新 origin/dev 为基线回合已发布的版本并校验合并结果。 */
function syncVersion(checkOnly: boolean): void {
  const { root } = inspectWorktree()
  const { dev, main } = refreshOrigin(root)
  const oldVersion = readVersion(root, dev)
  const publishedVersion = readVersion(root, main)
  if (isAncestor(root, main, dev)) {
    if (!checkOnly) syncLocalBranch(root, 'dev', dev)
    console.log(`origin/dev 已包含 origin/main，当前版本 ${oldVersion}`)
    return
  }

  const base = readGit(
    ['merge-base', dev, main],
    '无法确认 dev 和 main 的共同基线',
    root
  )
  const paths = verifyVersionChanges(root, base, main)
  if (!paths.length && oldVersion === publishedVersion) {
    console.log(`没有待同步的发布记录，当前版本 ${oldVersion}`)
    return
  }

  inspectTarget(root, 'dev', dev)
  console.log(
    `origin/main → origin/dev · ${oldVersion} → ${publishedVersion} · ${paths.join('、')}`
  )
  if (checkOnly) return

  const merged = mergeSharedBranch(
    root,
    { target: 'dev', upstream: 'main', before: dev, incoming: main },
    candidate => {
      const latest = refreshOrigin(root)
      if (
        latest.dev !== dev ||
        latest.main !== main ||
        readVersion(root, candidate) !== publishedVersion
      ) {
        throw new Error('远端分支或待同步版本已变化，请重新检查')
      }
      verifyVersionChanges(root, dev, candidate)
    }
  )
  syncLocalBranch(root, 'dev', merged)
  const latest = readOriginHeads(root)
  if (
    latest.dev !== merged ||
    latest.main !== main ||
    ref(root, 'refs/heads/dev') !== merged ||
    !isAncestor(root, main, merged)
  ) {
    throw new Error('发布版本同步后的远端核对失败')
  }
  console.log(`版本同步完成 · dev ${publishedVersion} · ${merged}`)
}

try {
  const args = process.argv.slice(2)
  if (args.length === 1 && args[0] === '--help') {
    console.log(
      'bun run sync-deploy-branch          将 origin/main 的发布版本合回 origin/dev\nbun run sync-deploy-branch --check  拉取并核对待同步版本'
    )
  } else if (
    args.length === 0 ||
    (args.length === 1 && args[0] === '--check')
  ) {
    syncVersion(args.length === 1)
  } else {
    throw new Error('用法：bun run sync-deploy-branch [--check]')
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
}
