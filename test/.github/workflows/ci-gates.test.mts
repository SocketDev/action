import { execFileSync } from 'node:child_process'
import { mkdtemp, mkdir, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

import { expect, it } from 'vitest'
import { parse } from 'yaml'

interface Workflow {
  jobs: Record<
    string,
    { steps: Array<{ name?: string; run?: string; uses?: string }> }
  >
}

const source = new URL(
  '../../../.github/workflows/ci-gates.yml',
  import.meta.url,
)

function git(cwd: string, ...args: string[]): string {
  return execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim()
}

it('checks out the CI event SHA without persisting credentials or fetching tags', async () => {
  const { jobs } = parse(await readFile(source, 'utf8')) as Workflow
  const check = jobs['check'].steps.find(step => step.name === 'Checkout')
  const test = jobs['test'].steps.find(step => step.name === 'Checkout')
  expect(check?.run).toBeTruthy()
  expect(test?.run).toBe(check?.run)

  const root = await mkdtemp(path.join(tmpdir(), 'action-git-test-'))
  try {
    const remote = path.join(root, 'fixture.git')
    const checkout = path.join(root, 'checkout')
    await mkdir(remote)
    await mkdir(checkout)
    git(remote, 'init', '-q', '-b', 'main')
    git(remote, 'config', 'user.name', 'CI fixture')
    git(remote, 'config', 'user.email', 'fixture@example.invalid')
    git(remote, 'config', 'commit.gpgsign', 'false')
    git(remote, 'commit', '--allow-empty', '-qm', 'tagged revision')
    git(remote, 'tag', 'v1.0.0')
    git(remote, 'commit', '--allow-empty', '-qm', 'event revision')
    const sha = git(remote, 'rev-parse', 'HEAD')

    const bash =
      process.platform === 'win32'
        ? path.join(
            process.env['ProgramFiles'] ?? 'C:\\Program Files',
            'Git',
            'bin',
            'bash.exe',
          )
        : 'bash'
    execFileSync(bash, ['-c', check!.run!], {
      cwd: checkout,
      env: {
        ...process.env,
        CHECKOUT_TOKEN: 'fixture-token',
        GITHUB_SERVER_URL: pathToFileURL(root).href,
        GITHUB_REPOSITORY: 'fixture',
        GITHUB_SHA: sha,
      },
      stdio: 'pipe',
    })

    expect(git(checkout, 'rev-parse', 'HEAD')).toBe(sha)
    expect(git(checkout, 'rev-list', '--count', 'HEAD')).toBe('1')
    expect(git(checkout, 'tag', '-l')).toBe('')
    expect(
      await readFile(path.join(checkout, '.git', 'config'), 'utf8'),
    ).not.toMatch(/extraheader|fixture-token/iu)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
