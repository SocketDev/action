import { spawnSync } from 'node:child_process'
import { generateKeyPairSync } from 'node:crypto'
import { fileURLToPath } from 'node:url'

import { expect, it } from 'vitest'

const script = fileURLToPath(
  new URL('../../../scripts/ci/mint-release-token.mjs', import.meta.url),
)

it('mints a signed token scoped to contents of the release repository', () => {
  const { privateKey, publicKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048,
  })
  const mock = `
    import assert from 'node:assert/strict';
    import { verify } from 'node:crypto';
    let requests = 0;
    globalThis.fetch = async (url, options) => {
      const [header, claims, signature] = options.headers.authorization.slice(7).split('.');
      assert(verify('RSA-SHA256', Buffer.from(header + '.' + claims), process.env.FIXTURE_PUBLIC_KEY, Buffer.from(signature, 'base64url')));
      assert.equal(JSON.parse(Buffer.from(claims, 'base64url')).iss, 'fixture-client-id');
      if (requests++ === 0) {
        assert.equal(url, 'https://api.github.com/repos/SocketDev/action/installation');
        assert.equal(options.method, 'GET');
        return Response.json({ id: 42 });
      }
      assert.equal(url, 'https://api.github.com/app/installations/42/access_tokens');
      assert.deepEqual(JSON.parse(options.body), { repositories: ['action'], permissions: { contents: 'write' } });
      return Response.json({ token: 'fixture-installation-token' });
    };
  `
  const preload = `data:text/javascript;base64,${Buffer.from(mock).toString('base64')}`
  const result = spawnSync(process.execPath, ['--import', preload, script], {
    encoding: 'utf8',
    env: {
      ...process.env,
      APP_PRIVATE_KEY: privateKey.export({
        format: 'pem',
        type: 'pkcs8',
      }) as string,
      CLIENT_ID: 'fixture-client-id',
      FIXTURE_PUBLIC_KEY: publicKey.export({
        format: 'pem',
        type: 'spki',
      }) as string,
      GITHUB_REPOSITORY: 'SocketDev/action',
    },
  })

  expect(result.status, result.stderr).toBe(0)
  expect(result.stdout).toBe('fixture-installation-token')
})
