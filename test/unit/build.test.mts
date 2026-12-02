/**
 * @file Tests the action build command and its structured entry contract.
 */

import { rm } from 'node:fs/promises'
import { build } from 'rolldown'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { actionBundles } from '../../.config/rolldown.config.mts'
import { main, runCli } from '../../scripts/build.mts'
import { ACTION_DIST_DIR } from '../../scripts/paths.mts'

vi.mock(import('node:fs/promises'), async original => ({
  ...(await original()),
  rm: vi.fn(),
}))
vi.mock(import('rolldown'), async original => ({
  ...(await original()),
  build: vi.fn(),
}))

beforeEach(() => {
  vi.mocked(rm).mockReset()
  vi.mocked(build).mockReset()
  vi.spyOn(console, 'log').mockImplementation(() => undefined)
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('action build command', () => {
  it.each(['--help', '--describe'])(
    'answers %s without deleting or building artifacts',
    async flag => {
      await expect(runCli([flag])).resolves.toBe(0)
      expect(console.log).toHaveBeenCalledOnce()
      expect(rm).not.toHaveBeenCalled()
      expect(build).not.toHaveBeenCalled()
    },
  )

  it('cleans once before building both configured outputs in order', async () => {
    await main()
    expect(rm).toHaveBeenCalledExactlyOnceWith(ACTION_DIST_DIR, {
      recursive: true,
      force: true,
    })
    expect(build).toHaveBeenCalledTimes(actionBundles.length)
    for (const [index, bundle] of actionBundles.entries()) {
      expect(build).toHaveBeenNthCalledWith(index + 1, bundle.config)
    }
    expect(vi.mocked(rm).mock.invocationCallOrder[0]).toBeLessThan(
      vi.mocked(build).mock.invocationCallOrder[0]!,
    )
  })

  it('stops before the second output when the first build rejects', async () => {
    const failure = new Error('Example bundler failure')
    vi.mocked(build).mockRejectedValueOnce(failure)
    await expect(main()).rejects.toBe(failure)
    expect(build).toHaveBeenCalledOnce()
  })

  it('returns a JSON success result after completing the build', async () => {
    await expect(runCli(['--json'])).resolves.toBe(0)
    expect(build).toHaveBeenCalledTimes(actionBundles.length)
    expect(console.log).toHaveBeenCalledWith(
      JSON.stringify({ ok: true, exitCode: 0 }),
    )
  })

  it('returns a JSON failure result when cleanup rejects', async () => {
    const failure = new Error('Example cleanup failure')
    vi.mocked(rm).mockRejectedValueOnce(failure)
    await expect(runCli(['--json'])).resolves.toBe(1)
    expect(build).not.toHaveBeenCalled()
    expect(console.log).toHaveBeenCalledOnce()
    const output: unknown = JSON.parse(
      String(vi.mocked(console.log).mock.calls[0]?.[0]),
    )
    expect(output).toEqual({
      ok: false,
      exitCode: 1,
      error: expect.any(String),
    })
  })
})
