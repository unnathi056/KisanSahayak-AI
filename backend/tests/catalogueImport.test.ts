import test from 'node:test';
import assert from 'node:assert/strict';
import { hasSchemeImportChanged, mapSourceStatusToVerificationStatus } from '../src/catalogueImport.js';
import type { Scheme } from '../src/types.js';

const scheme = {
  id:'scheme-a', name:'Scheme A', nameKn:'', shortDescription:'', shortDescriptionKn:'', description:'', descriptionKn:'',
  level:'Central', stateAvailability:['Karnataka'], districts:null, targetBeneficiaries:[], eligibleCrops:null,
  landholdingRules:[], otherEligibility:[], benefits:[], benefitsKn:[], requiredDocuments:[], requiredDocumentsKn:[],
  applicationSteps:[], applicationStepsKn:[], officialUrl:'https://example.gov.in/official', sourceName:'Official',
  sourceUrl:'https://example.gov.in/source', lastVerifiedAt:'2026-12-09', status:'active', notes:'', notesKn:'',
} satisfies Scheme;

test('active source schemes require database review', () => {
  assert.equal(mapSourceStatusToVerificationStatus('active'), 'needs_review');
});

test('needs_review source schemes remain under database review', () => {
  assert.equal(mapSourceStatusToVerificationStatus('needs_review'), 'needs_review');
});

test('inactive source schemes are archived', () => {
  assert.equal(mapSourceStatusToVerificationStatus('inactive'), 'archived');
});

test('existing scheme IDs update only when imported scheme data or source metadata genuinely changes', () => {
  const existing = { data: structuredClone(scheme), source_url:scheme.sourceUrl, last_verified_at:scheme.lastVerifiedAt };
  assert.equal(hasSchemeImportChanged(existing, scheme), false);
  assert.equal(hasSchemeImportChanged(existing, { ...scheme, notes:'Updated official guidance.' }), true);
  assert.equal(hasSchemeImportChanged(existing, { ...scheme, sourceUrl:'https://example.gov.in/new-source' }), true);
});
