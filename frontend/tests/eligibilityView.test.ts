import test from 'node:test';
import assert from 'node:assert/strict';
import { eligibilityConditionBadge, eligibilityLabel, safeConditionState } from '../src/eligibilityView.ts';
import { IRRIGATION_TYPES, buildProfileSavePayload, formatIrrigationSummary, formatSocialCategory, getLandSizeInputRules, hasValidOtherIrrigation, isValidLandSize, normalizeLoadedIrrigationTypes, toggleIrrigationType, updateProfileFormField, updateSavedLandholdingStatus, type ProfileSaveForm } from '../src/profileValidation.ts';

test('frontend renders all three eligibility states distinctly',()=>{
  assert.equal(eligibilityLabel('eligible'),'Eligible');
  assert.equal(eligibilityLabel('not_eligible'),'Not Eligible');
  assert.equal(eligibilityLabel('unknown'),'Unknown / Requires Verification');
});
test('missing or unrecognized API status is rendered as Unknown',()=>{
  assert.equal(safeConditionState(undefined),'unknown');
  assert.equal(safeConditionState('unverified'),'unknown');
  assert.equal(safeConditionState('match'),'unknown');
});
test('optional conditions use informational badges instead of implying more data is required',()=>{
  assert.deepEqual(eligibilityConditionBadge(false,'unknown'),{
    state:null,
    label:'Informational only',
  });
  assert.deepEqual(eligibilityConditionBadge(false,'unknown','kn'),{
    state:null,
    label:'ಮಾಹಿತಿಗಾಗಿ ಮಾತ್ರ',
  });
  assert.deepEqual(eligibilityConditionBadge(true,'unknown'),{
    state:'unknown',
    label:'More information needed',
  });
});
test('landless profiles require zero land while other profiles require positive land',()=>{
  assert.equal(isValidLandSize('landless',0),true);
  assert.equal(isValidLandSize('landless',1),false);
  assert.equal(isValidLandSize('owner',0),false);
  assert.equal(isValidLandSize('owner',1),true);
});
test('selecting landless sets land size to zero',()=>{
  assert.deepEqual(
    updateSavedLandholdingStatus({landholding_status:'owner',land_size:'2'},'landless'),
    {landholding_status:'landless',land_size:'0'},
  );
});
test('landless input omits the minimum and is not subject to required validation',()=>{
  assert.deepEqual(getLandSizeInputRules('landless'),{
    min:undefined,
    step:0.001,
    required:false,
    disabled:true,
  });
  assert.equal(isValidLandSize('landless',0),true);
});
test('non-landless profiles retain the positive minimum',()=>{
  assert.deepEqual(getLandSizeInputRules('owner'),{
    min:0.001,
    step:0.001,
    required:true,
    disabled:false,
  });
  assert.equal(isValidLandSize('owner',0),false);
  assert.equal(isValidLandSize('owner',0.001),true);
});
test('landless profile save payload sends a numeric zero',()=>{
  const payload=buildProfileSavePayload({
    full_name:'Farmer',
    mobile_number:'',
    state:'Karnataka',
    district:'Mysuru',
    village:'',
    crops:'ragi',
    annual_family_income:'450000',
    social_category:'obc',
    irrigation_types:['rainfed','drip_irrigation'],
    irrigation_other:'',
    land_size:'0',
    land_unit:'acre',
    landholding_status:'landless',
  },['ragi']);
  assert.equal(payload.land_size,0);
  assert.equal(payload.annual_family_income,450000);
  assert.equal(payload.social_category,'obc');
  assert.deepEqual(payload.irrigation_types,['rainfed','drip_irrigation']);
  assert.equal(payload.irrigation_other,null);
  assert.deepEqual(payload.crops,['ragi']);
});

test('blank annual family income is saved as null',()=>{
  const payload=buildProfileSavePayload({
    full_name:'Farmer',mobile_number:'',state:'Karnataka',district:'Mysuru',village:'',crops:'ragi',annual_family_income:'',social_category:'',irrigation_types:[],irrigation_other:'',land_size:'1',land_unit:'acre',landholding_status:'owner',
  },['ragi']);
  assert.equal(payload.annual_family_income,null);
  assert.equal(payload.social_category,null);
  assert.equal(payload.irrigation_types,null);
  assert.equal(payload.irrigation_other,null);
});

