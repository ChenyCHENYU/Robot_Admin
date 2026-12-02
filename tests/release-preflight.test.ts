/*
 * @Author: ChenYu ycyplus@gmail.com
 * @Date: 2026-12-01
 * @FilePath: \Robot_Admin\tests\release-preflight.test.ts
 * @Description: 使用独立 Git 仓库验证发布预检、远端校验及只读边界
 * Copyright (c) 2026 by CHENY, All Rights Reserved 😎.
 */

import { afterEach, beforeEach, expect, test } from 'bun:test'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const script = fileURLToPath(
  new URL('../scripts/release-preflight.ts', import.meta.url)
)
const deployScript = fileURLToPath(
  new URL('../scripts/release-sync.ts', import.meta.url)
)
const versionSyncScript = fileURLToPath(
  new URL('../scripts/release-version-sync.ts', import.meta.url)
)
const releaseManifest = '.github/workflows/release-please-manifest.json'
const source = 'fix/personal'
let root: string
let local: string
let origin: string
let env: NodeJS.ProcessEnv

/** 在测试专用仓库执行 Git，确保 fixture 准备失败能立即定位。 */
function git(cwd: string, ...args: string[]): string {
  const result = Bun.spawnSync(['git', ...args], { cwd, env })
  if (result.exitCode !== 0) throw new Error(result.stderr.toString())
  return result.stdout.toString().trim()
}

/** 在 fixture 工作区执行与发布入口相同的预检。 */
function preflight(...args: string[]) {
  return Bun.spawnSync([process.execPath, script, ...args], { cwd: local, env })
}

/** 通过正式发布入口验证本地和远端的 Git 状态。 */
function deploy(...args: string[]) {
  return Bun.spawnSync([process.execPath, deployScript, ...args], {
    cwd: local,
    env,
  })
}

/** 以真实发布文件模拟 Release Please 的版本 PR。 */
function writeRelease(version: string) {
  writeFileSync(
    join(local, 'package.json'),
    JSON.stringify({ name: 'fixture', version }) + '\n'
  )
  writeFileSync(
    join(local, releaseManifest),
    JSON.stringify({ '.': version }) + '\n'
  )
  writeFileSync(join(local, 'CHANGELOG.md'), `# ${version}\n`)
}

/** 对 fixture 的远端执行版本回同步。 */
function syncVersion(...args: string[]) {
  return Bun.spawnSync([process.execPath, versionSyncScript, ...args], {
    cwd: local,
    env,
  })
}

/** 在真实终端里等待提示后输入，避免预先写入的答复被前一轮读取。 */
async function interactiveDeploy(
  ...inputs: { prompt: string; answer: string; beforeAnswer?: () => void }[]
) {
  const decoder = new TextDecoder()
  let output = ''
  const child = Bun.spawn([process.execPath, deployScript], {
    cwd: local,
    env,
    timeout: 10_000,
    terminal: {
      /** 收到当前问题后才发送对应答复。 */
      data(terminal, chunk) {
        output += decoder.decode(chunk, { stream: true })
        const next = inputs[0]
        if (next && output.includes(next.prompt)) {
          inputs.shift()
          next.beforeAnswer?.()
          terminal.write(`${next.answer}\r`)
        }
      },
    },
  })
  try {
    const exitCode = await child.exited
    return { exitCode, output }
  } finally {
    child.terminal?.close()
  }
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'robot-release-preflight-'))
  local = join(root, 'workspace')
  origin = join(root, 'origin.git')
  mkdirSync(local)
  mkdirSync(origin)
  const config = join(root, 'gitconfig')
  writeFileSync(
    config,
    '[user]\n\tname = Robot Admin Test\n\temail = test@example.com\n'
  )
  env = { ...process.env, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: config }
  delete env.GIT_DIR
  delete env.GIT_WORK_TREE
  delete env.GIT_COMMON_DIR
  delete env.GIT_INDEX_FILE

  git(local, 'init', '--quiet', '--initial-branch=dev')
  git(origin, 'init', '--quiet', '--bare')
  mkdirSync(join(local, '.github', 'workflows'), { recursive: true })
  writeRelease('1.0.0')
  git(local, 'add', 'package.json', releaseManifest, 'CHANGELOG.md')
  git(local, 'commit', '--quiet', '-m', 'Fixture')
  git(local, 'branch', 'main')
  git(local, 'switch', '--quiet', '-c', source)
  git(local, 'remote', 'add', 'origin', origin)
  git(local, 'push', '--quiet', 'origin', 'dev', 'main')
})

