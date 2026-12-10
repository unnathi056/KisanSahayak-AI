import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { SchemeDetailTools, type Scheme } from '../src/SchemePanels.tsx';
import {
  filterChecklistDocuments,
  getGeneralDocumentGuidanceNotice,
  localizedConditionExplanation,
  type ChecklistComponent,
} from '../src/checklistView.ts';

const documents: { documentKey: string; component: ChecklistComponent | null }[] = [
  { documentKey: 'shared', component: null },
  { documentKey: 'component-a', component: 'A' },
  { documentKey: 'component-b', component: 'B' },
  { documentKey: 'component-c-ips', component: 'C-IPS' },
  { documentKey: 'component-c-fls', component: 'C-FLS' },
];

test('unknown PM-KUSUM component shows shared documents only', () => {
  assert.deepEqual(
    filterChecklistDocuments('pm-kusum', null, documents).map(document => document.documentKey),
    ['shared'],
  );
});

test('selected PM-KUSUM component shows only shared and matching documents', () => {
  assert.deepEqual(
    filterChecklistDocuments('pm-kusum', 'C-IPS', documents).map(document => document.documentKey),
    ['shared', 'component-c-ips'],
  );
});

test('component-specific documents are not shown for other schemes', () => {
  assert.deepEqual(
    filterChecklistDocuments('pm-kisan', 'A', documents).map(document => document.documentKey),
    ['shared'],
  );
});

test('conditional explanations prefer Kannada translations and safely fall back to English', () => {
  assert.equal(localizedConditionExplanation('English text', 'ಕನ್ನಡ ಪಠ್ಯ', 'kn'), 'ಕನ್ನಡ ಪಠ್ಯ');
  assert.equal(localizedConditionExplanation('English text', null, 'kn'), 'English text');
  assert.equal(localizedConditionExplanation('English text', 'ಕನ್ನಡ ಪಠ್ಯ', 'en'), 'English text');
});

function scheme(
  id: string,
  documents: NonNullable<Scheme['documentChecklist']>['documents'] = [],
): Scheme {
  return {
    id,
    name: 'Test scheme',
    nameKn: 'ಪರೀಕ್ಷಾ ಯೋಜನೆ',
    shortDescription: '',
    shortDescriptionKn: '',
    description: '',
    descriptionKn: '',
    level: 'Central',
    stateAvailability: ['Karnataka'],
    status: 'active',
    officialUrl: 'https://example.gov',
    sourceName: 'Official source',
    sourceUrl: 'https://example.gov/scheme',
    targetBeneficiaries: [],
    landholdingRules: [],
    otherEligibility: [],
    benefits: [],
    benefitsKn: [],
    requiredDocuments: [],
    requiredDocumentsKn: [],
    applicationSteps: [],
    applicationStepsKn: [],
    notes: '',
    notesKn: '',
    documentChecklist: { version: 1, status: 'RESEARCH_IN_PROGRESS', documents },
    checklistDocuments: [],
  };
}

function renderChecklist(schemeData: Scheme): string {
  return renderToStaticMarkup(createElement(SchemeDetailTools, {
    scheme: schemeData,
    lang: 'en',
    onSignIn: () => undefined,
  }));
}

test('PM-KISAN empty checklist explains that requirements are still being verified', () => {
  const markup = renderChecklist(scheme('pm-kisan'));
  assert.match(markup, /Official document requirements are still being verified/);
  assert.match(markup, /No documents are available as confirmed checklist items/);
});

test('PMFBY empty checklist explains that requirements are still being verified', () => {
  const markup = renderChecklist(scheme('pmfby'));
  assert.match(markup, /Official document requirements are still being verified/);
  assert.match(markup, /No documents are available as confirmed checklist items/);
});

test('PM-KUSUM with only unverified component documents keeps the verification empty state visible', () => {
  const markup = renderChecklist(scheme('pm-kusum', [{
    documentKey: 'component-a-proof',
    label: 'Component A proof',
    labelKn: 'ಘಟಕ A ದಾಖಲೆ',
    category: 'MANDATORY',
    component: 'A',
    conditionExplanation: null,
    conditionExplanationKn: null,
    officialSourceUrl: null,
    verificationStatus: 'NEEDS_VERIFICATION',
    lastVerifiedAt: null,
  }]));
  assert.match(markup, /Official document requirements are still being verified/);
  assert.match(markup, /Select your PM-KUSUM component/);
});

test('general document guidance clarifies that examples are not confirmed upload requirements', () => {
  assert.equal(
    getGeneralDocumentGuidanceNotice(false, 'en'),
    'Any document examples above are general guidance only and are NOT confirmed upload requirements. Check the official scheme portal for current instructions.',
  );
  assert.equal(getGeneralDocumentGuidanceNotice(true, 'en'), null);
});
