import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';

process.env.NODE_ENV = 'test';
const { app, setRecommendationCatalogForTests } = await import('../src/server.js');
const server: Server = app.listen(0, '127.0.0.1');
await new Promise<void>(resolve => server.once('listening', resolve));
const endpoint = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

after(async () => {
  await new Promise<void>(resolve => server.close(() => resolve()));
});

test('health endpoint returns a clear service status', async () => {
  const response = await fetch(`${endpoint}/api/health`);
  assert.equal(response.status, 200);
  const payload = await response.json() as { success:boolean; data:{ status:string; supabaseConfigured:boolean } };
  assert.equal(payload.success, true);
  assert.equal(payload.data.status, 'ok');
  assert.equal(typeof payload.data.supabaseConfigured, 'boolean');
});

test('deployed Vercel origin is allowed by CORS', async () => {
  const response = await fetch(`${endpoint}/api/health`, {
    headers: { Origin: 'https://kisan-sahayak-ai-two.vercel.app' },
  });
  assert.equal(response.headers.get('access-control-allow-origin'), 'https://kisan-sahayak-ai-two.vercel.app');
});

test('any deployed Vercel domain is allowed by CORS', async () => {
  const response = await fetch(`${endpoint}/api/health`, {
    headers: { Origin: 'https://kisansahayak-ai.vercel.app' },
  });
  assert.equal(response.headers.get('access-control-allow-origin'), 'https://kisansahayak-ai.vercel.app');
});

test('preview Vercel domains are allowed by CORS', async () => {
  const response = await fetch(`${endpoint}/api/health`, {
    headers: { Origin: 'https://kisan-sahayak-ai-git-main-unnathi056.vercel.app' },
  });
  assert.equal(response.headers.get('access-control-allow-origin'), 'https://kisan-sahayak-ai-git-main-unnathi056.vercel.app');
});

test('preflight requests from deployed Vercel origin are allowed', async () => {
  const response = await fetch(`${endpoint}/api/me/profile`, {
    method: 'OPTIONS',
    headers: {
      Origin: 'https://kisan-sahayak-ai-two.vercel.app',
      'Access-Control-Request-Method': 'GET',
      'Access-Control-Request-Headers': 'authorization,content-type',
    },
  });
  assert.equal(response.status, 204);
  assert.equal(response.headers.get('access-control-allow-origin'), 'https://kisan-sahayak-ai-two.vercel.app');
});

test('unexpected async route errors return a JSON 500 response', async () => {
  const brokenScheme = new Proxy({} as import('../src/types.js').Scheme, {
    get() {
      throw new Error('test route failure');
    },
  });
  setRecommendationCatalogForTests([brokenScheme]);
  try {
    const response = await fetch(`${endpoint}/api/schemes`);
    assert.equal(response.status, 500);
    assert.match(response.headers.get('content-type') || '', /application\/json/);
    assert.deepEqual(await response.json(), {
      success: false,
      error: 'An unexpected server error occurred.',
    });
  } finally {
    setRecommendationCatalogForTests(null);
  }
});
