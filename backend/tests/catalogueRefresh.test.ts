import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeChecklistManifestData, prepareChecklistManifestForRefresh } from '../src/catalogueRefresh.js';
import type { ChecklistManifest } from '../src/types.js';

const manifest: ChecklistManifest = {
  version: 1,
  status: 'RESEARCH_IN_PROGRESS',
  documents: [],
};

test('checklist refresh merges only manifest data and leaves source records unchanged', () => {
  const existing = {
    name: 'Existing name',
    status: 'active',
    requiredDocuments: ['Existing explanatory text'],
    nestedMetadata: { source: 'preserved' },
  };
  const merged = mergeChecklistManifestData(existing, manifest);

  assert.deepEqual(merged, { ...existing, documentChecklist: manifest });
  assert.deepEqual(existing, {
    name: 'Existing name',
    status: 'active',
    requiredDocuments: ['Existing explanatory text'],
    nestedMetadata: { source: 'preserved' },
  });
});

test('checklist refresh rejects invalid or unverified-source manifest records', () => {
  const invalid = {
    version: 1,
    status: 'VERIFIED_ITEMS_AVAILABLE',
    documents: [{
      documentKey: 'example',
      label: 'Example',
      labelKn: 'ಉದಾಹರಣೆ',
      category: 'MANDATORY',
      component: null,
      conditionExplanation: null,
      officialSourceUrl: 'https://unreviewed.example/document',
      verificationStatus: 'VERIFIED',
      lastVerifiedAt: '2026-01-01',
    }],
  };

  assert.throws(() => prepareChecklistManifestForRefresh(invalid), /invalid metadata/);
});