afterEach(() => rmSync(root, { recursive: true, force: true }))

test('预检查询 origin 分支并保持本地及远端引用不变', () => {
  const beforeLocal = git(local, 'show-ref')
  const beforeRemote = git(origin, 'show-ref')
  const unpushed = preflight(source)
  expect(unpushed.exitCode).toBe(0)
  expect(unpushed.stdout.toString()).toContain(`origin/${source} 未推送`)
  expect(git(local, 'show-ref')).toBe(beforeLocal)
  expect(git(local, 'branch', '--show-current')).toBe(source)
  expect(git(origin, 'show-ref')).toBe(beforeRemote)

  git(local, 'push', '--quiet', '-u', 'origin', source)
  const pushed = preflight(source)
  expect(pushed.exitCode).toBe(0)
  expect(pushed.stdout.toString()).toContain('个人分支已与 origin 同步')
  expect(pushed.stdout.toString()).toContain(
    `origin/main ${git(origin, 'rev-parse', 'refs/heads/main')}`
  )
})

test('要求明确的当前个人分支，并检测被 Git 默认配置隐藏的未跟踪文件', () => {
  expect(preflight().exitCode).toBe(1)
  expect(preflight('dev').exitCode).toBe(1)
  const wrongBranch = preflight('fix/another')
  expect(wrongBranch.exitCode).toBe(1)
  expect(wrongBranch.stderr.toString()).toContain('所在的工作区')

  git(local, 'config', 'status.showUntrackedFiles', 'no')
  writeFileSync(join(local, 'dirty.txt'), '未提交')
  const dirty = preflight(source)
  expect(dirty.exitCode).toBe(1)
  expect(dirty.stderr.toString()).toContain('?? dirty.txt')
})

test('拒绝远端分支不可核实或个人源分支落后', () => {
  git(local, 'push', '--quiet', '-u', 'origin', source)
  git(local, 'switch', '--quiet', '-c', 'fixture-update')
  git(local, 'commit', '--quiet', '--allow-empty', '-m', 'New remote tip')
  git(local, 'push', '--quiet', 'origin', `HEAD:refs/heads/${source}`)
  git(local, 'switch', '--quiet', source)
  const behind = preflight(source)
  expect(behind.exitCode).toBe(1)
  expect(behind.stderr.toString()).toContain(
    `本地分支与 origin/${source} 的关系需核实`
  )

  git(local, 'remote', 'set-url', 'origin', join(root, 'inaccessible.git'))
  const unavailable = preflight(source)
  expect(unavailable.exitCode).toBe(1)
  expect(unavailable.stderr.toString()).toContain('无法核实 origin 的发布分支')
})

test('deploy 显式预检只读，同步生成两次合并，重复执行保留既有历史和功能分支', () => {
  writeFileSync(join(local, 'feature.txt'), '发布变更')
  git(local, 'add', 'feature.txt')
  git(local, 'commit', '--quiet', '-m', 'Feature')
  const feature = git(local, 'rev-parse', 'HEAD')
  const before = git(origin, 'show-ref')
  const baseDev = git(origin, 'rev-parse', 'dev')
  const baseMain = git(origin, 'rev-parse', 'main')
  const noArgs = deploy()
  expect(noArgs.exitCode).toBe(1)
  expect(noArgs.stderr.toString()).toContain('非交互环境请使用')
  expect(deploy(source).exitCode).toBe(0)
  expect(git(origin, 'show-ref')).toBe(before)
  expect(deploy('--help').stdout.toString()).toContain('--sync')

  const synced = deploy(source, '--sync')
  expect(synced.stderr.toString()).not.toContain('已停止同步')
  expect(synced.exitCode).toBe(0)
  const dev = git(origin, 'rev-parse', 'dev')
  const main = git(origin, 'rev-parse', 'main')
  expect(git(origin, 'rev-parse', source)).toBe(feature)
  expect(git(origin, 'log', '-1', '--format=%P', 'dev')).toBe(
    `${baseDev} ${feature}`
  )
  expect(git(origin, 'log', '-1', '--format=%P', 'main')).toBe(
    `${baseMain} ${dev}`
  )
  expect(git(origin, 'log', '-1', '--format=%s', 'dev')).toBe(
    `Merge branch '${source}' into 'dev'`
  )
  expect(git(origin, 'log', '-1', '--format=%s', 'main')).toBe(
    "Merge branch 'dev' into 'main'"
  )
  expect(git(local, 'rev-parse', 'dev')).toBe(dev)
  expect(git(local, 'rev-parse', 'main')).toBe(main)
  expect(git(local, 'branch', '--show-current')).toBe(source)
  expect(git(local, 'rev-parse', '--abbrev-ref', '@{upstream}')).toBe(
    `origin/${source}`
  )
  expect(git(local, 'status', '--porcelain')).toBe('')
  const after = git(origin, 'show-ref')
  expect(deploy(source, '--sync').exitCode).toBe(0)
  expect(git(origin, 'show-ref')).toBe(after)
})

