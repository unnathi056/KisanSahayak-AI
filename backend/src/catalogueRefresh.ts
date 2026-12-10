import { normalizeChecklistManifest } from './documentChecklist.js';
import type { ChecklistManifest } from './types.js';

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function prepareChecklistManifestForRefresh(value: unknown): ChecklistManifest {
  if (!isRecord(value) || value.version !== 1 || !Array.isArray(value.documents)) {
    throw new Error('Checklist refresh requires a version 1 manifest.');
  }

  const manifest = normalizeChecklistManifest(value);
  if (manifest.status !== value.status || manifest.documents.length !== value.documents.length) {
    throw new Error('Checklist refresh stopped because the manifest contains invalid metadata.');
  }
  return manifest;
}

export function mergeChecklistManifestData(
  existingData: unknown,
  manifest: ChecklistManifest,
): Record<string, unknown> {
  if (!isRecord(existingData)) throw new Error('Existing scheme catalogue data must be an object.');
  return { ...existingData, documentChecklist: manifest };
}
