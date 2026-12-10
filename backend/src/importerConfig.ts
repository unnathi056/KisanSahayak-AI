export const LOCAL_SUPABASE_URL = 'http://127.0.0.1:54321';

export interface SchemeImportConfig {
  url: string;
  secret: string;
}

export interface DotenvLoadDependencies {
  resolveEnvPath(): string;
  config(path: string): void;
}

export function loadImporterDotenv(
  localOnly: boolean,
  dependencies: DotenvLoadDependencies,
): void {
  if (localOnly) return;
  dependencies.config(dependencies.resolveEnvPath());
}

export function getSchemeImportConfig(
  env: NodeJS.ProcessEnv,
  localOnly: boolean,
): SchemeImportConfig {
  if (localOnly) {
    if (env.SUPABASE_URL !== LOCAL_SUPABASE_URL) {
      throw new Error(`Local import requires SUPABASE_URL to be exactly ${LOCAL_SUPABASE_URL}.`);
    }

    const secret = env.LOCAL_SUPABASE_SECRET_KEY;
    if (!secret) throw new Error('Local import requires LOCAL_SUPABASE_SECRET_KEY.');
    return { url: LOCAL_SUPABASE_URL, secret };
  }

  const url = env.SUPABASE_URL;
  const secret = env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !secret) {
    throw new Error('Set SUPABASE_URL and the backend-only SUPABASE_SECRET_KEY before importing.');
  }
  return { url, secret };
}
