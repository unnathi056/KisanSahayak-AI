import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';

process.env.NODE_ENV = 'test';
const { app, setRecommendationCatalogForTests } = await import('../src/server.js');
const originalFetch = globalThis.fetch;
const originalAbortSignalTimeout = AbortSignal.timeout;
const abortSignalTimeoutDescriptor = Object.getOwnPropertyDescriptor(AbortSignal, 'timeout');
const originalApiKey = process.env.GEMINI_API_KEY;
let server: Server;
let endpoint = '';
let geminiFetch: typeof fetch;
let geminiCallCount = 0;
const timeoutValues: number[] = [];

before(async () => {
  process.env.GEMINI_API_KEY = 'test-gemini-key';
  setRecommendationCatalogForTests([]);
  Object.defineProperty(AbortSignal, 'timeout', {
    configurable: true,
    value: (milliseconds: number) => {
      timeoutValues.push(milliseconds);
      return originalAbortSignalTimeout.call(AbortSignal, milliseconds);
    },
  });
  server = app.listen(0, '127.0.0.1');
  await new Promise<void>(resolve => server.once('listening', resolve));
  endpoint = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (url.startsWith(endpoint)) return originalFetch(input, init);
    geminiCallCount += 1;
    return geminiFetch(input, init);
  }) as typeof fetch;
});

after(async () => {
  globalThis.fetch = originalFetch;
  if (abortSignalTimeoutDescriptor) Object.defineProperty(AbortSignal, 'timeout', abortSignalTimeoutDescriptor);
  setRecommendationCatalogForTests(null);
  if (originalApiKey === undefined) delete process.env.GEMINI_API_KEY;
  else process.env.GEMINI_API_KEY = originalApiKey;
  if (server) await new Promise<void>(resolve => server.close(() => resolve()));
});

async function postChat(): Promise<{ response: Response; body: { success: boolean; data?: { answer: string }; error?: string } }> {
  const response = await fetch(`${endpoint}/api/ai/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: 'What is this scheme?', language: 'en' }),
  });
  return { response, body: await response.json() as { success: boolean; data?: { answer: string }; error?: string } };
}

function resetGeminiMock(mock: typeof fetch): void {
  geminiFetch = mock;
  geminiCallCount = 0;
  timeoutValues.length = 0;
}

test('Gemini retries a timed-out attempt within the per-attempt limit', async () => {
  const originalDateNow = Date.now;
  let currentTime = originalDateNow();
  Date.now = () => currentTime;
  resetGeminiMock(async () => {
    if (geminiCallCount === 1) {
      currentTime += 40_000;
      const timeout = new Error('request timed out');
      timeout.name = 'TimeoutError';
      throw timeout;
    }
    return new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ text: 'Scheme guidance.' }] }, finishReason: 'STOP' }],
    }), { status: 200 });
  });

  try {
    const { response, body } = await postChat();
    assert.equal(response.status, 200);
    assert.equal(body.data?.answer, 'Scheme guidance.');
    assert.equal(geminiCallCount, 2);
    assert.deepEqual(timeoutValues, [20_000, 5_000]);
  } finally {
    Date.now = originalDateNow;
  }
});

test('Gemini retries an unavailable response once and preserves the API error shape', async () => {
  resetGeminiMock(async () => new Response(JSON.stringify({
    error: { status: 'UNAVAILABLE', message: 'Temporarily unavailable' },
  }), { status: 503 }));

  const { response, body } = await postChat();
  assert.equal(response.status, 503);
  assert.equal(body.success, false);
  assert.match(body.error || '', /AI is busy/);
  assert.equal(geminiCallCount, 2);
});

test('Gemini does not retry rate-limited or other client-error responses', async () => {
  for (const status of [429, 400]) {
    resetGeminiMock(async () => new Response(JSON.stringify({
      error: { message: 'Request rejected' },
    }), { status }));

    const { response, body } = await postChat();
    assert.equal(response.status, 503);
    assert.equal(body.success, false);
    assert.equal(geminiCallCount, 1);
  }
});
