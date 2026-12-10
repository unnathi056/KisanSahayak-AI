import test from 'node:test';
import assert from 'node:assert/strict';
import { getChecklistDocuments, normalizeChecklistManifest } from '../src/documentChecklist.js';
import type { ChecklistManifestDocument } from '../src/types.js';

function document(overrides:Partial<ChecklistManifestDocument>={}):ChecklistManifestDocument {
  return {
    documentKey:'land-record',
    label:'Land record',
    labelKn:'ಭೂ ದಾಖಲೆ',
    category:'MANDATORY',
    component:null,
    conditionExplanation:null,
    conditionExplanationKn:null,
    officialSourceUrl:'https://pmkisan.gov.in/scheme/documents',
    verificationStatus:'VERIFIED',
    lastVerifiedAt:'2026-01-15',
    ...overrides,
  };
}

function manifest(
  documents:ChecklistManifestDocument[],
  status:'RESEARCH_IN_PROGRESS'|'VERIFIED_ITEMS_AVAILABLE'|'NO_CONFIRMED_ITEMS'='VERIFIED_ITEMS_AVAILABLE',
) {
  return {version:1,status,documents};
}

test('normalizes all supported PM-KUSUM components without changing document keys',()=>{
  const components:ChecklistManifestDocument['component'][]=['A','B','C-IPS','C-FLS'];
  const source=manifest(components.map((component,index)=>document({
    documentKey:`kusum-component-${index}`,
    component,
  })));
  const normalized=normalizeChecklistManifest(source);

  assert.deepEqual(normalized.documents.map(item=>item.component),components);
  assert.deepEqual(getChecklistDocuments(normalized).map(item=>item.documentKey),[
    'kusum-component-0',
    'kusum-component-1',
    'kusum-component-2',
    'kusum-component-3',
  ]);
});

test('preserves mandatory and conditional metadata and exposes only verified entries as actionable',()=>{
  const mandatory=document();
  const conditional=document({
    documentKey:'conditional-proof',
    label:'Conditional proof',
    category:'CONDITIONAL',
    conditionExplanation:'Only when the applicant uses a tenant/sharecropper arrangement.',
    conditionExplanationKn:'ಗೇಣಿದಾರ/ಹಂಚಿಕೆದಾರ ವ್ಯವಸ್ಥೆ ಬಳಸಿದಾಗ ಮಾತ್ರ.',
  });
  const unverified=document({
    documentKey:'unverified-proof',
    label:'Unverified proof',
    officialSourceUrl:null,
    verificationStatus:'NEEDS_VERIFICATION',
    lastVerifiedAt:null,
  });
  const normalized=normalizeChecklistManifest(manifest([mandatory,conditional,unverified],'RESEARCH_IN_PROGRESS'));

  assert.equal(normalized.documents[1].category,'CONDITIONAL');
  assert.equal(normalized.documents[1].conditionExplanation,conditional.conditionExplanation);
  assert.deepEqual(getChecklistDocuments(normalized).map(item=>item.documentKey),['land-record','conditional-proof']);
  assert.equal(getChecklistDocuments(normalized)[0].index,0);
});

test('rejects VERIFIED records without valid official source and verification date',()=>{
  const missingSource=document({officialSourceUrl:null});
  const invalidDate=document({lastVerifiedAt:'2026-02-30'});
  const insecureSource=document({officialSourceUrl:'http://example.gov/document'});
  const normalized=normalizeChecklistManifest(manifest([missingSource,invalidDate,insecureSource]));

  assert.equal(normalized.status,'RESEARCH_IN_PROGRESS');
  assert.deepEqual(normalized.documents,[]);
  assert.deepEqual(getChecklistDocuments(normalized),[]);
});

test('rejects future verification dates and sources outside the reviewed host allowlist',()=>{
  const futureDate=document({lastVerifiedAt:'2999-01-01'});
  const unreviewedHost=document({officialSourceUrl:'https://unreviewed.example/document'});
  const lookalikeHost=document({officialSourceUrl:'https://pmkisan.gov.in.unreviewed.example/document'});
  const normalized=normalizeChecklistManifest(manifest([futureDate,unreviewedHost,lookalikeHost]));

  assert.equal(normalized.status,'RESEARCH_IN_PROGRESS');
  assert.deepEqual(normalized.documents,[]);
  assert.deepEqual(getChecklistDocuments(normalized),[]);
});

test('accepts reviewed official hosts without coupling checklist status to scheme status',()=>{
  const source=document({officialSourceUrl:'https://www.pmfby.gov.in/guidance'});
  const normalized=normalizeChecklistManifest(manifest([source]));
  assert.equal(normalized.documents[0].verificationStatus,'VERIFIED');
  assert.equal(getChecklistDocuments(normalized).length,1);
});

test('requires a condition explanation for conditional documents',()=>{
  const conditional=document({
    category:'CONDITIONAL',
    conditionExplanation:null,
    conditionExplanationKn:null,
  });
  const normalized=normalizeChecklistManifest(manifest([conditional]));

  assert.equal(normalized.status,'RESEARCH_IN_PROGRESS');
  assert.deepEqual(normalized.documents,[]);
});

test('removes duplicate keys and keeps unverified documents non-actionable',()=>{
  const duplicateA=document();
  const duplicateB=document({label:'Duplicate record'});
  const unverified=document({
    documentKey:'needs-source',
    verificationStatus:'UNVERIFIED',
    officialSourceUrl:null,
    lastVerifiedAt:null,
  });
  const normalized=normalizeChecklistManifest(manifest([duplicateA,duplicateB,unverified],'NO_CONFIRMED_ITEMS'));

  assert.equal(normalized.status,'RESEARCH_IN_PROGRESS');
  assert.deepEqual(normalized.documents.map(item=>item.documentKey),['needs-source']);
  assert.deepEqual(getChecklistDocuments(normalized),[]);
});

test('defaults missing manifests to NOT_RESEARCHED and invalid statuses to RESEARCH_IN_PROGRESS',()=>{
  assert.deepEqual(normalizeChecklistManifest(undefined),{
    version:1,
    status:'NOT_RESEARCHED',
    documents:[],
  });
  assert.equal(normalizeChecklistManifest({version:2,status:'VERIFIED_ITEMS_AVAILABLE',documents:[]}).status,'RESEARCH_IN_PROGRESS');
  assert.equal(normalizeChecklistManifest({version:1,status:'VERIFIED_ITEMS_AVAILABLE',documents:[]}).status,'RESEARCH_IN_PROGRESS');
});

test('preserves NO_CONFIRMED_ITEMS when research found no confirmed records',()=>{
  assert.deepEqual(normalizeChecklistManifest(manifest([], 'NO_CONFIRMED_ITEMS')),{
    version:1,
    status:'NO_CONFIRMED_ITEMS',
    documents:[],
  });
});
