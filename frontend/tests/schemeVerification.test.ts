import test from 'node:test';
import assert from 'node:assert/strict';
import { getSchemeLastVerifiedAt, getSchemeVerificationStatus, schemeVerificationLabel } from '../src/schemeVerification.ts';

test('missing metadata is never shown as verified',()=>{
  assert.equal(getSchemeVerificationStatus({status:'active'}),'needs_review');
  assert.equal(schemeVerificationLabel(getSchemeVerificationStatus({status:'active'})),'Needs Review');
});

test('verified, needs review, and archived statuses map accurately',()=>{
  assert.equal(getSchemeVerificationStatus({verification_status:'verified',status:'active',lastVerifiedAt:'2026-11-14'}),'verified');
  assert.equal(getSchemeVerificationStatus({verification_status:'needs_review',status:'active'}),'needs_review');
  assert.equal(getSchemeVerificationStatus({verification_status:'archived',status:'inactive'}),'archived');
  assert.equal(getSchemeVerificationStatus({status:'inactive'}),'archived');
  assert.equal(schemeVerificationLabel('verified','kn'),'ಪರಿಶೀಲಿಸಲಾಗಿದೆ');
});

test('invalid or missing verification dates prevent a verified status',()=>{
  assert.equal(getSchemeVerificationStatus({verification_status:'verified',status:'active'}),'needs_review');
  assert.equal(getSchemeVerificationStatus({verification_status:'verified',status:'active',lastVerifiedAt:'2026-02-30'}),'needs_review');
  assert.equal(getSchemeVerificationStatus({verification_status:'verified',status:'active',lastVerifiedAt:'2999-01-01'}),'needs_review');
});

test('only actual valid dates are shown as last verified dates',()=>{
  assert.equal(getSchemeLastVerifiedAt('2026-11-14'),'2026-11-14');
  assert.equal(getSchemeLastVerifiedAt(undefined),null);
  assert.equal(getSchemeLastVerifiedAt('2026-02-30'),null);
  assert.equal(getSchemeLastVerifiedAt('not a date'),null);
});
