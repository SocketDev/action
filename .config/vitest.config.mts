import { fileURLToPath } from 'node:url'

import type { ViteUserConfig } from 'vitest/config'

export default {
  root: fileURLToPath(new URL('../', import.meta.url)),
  test: {
    include: ['test/**/*.test.mts', 'test/.github/workflows/*.test.mts'],
  },
} satisfies ViteUserConfig
