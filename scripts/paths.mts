/**
 * @file Paths owned by this repository.
 */

import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const REPO_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
)

/**
 * The committed bundle. A consumer resolves `SocketDev/action@<tag>` straight
 * from the git tree, so these are the exact bytes a workflow runner executes —
 * `action.yml` names `main.js` and `post.js` inside this directory. Written by
 * `scripts/build.mts`, never hand-edited.
 */
export const ACTION_DIST_DIR = path.join(REPO_ROOT, 'dist')

/**
 * The action sources `ACTION_DIST_DIR` is built from.
 */
export const ACTION_SRC_DIR = path.join(REPO_ROOT, 'src')
