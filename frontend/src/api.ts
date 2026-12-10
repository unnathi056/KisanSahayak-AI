// Vercel must set VITE_API_URL at build time. This fallback keeps an omitted
// setting pointed at the documented Render API rather than the retired Vercel API.
export const API_BASE = (import.meta.env?.VITE_API_URL || 'https://kisansahayak-ai-3.onrender.com').trim();

export function apiUrl(path: string, baseUrl: string | undefined = API_BASE): string {
  const rawBase = (baseUrl?.trim() ? baseUrl : API_BASE).trim();
  // Strip trailing slashes and trailing /api so paths like /api/schemes don't become /api/api/schemes
  const base = rawBase.replace(/\/+$/, '').replace(/\/api\/?$/, '');
  const normalizedPath = `/${path.replace(/^\/+/, '')}`;
  return `${base}${normalizedPath}`;
}
