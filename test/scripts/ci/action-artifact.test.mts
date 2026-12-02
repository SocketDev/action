import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { uploadArtifact } from '../../../scripts/ci/action-artifact.mjs'

const filename = 'main.js'
const name = 'expected-dist'
let directory: string

beforeEach(async () => {
  directory = await mkdtemp(path.join(tmpdir(), 'action-artifact-test-'))
})

afterEach(async () => {
  await rm(directory, { recursive: true, force: true })
})

describe('inlined artifact service', () => {
  it('creates, uploads, and finalizes a scoped artifact', async () => {
    const source = path.join(directory, 'input')
    await mkdir(source)
    await writeFile(path.join(source, filename), '{}')
    const claims = Buffer.from(
      JSON.stringify({ scp: 'Actions.Results:fixture-run:fixture-job' }),
    ).toString('base64url')
    const token = `head.${claims}.signature`
    const requests: string[] = []

    const uploaded = await uploadArtifact(
      {
        directory: source,
        name,
        env: {
          ACTIONS_RUNTIME_TOKEN: token,
          ACTIONS_RESULTS_URL: 'https://results.example.invalid',
          RUNNER_TEMP: directory,
        },
      },
      {
        execFile: async (_command: string, args: string[]) => {
          const archive = args.find(arg => arg.endsWith('.zip'))
          expect(archive).toBeDefined()
          await writeFile(archive!, 'zip fixture')
        },
        fetch: async (
          url: URL,
          options: {
            method: string
            headers: Record<string, string>
            body: string
          },
        ) => {
          requests.push(options.method)
          if (url.pathname.endsWith('/CreateArtifact')) {
            expect(options.headers['authorization']).toBe(`Bearer ${token}`)
            expect(JSON.parse(options.body)).toMatchObject({
              workflow_run_backend_id: 'fixture-run',
              workflow_job_run_backend_id: 'fixture-job',
              name,
            })
            return Response.json({
              ok: true,
              signed_upload_url: 'https://blob.example.invalid/upload',
            })
          }
          if (options.method === 'PUT') {
            expect(url.hostname).toBe('blob.example.invalid')
            expect(options.headers['authorization']).toBeUndefined()
            for await (const _chunk of options.body) {
              /* Drain the upload. */
            }
            return new Response(null, { status: 201 })
          }
          expect(url.pathname).toMatch(/\/FinalizeArtifact$/)
          expect(JSON.parse(options.body)).toMatchObject({
            name,
            size: '11',
            hash: expect.stringMatching(/^sha256:[a-f0-9]{64}$/),
          })
          return Response.json({ ok: true, artifact_id: '321' })
        },
      },
    )

    expect(requests).toEqual(['POST', 'PUT', 'POST'])
    expect(uploaded.artifactId).toBe('321')
  })
})
