import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { SchemeDetailTools, type Scheme } from '../src/SchemePanels.tsx';

const scheme:Scheme={
  id:'test-scheme',
  name:'Test Scheme',
  nameKn:'ಪರೀಕ್ಷಾ ಯೋಜನೆ',
  shortDescription:'Test',
  shortDescriptionKn:'ಪರೀಕ್ಷೆ',
  description:'Test scheme description',
  descriptionKn:'ಪರೀಕ್ಷಾ ಯೋಜನೆಯ ವಿವರಣೆ',
  level:'Central',
  stateAvailability:['Karnataka'],
  status:'active',
  officialUrl:'https://example.gov',
  sourceName:'Government source',
  sourceUrl:'https://example.gov/source',
  lastVerifiedAt:'2026-01-01',
  targetBeneficiaries:[],
  landholdingRules:[],
  otherEligibility:[],
  benefits:[],
  benefitsKn:[],
  requiredDocuments:[],
  requiredDocumentsKn:[],
  applicationSteps:[],
  applicationStepsKn:[],
  notes:'',
  notesKn:'',
};

function renderAssessment(status:'eligible'|'not_eligible'|'unknown'|undefined,includeConditions=true):string{
  const assessment=status?{
    status,
    reason:`Backend assessment reason for ${status}.`,
    conditions:includeConditions?[{
      id:'state-check',
      label:'State',
      description:'Scheme availability',
      explanation:`Backend condition explanation for ${status}.`,
      profileValue:'Karnataka',
      requiredValue:'Karnataka',
      required:true,
      status,
      verificationStatus:'verified',
    }]:undefined,
  }:undefined;
  return renderToStaticMarkup(createElement(SchemeDetailTools,{
    scheme,
    assessment,
    lang:'en',
    onSignIn:()=>{},
  }));
}

test('scheme details renders each backend farmer eligibility state and condition explanation',()=>{
  for(const [status,label] of [
    ['eligible','Eligible'],
    ['not_eligible','Not Eligible'],
    ['unknown','Unknown / Requires Verification'],
  ] as const){
    const markup=renderAssessment(status);
    assert.ok(markup.includes(`Eligibility assessment · ${label}`));
    assert.ok(markup.includes(`Backend condition explanation for ${status}.`));
  }
});

test('scheme details shows unknown when no farmer-specific assessment exists',()=>{
  const markup=renderAssessment(undefined);
  assert.match(markup,/Eligibility assessment · Unknown \/ Requires Verification/);
  assert.match(markup,/No farmer-specific assessment is available/);
});

test('scheme details reports when an assessment has no condition details',()=>{
  const markup=renderAssessment('unknown',false);
  assert.match(markup,/Eligibility assessment · Unknown \/ Requires Verification/);
  assert.match(markup,/No condition-wise assessment details are available/);
});