test.skipIf(process.platform === 'win32')(
  '交互 deploy 识别当前分支，默认取消，确认后同步已推送的提交',
  async () => {
    git(local, 'commit', '--quiet', '--allow-empty', '-m', 'Feature')
    git(local, 'push', '--quiet', '-u', 'origin', source)
    const before = git(origin, 'show-ref')
    const localBefore = git(local, 'show-ref')
    const current = git(local, 'rev-parse', 'HEAD')
    const prompt = `确认同步到 origin（${source} → dev → main）？`
    const declined = await interactiveDeploy({ prompt, answer: '' })
    expect(declined).toMatchObject({ exitCode: 0 })
    expect(declined.output).toContain('已取消同步')
    expect(git(origin, 'show-ref')).toBe(before)
    expect(git(local, 'show-ref')).toBe(localBefore)

    const accepted = await interactiveDeploy(
      { prompt, answer: 'y' },
      { prompt: `删除本地功能分支 ${source}？`, answer: '' }
    )
    expect(accepted).toMatchObject({ exitCode: 0 })
    expect(accepted.output).toContain('同步完成')
    expect(git(origin, 'rev-parse', source)).toBe(current)
    expect(git(origin, 'rev-parse', 'dev^2')).toBe(current)
    expect(git(origin, 'rev-parse', 'main^2')).toBe(
      git(origin, 'rev-parse', 'dev')
    )
    expect(git(local, 'branch', '--show-current')).toBe(source)
  },
  20_000
)

test.skipIf(process.platform === 'win32')(
  '等待确认时切换了当前分支，拒绝继续同步',
  async () => {
    const before = git(origin, 'show-ref')
    const result = await interactiveDeploy({
      prompt: `确认同步到 origin（${source} → dev → main）？`,
      answer: 'y',
      beforeAnswer: () => git(local, 'switch', '--quiet', '-c', 'fix/other'),
    })
    expect(result.exitCode).toBe(1)
    expect(result.output).toContain('确认期间个人分支或提交已变化')
    expect(git(origin, 'show-ref')).toBe(before)
    expect(git(local, 'branch', '--show-current')).toBe('fix/other')
  }
)

test.skipIf(process.platform === 'win32')(
  '交互 deploy 在共享分支和游离 HEAD 上停止',
  async () => {
    const before = git(origin, 'show-ref')
    git(local, 'switch', '--quiet', 'dev')
    const protectedBranch = await interactiveDeploy()
    expect(protectedBranch.exitCode).toBe(1)
    expect(protectedBranch.output).toContain('共享分支 dev 不能作为发布源')
    git(local, 'switch', '--quiet', '--detach')
    const detached = await interactiveDeploy()
    expect(detached.exitCode).toBe(1)
    expect(detached.output).toContain('当前处于游离 HEAD')
    expect(git(origin, 'show-ref')).toBe(before)
  }
)

test('其他工作区占用共享分支时，在推送个人分支前停止', () => {
  const busy = join(root, 'busy')
  git(local, 'worktree', 'add', busy, 'main')
  const before = git(origin, 'show-ref')
  const rejected = deploy(source, '--sync')
  expect(rejected.exitCode).toBe(1)
  expect(rejected.stderr.toString()).toContain('main 正在其他工作区使用')
  expect(git(origin, 'show-ref')).toBe(before)
  expect(git(busy, 'branch', '--show-current')).toBe('main')
})

