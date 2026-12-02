/*
 * @file Build runner: bundles `src/main.js` and `src/post.js` into the
 *   committed `dist/` with rolldown.
 *
 *   `dist/` is the artifact a consumer executes — the runner checks this repo
 *   out at a tag and runs `dist/main.js` / `dist/post.js` directly — so the
 *   output of this script has to be committed in the same change as any `src/`
 *   edit. The distribution check rebuilds and compares both files.
 *
 *   The rolldown input/output/externals live in
 *   `.config/rolldown.config.mts`; this runner just clears `dist/` and
 *   walks the bundles in order.
 */

import { rm } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { build } from 'rolldown'

import { actionBundles } from '../.config/rolldown.config.mts'
import { ACTION_DIST_DIR } from './paths.mts'

export const SCRIPT_META = {
  describe: 'Build the committed GitHub Action bundles.',
  help: 'Usage: node scripts/build.mts [--help|--describe|--json]',
}

export async function main(options: { quiet?: boolean } = {}): Promise<void> {
  await rm(ACTION_DIST_DIR, { recursive: true, force: true })

  // Sequential on purpose: every bundle writes into the same `dist/` dir.
  for (const bundle of actionBundles) {
    if (!options.quiet)
      console.log(`→ bundling ${bundle.outputFile} (rolldown)`)
    await build(bundle.config)
  }

  if (!options.quiet) console.log('build complete')
}

export async function runCli(args: string[]): Promise<number> {
  const json = args.includes('--json')
  try {
    if (args.includes('--help')) {
      console.log(SCRIPT_META.help)
      return 0
    }
    if (args.includes('--describe')) {
      console.log(SCRIPT_META.describe)
      return 0
    }
    await main({ quiet: json })
    if (json) console.log(JSON.stringify({ ok: true, exitCode: 0 }))
    return 0
  } catch (error) {
    if (json) {
      console.log(
        JSON.stringify({
          ok: false,
          exitCode: 1,
          error: error instanceof Error ? error.message : String(error),
        }),
      )
    } else {
      console.error(error)
    }
    return 1
  }
}

if (
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  process.exitCode = await runCli(process.argv.slice(2))
}
