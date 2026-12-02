import { runArtifactUploadAction } from '../../../scripts/ci/action-artifact.mjs'

try {
  await runArtifactUploadAction()
} catch (error) {
  console.error(
    `::error::${error instanceof Error ? error.message : String(error)}`,
  )
  process.exitCode = 1
}
