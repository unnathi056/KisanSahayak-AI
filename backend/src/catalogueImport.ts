import { isDeepStrictEqual } from 'node:util';
import type { Scheme, SchemeStatus } from './types.js';

export type CatalogueVerificationStatus = 'needs_review' | 'archived';

export function mapSourceStatusToVerificationStatus(
  status: SchemeStatus,
): CatalogueVerificationStatus {
  return status === 'inactive' ? 'archived' : 'needs_review';
}

export function hasSchemeImportChanged(
  existing: { data: unknown; source_url: string; last_verified_at: string | null },
  incoming: Scheme,
): boolean {
  return !isDeepStrictEqual(existing.data, incoming)
    || existing.source_url !== incoming.sourceUrl
    || existing.last_verified_at !== (incoming.lastVerifiedAt || null);
}