test('遇到冲突时保全个人工作区和两个共享分支', () => {
  git(local, 'switch', '--quiet', 'dev')
  writeFileSync(join(local, 'conflict.txt'), 'dev')
  git(local, 'add', 'conflict.txt')
  git(local, 'commit', '--quiet', '-m', 'Dev change')
  git(local, 'push', '--quiet', 'origin', 'dev')
  git(local, 'switch', '--quiet', source)
  writeFileSync(join(local, 'conflict.txt'), 'feature')
  git(local, 'add', 'conflict.txt')
  git(local, 'commit', '--quiet', '-m', 'Feature change')
  const dev = git(origin, 'rev-parse', 'dev')
  const main = git(origin, 'rev-parse', 'main')
  const worktrees = git(local, 'worktree', 'list', '--porcelain')

  const rejected = deploy(source, '--sync')
  expect(rejected.exitCode).toBe(1)
  expect(rejected.stderr.toString()).toContain('Git merge 失败')
  expect(git(origin, 'rev-parse', 'dev')).toBe(dev)
  expect(git(origin, 'rev-parse', 'main')).toBe(main)
  expect(git(local, 'worktree', 'list', '--porcelain')).toBe(worktrees)
  expect(git(local, 'status', '--porcelain')).toBe('')
})

test('发布版本可预览和回合到 dev，保留 dev 独有的提交并支持重复执行', () => {
  git(local, 'switch', '--quiet', 'dev')
  writeFileSync(join(local, 'feature.txt'), 'dev 正在开发的功能')
  git(local, 'add', 'feature.txt')
  git(local, 'commit', '--quiet', '-m', 'Dev feature')
  git(local, 'push', '--quiet', 'origin', 'dev')
  const beforeDev = git(origin, 'rev-parse', 'dev')

  git(local, 'switch', '--quiet', 'main')
  writeRelease('1.1.0')
  git(local, 'commit', '--quiet', '-am', 'chore(main): release 1.1.0')
  git(local, 'push', '--quiet', 'origin', 'main')
  const main = git(origin, 'rev-parse', 'main')
  git(local, 'switch', '--quiet', 'dev')

  const preview = syncVersion('--check')
  expect(preview.exitCode).toBe(0)
  expect(preview.stdout.toString()).toContain('1.0.0 → 1.1.0')
  expect(git(origin, 'rev-parse', 'dev')).toBe(beforeDev)
  expect(git(local, 'rev-parse', 'dev')).toBe(beforeDev)

  const result = syncVersion()
  expect(result.exitCode).toBe(0)
  expect(result.stdout.toString()).toContain('版本同步完成')
  const dev = git(origin, 'rev-parse', 'dev')
  expect(git(origin, 'log', '-1', '--format=%P', 'dev')).toBe(
    `${beforeDev} ${main}`
  )
  expect(git(origin, 'log', '-1', '--format=%s', 'dev')).toBe(
    "Merge branch 'main' into 'dev'"
  )
  expect(git(origin, 'show', 'dev:package.json')).toBe(
    git(origin, 'show', 'main:package.json')
  )
  expect(git(origin, 'show', 'dev:feature.txt')).toBe('dev 正在开发的功能')
  expect(git(origin, 'rev-parse', 'main')).toBe(main)
  expect(git(local, 'branch', '--show-current')).toBe('dev')
  expect(git(local, 'rev-parse', 'dev')).toBe(dev)
  expect(git(local, 'status', '--porcelain')).toBe('')
  expect(syncVersion().exitCode).toBe(0)
  expect(git(origin, 'rev-parse', 'dev')).toBe(dev)
})

test('版本回同步拒绝混入的业务文件和包脚本变更', () => {
  git(local, 'switch', '--quiet', 'main')
  writeRelease('1.1.0')
  writeFileSync(
    join(local, 'package.json'),
    JSON.stringify({
      name: 'fixture',
      version: '1.1.0',
      scripts: { build: 'echo new-build' },
    }) + '\n'
  )
  git(local, 'commit', '--quiet', '-am', 'Mixed package update')
  git(local, 'push', '--quiet', 'origin', 'main')
  const dev = git(origin, 'rev-parse', 'dev')
  const packageChange = syncVersion()
  expect(packageChange.exitCode).toBe(1)
  expect(packageChange.stderr.toString()).toContain(
    'package.json 包含版本字段以外的改动'
  )

  writeRelease('1.1.0')
  writeFileSync(join(local, 'feature.txt'), 'main 上的业务功能')
  git(local, 'add', 'feature.txt', 'package.json')
  git(local, 'commit', '--quiet', '-m', 'Mixed feature update')
  git(local, 'push', '--quiet', 'origin', 'main')
  const featureChange = syncVersion()
  expect(featureChange.exitCode).toBe(1)
  expect(featureChange.stderr.toString()).toContain('发布记录以外的改动')
  expect(featureChange.stderr.toString()).toContain('feature.txt')
  expect(git(origin, 'rev-parse', 'dev')).toBe(dev)
  expect(git(local, 'branch', '--show-current')).toBe('main')
})
