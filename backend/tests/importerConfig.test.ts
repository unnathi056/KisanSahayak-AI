import test from 'node:test';
import assert from 'node:assert/strict';
import { getSchemeImportConfig, loadImporterDotenv, LOCAL_SUPABASE_URL } from '../src/importerConfig.js';

test('local-only import skips dotenv path resolution and configuration', () => {
  let resolveCalls = 0;
  let configCalls = 0;

  loadImporterDotenv(true, {
    resolveEnvPath: () => {
      resolveCalls += 1;
      return 'unused/.env';
    },
    config: () => { configCalls += 1; },
  });

  assert.equal(resolveCalls, 0);
  assert.equal(configCalls, 0);
});

test('general import resolves and configures dotenv', () => {
  const configPaths: string[] = [];

  loadImporterDotenv(false, {
    resolveEnvPath: () => 'backend/.env',
    config: path => { configPaths.push(path); },
  });

  assert.deepEqual(configPaths, ['backend/.env']);
});

test('local-only import accepts the exact local URL and local credential', () => {
  assert.deepEqual(
    getSchemeImportConfig({
      SUPABASE_URL: LOCAL_SUPABASE_URL,
      LOCAL_SUPABASE_SECRET_KEY: 'test-local-secret',
    }, true),
    { url: LOCAL_SUPABASE_URL, secret: 'test-local-secret' },
  );
});

for (const url of [
  'https://127.0.0.1:54321',
  'http://localhost:54321',
  'http://127.0.0.1:54322',
  'http://user:password@127.0.0.1:54321',
  'http://127.0.0.1:54321/rest/v1',
  'http://127.0.0.1:54321?query=value',
  'http://127.0.0.1:54321#fragment',
  'http://127.0.0.1:54321/',
]) {
  test(`local-only import rejects URL ${url}`, () => {
    assert.throws(
      () => getSchemeImportConfig({
        SUPABASE_URL: url,
        LOCAL_SUPABASE_SECRET_KEY: 'test-local-secret',
      }, true),
      /SUPABASE_URL to be exactly/,
    );
  });
}

test('local-only import rejects a missing URL', () => {
  assert.throws(
    () => getSchemeImportConfig({ LOCAL_SUPABASE_SECRET_KEY: 'test-local-secret' }, true),
    /SUPABASE_URL to be exactly/,
  );
});

test('local-only import requires its dedicated credential without generic-key fallback', () => {
  assert.throws(
    () => getSchemeImportConfig({
      SUPABASE_URL: LOCAL_SUPABASE_URL,
      SUPABASE_SECRET_KEY: 'test-generic-secret',
      SUPABASE_SERVICE_ROLE_KEY: 'test-legacy-secret',
    }, true),
    /LOCAL_SUPABASE_SECRET_KEY/,
  );
});

test('general-purpose import preserves its existing credential configuration', () => {
  assert.deepEqual(
    getSchemeImportConfig({
      SUPABASE_URL: 'https://example.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'test-general-secret',
    }, false),
    { url: 'https://example.supabase.co', secret: 'test-general-secret' },
  );
});