test('queued profile field updates preserve social category and irrigation selections in the save payload',()=>{
  const initial:ProfileSaveForm={
    full_name:'Farmer',mobile_number:'',state:'Karnataka',district:'Mysuru',village:'',crops:'ragi',annual_family_income:'',social_category:'',irrigation_types:[],irrigation_other:'',land_size:'1',land_unit:'acre',landholding_status:'owner',
  };
  const afterUpdates=[
    updateProfileFormField('social_category','obc'),
    updateProfileFormField('irrigation_types',['rainfed','canal']),
    updateProfileFormField('district','Mandya'),
  ].reduce((current,update)=>update(current),initial);

  const payload=buildProfileSavePayload(afterUpdates,['ragi']);
  assert.equal(payload.social_category,'obc');
  assert.deepEqual(payload.irrigation_types,['rainfed','canal']);
  assert.equal(payload.district,'Mandya');
});

test('all supported social category options map cleanly in payload and summary label',()=>{
  for(const option of ['general','obc','sc','st','prefer_not_to_say'] as const){
    const payload=buildProfileSavePayload({
      full_name:'Farmer',mobile_number:'',state:'Karnataka',district:'Mysuru',village:'',crops:'ragi',annual_family_income:'',social_category:option,irrigation_types:[],irrigation_other:'',land_size:'1',land_unit:'acre',landholding_status:'owner',
    },['ragi']);
    assert.equal(payload.social_category,option);
  }
  assert.equal(formatSocialCategory('general','en'),'General');
  assert.equal(formatSocialCategory('obc','en'),'OBC');
  assert.equal(formatSocialCategory('sc','en'),'SC');
  assert.equal(formatSocialCategory('st','en'),'ST');
  assert.equal(formatSocialCategory('prefer_not_to_say','en'),'Prefer not to say');
  assert.equal(formatSocialCategory(null,'en'),'—');
});

test('irrigation types support multi-select, custom Other input, validation, and summary formatting',()=>{
  let selected=toggleIrrigationType([],'rainfed');
  selected=toggleIrrigationType(selected,'drip_irrigation');
  selected=toggleIrrigationType(selected,'other');
  assert.deepEqual(selected,['rainfed','drip_irrigation','other']);
  assert.equal(hasValidOtherIrrigation(selected,''),false);
  assert.equal(hasValidOtherIrrigation(selected,'Farm pond'),true);

  const payload=buildProfileSavePayload({
    full_name:'Farmer',mobile_number:'',state:'Karnataka',district:'Mysuru',village:'',crops:'ragi',annual_family_income:'',social_category:'',irrigation_types:selected,irrigation_other:'  Farm pond  ',land_size:'1',land_unit:'acre',landholding_status:'owner',
  },['ragi']);
  assert.deepEqual(payload.irrigation_types,['rainfed','drip_irrigation','other']);
  assert.equal(payload.irrigation_other,'Farm pond');

  const deselectedOther=toggleIrrigationType(selected,'other');
  const clearedOtherPayload=buildProfileSavePayload({
    full_name:'Farmer',mobile_number:'',state:'Karnataka',district:'Mysuru',village:'',crops:'ragi',annual_family_income:'',social_category:'',irrigation_types:deselectedOther,irrigation_other:'Farm pond',land_size:'1',land_unit:'acre',landholding_status:'owner',
  },['ragi']);
  assert.deepEqual(clearedOtherPayload.irrigation_types,['rainfed','drip_irrigation']);
  assert.equal(clearedOtherPayload.irrigation_other,null);

  assert.deepEqual(normalizeLoadedIrrigationTypes(['borewell','invalid','borewell','canal']),['borewell','canal']);
  assert.equal(formatIrrigationSummary([...IRRIGATION_TYPES],'Farm pond','en'),'Rainfed, Borewell, Open Well, Canal, Drip Irrigation, Sprinkler Irrigation, Other: Farm pond');
  assert.equal(formatIrrigationSummary(null,null,'en'),'—');
});
