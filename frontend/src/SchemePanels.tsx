import { useEffect, useMemo, useState } from 'react';
import { eligibilityConditionBadge, eligibilityLabel, safeConditionState } from './eligibilityView';
import { apiUrl } from './api';
import { getSchemeLastVerifiedAt, getSchemeVerificationStatus, schemeVerificationLabel } from './schemeVerification';
import { filterChecklistDocuments, localizedConditionExplanation, type ChecklistComponent } from './checklistView';

type Language = 'en' | 'kn';
type ChecklistManifestStatus = 'NOT_RESEARCHED' | 'RESEARCH_IN_PROGRESS' | 'VERIFIED_ITEMS_AVAILABLE' | 'NO_CONFIRMED_ITEMS';
type ChecklistDocumentCategory = 'MANDATORY' | 'CONDITIONAL';
type ChecklistVerificationStatus = 'VERIFIED' | 'NEEDS_VERIFICATION' | 'UNVERIFIED';
type ChecklistManifestDocument = {
  documentKey: string;
  label: string;
  labelKn: string;
  category: ChecklistDocumentCategory;
  component: ChecklistComponent | null;
  conditionExplanation: string | null;
  conditionExplanationKn?: string | null;
  officialSourceUrl: string | null;
  verificationStatus: ChecklistVerificationStatus;
  lastVerifiedAt: string | null;
};
type ChecklistDocumentView = ChecklistManifestDocument & {index:number};
export type Scheme = {
  id:string; name:string; nameKn:string; shortDescription:string; shortDescriptionKn:string;
  description:string; descriptionKn:string; level:string; stateAvailability:string[]; status:string; verification_status?:string; officialUrl:string;
  sourceName:string; sourceUrl:string; lastVerifiedAt?:string; targetBeneficiaries:string[];
  landholdingRules:string[]; otherEligibility:string[]; benefits:string[]; benefitsKn:string[];
  requiredDocumentChecklist?:string[]; requiredDocumentChecklistKn?:string[];
  documentChecklist?:{version:1;status:ChecklistManifestStatus;documents:ChecklistManifestDocument[]};
  checklistDocuments?:ChecklistDocumentView[];
  requiredDocuments:string[]; requiredDocumentsKn:string[]; applicationSteps:string[];
  applicationStepsKn:string[]; notes:string; notesKn:string;
};
type Condition = {id:string;label:string;profileValue:string;requirement:string;result:'match'|'mismatch'|'unknown'|'not_applicable';explanation:string;sourceUrl:string};
type EligibilityAssessment={status:'eligible'|'not_eligible'|'unknown';reason:string;conditions?:{id:string;label:string;description:string;explanation:string;profileValue:string;requiredValue:unknown;required:boolean;status:'eligible'|'not_eligible'|'unknown';sourceUrl?:string;lastVerifiedAt?:string;verificationStatus:string}[]};
type ChecklistResponse={success:boolean;error?:string;data?:{document_key:string;completed:boolean}[]};

export function SchemeCatalogue({schemes,lang,onOpen,onBack,backLabel}:{schemes:Scheme[];lang:Language;onOpen:(scheme:Scheme)=>void;onBack:()=>void;backLabel:string}) {
  const [query,setQuery]=useState('');
  const [selectedIds,setSelectedIds]=useState<string[]>([]);
  const [comparing,setComparing]=useState(false);
  const visible=useMemo(()=>schemes.filter(s=>[s.name,s.nameKn,s.shortDescription,s.shortDescriptionKn,s.description,s.descriptionKn].some(v=>v.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))),[schemes,query]);
  const selected=schemes.filter(s=>selectedIds.includes(s.id));
  const toggle=(id:string)=>setSelectedIds(ids=>ids.includes(id)?ids.filter(value=>value!==id):ids.length<3?[...ids,id]:ids);
  const missing=lang==='en'?'Not available in verified catalogue':'ಪರಿಶೀಲಿಸಿದ ಕ್ಯಾಟಲಾಗ್‌ನಲ್ಲಿ ಲಭ್ಯವಿಲ್ಲ';
  const values=(items:string[])=>items.length?items:[missing];
  const rows=[
    {label:lang==='en'?'Purpose':'ಉದ್ದೇಶ',render:(s:Scheme)=>s.description||s.shortDescription||missing},
    {label:lang==='en'?'Verification status':'ಪರಿಶೀಲನಾ ಸ್ಥಿತಿ',render:(s:Scheme)=>schemeVerificationLabel(getSchemeVerificationStatus(s),lang)},
    {label:lang==='en'?'Last verified date':'ಕೊನೆಯ ಪರಿಶೀಲನೆ ದಿನಾಂಕ',render:(s:Scheme)=>getSchemeLastVerifiedAt(s.lastVerifiedAt)||missing},
    {label:lang==='en'?'Eligibility and target users':'ಅರ್ಹತೆ ಮತ್ತು ಗುರಿ ಬಳಕೆದಾರರು',render:(s:Scheme)=>values([...s.targetBeneficiaries,...s.landholdingRules,...s.otherEligibility])},
    {label:lang==='en'?'Benefits':'ಪ್ರಯೋಜನಗಳು',render:(s:Scheme)=>values(lang==='kn'?s.benefitsKn:s.benefits)},
    {label:lang==='en'?'Required documents':'ಅಗತ್ಯ ದಾಖಲೆಗಳು',render:(s:Scheme)=>values(lang==='kn'?s.requiredDocumentsKn:s.requiredDocuments)},
    {label:lang==='en'?'Application process':'ಅರ್ಜಿ ಪ್ರಕ್ರಿಯೆ',render:(s:Scheme)=>values(lang==='kn'?s.applicationStepsKn:s.applicationSteps)},
    {label:lang==='en'?'Official links':'ಅಧಿಕೃತ ಲಿಂಕ್‌ಗಳು',render:(s:Scheme)=><div className="comparison-links"><a href={s.officialUrl} target="_blank" rel="noreferrer">{lang==='en'?'Application / information portal':'ಅರ್ಜಿ / ಮಾಹಿತಿ ಪೋರ್ಟಲ್'} ↗</a><a href={s.sourceUrl} target="_blank" rel="noreferrer">{s.sourceName} ↗</a></div>},
  ];
  return <section className="flow">
    <button className="back catalogue-back" onClick={onBack}>← {backLabel}</button>
    <div className="flow-head"><span className="eyebrow">{lang==='en'?'OFFICIAL INFORMATION HUB':'ಅಧಿಕೃತ ಮಾಹಿತಿ ಕೇಂದ್ರ'}</span><h1>{comparing?(lang==='en'?'Compare schemes':'ಯೋಜನೆಗಳನ್ನು ಹೋಲಿಸಿ'):(lang==='en'?'Government scheme catalogue':'ಸರ್ಕಾರಿ ಯೋಜನೆಗಳ ಪಟ್ಟಿ')}</h1><p>{comparing?(lang==='en'?'Compare catalogue information side by side. Check official sources for current requirements.':'ಕ್ಯಾಟಲಾಗ್ ಮಾಹಿತಿಯನ್ನು ಪಕ್ಕಪಕ್ಕದಲ್ಲಿ ಹೋಲಿಸಿ. ಪ್ರಸ್ತುತ ಅವಶ್ಯಕತೆಗಳಿಗೆ ಅಧಿಕೃತ ಮೂಲಗಳನ್ನು ಪರಿಶೀಲಿಸಿ.'):(lang==='en'?'Search the available catalogue. Select two or three schemes to compare. Check official sources before acting.':'ಲಭ್ಯವಿರುವ ಯೋಜನೆಗಳನ್ನು ಹುಡುಕಿ. ಹೋಲಿಸಲು ಎರಡು ಅಥವಾ ಮೂರು ಯೋಜನೆಗಳನ್ನು ಆಯ್ಕೆಮಾಡಿ.')}</p></div>
    {comparing?<><div className="comparison-toolbar"><button className="secondary-button" onClick={()=>setComparing(false)}>{lang==='en'?'Back to schemes':'ಯೋಜನೆಗಳಿಗೆ ಹಿಂತಿರುಗಿ'}</button><span>{selected.length} {lang==='en'?'schemes selected':'ಯೋಜನೆಗಳು ಆಯ್ಕೆಯಾಗಿವೆ'}</span></div><div className="comparison-scroll" role="region" aria-label={lang==='en'?'Scheme comparison table':'ಯೋಜನೆ ಹೋಲಿಕೆ ಪಟ್ಟಿಕೆ'} tabIndex={0}><table className="comparison-table"><thead><tr><th scope="col">{lang==='en'?'Compare':'ಹೋಲಿಕೆ'}</th>{selected.map(s=><th scope="col" key={s.id}>{lang==='kn'?s.nameKn:s.name}</th>)}</tr></thead><tbody>{rows.map(row=><tr key={row.label}><th scope="row">{row.label}</th>{selected.map(s=><td key={s.id}>{row.render(s)}</td>)}</tr>)}</tbody></table></div></>:<>
      <label className="catalog-search">{lang==='en'?'Search schemes':'ಯೋಜನೆಗಳನ್ನು ಹುಡುಕಿ'}<input value={query} onChange={e=>setQuery(e.target.value)} placeholder={lang==='en'?'Search by scheme name or description':'ಯೋಜನೆ ಹೆಸರು ಅಥವಾ ವಿವರಣೆಯಿಂದ ಹುಡುಕಿ'} /></label>
      <div className="compare-selection"><div><span>{lang==='en'?selectedIds.length+' of 3 selected (choose 2 or 3)':selectedIds.length+'/3 ಆಯ್ಕೆ (2 ಅಥವಾ 3 ಆಯ್ಕೆಮಾಡಿ)'}</span>{selected.map(s=><button type="button" className="selected-scheme-chip" key={s.id} onClick={()=>toggle(s.id)} aria-label={(lang==='en'?'Remove ':'ತೆಗೆದುಹಾಕಿ ')+(lang==='kn'?s.nameKn:s.name)}>{lang==='kn'?s.nameKn:s.name} ×</button>)}</div><button className="primary" disabled={selected.length<2} onClick={()=>setComparing(true)}>{lang==='en'?'Compare schemes':'ಯೋಜನೆಗಳನ್ನು ಹೋಲಿಸಿ'}</button></div>
      {visible.length===0?<p className="empty">{lang==='en'?'No schemes match this search.':'ಈ ಹುಡುಕಾಟಕ್ಕೆ ಯೋಜನೆಗಳು ಕಂಡುಬಂದಿಲ್ಲ.'}</p>:<div className="scheme-grid">{visible.map(s=><article className="scheme-card" key={s.id}><div className="card-top"><span className="level">{s.level} · {s.stateAvailability.join(', ')}</span><span className={'badge '+getSchemeVerificationStatus(s)}>{schemeVerificationLabel(getSchemeVerificationStatus(s),lang)}</span></div><h2>{lang==='kn'?s.nameKn:s.name}</h2><p>{lang==='kn'?s.shortDescriptionKn:s.shortDescription}</p><a className="catalog-source" href={s.sourceUrl} target="_blank" rel="noreferrer">{lang==='en'?'Official source':'ಅಧಿಕೃತ ಮೂಲ'}: {s.sourceName} · {s.sourceUrl} ↗</a><small className="scheme-verified-date">{lang==='en'?'Last verified:':'ಕೊನೆಯ ಪರಿಶೀಲನೆ:'} {getSchemeLastVerifiedAt(s.lastVerifiedAt)||(lang==='en'?'Date unavailable':'ದಿನಾಂಕ ಲಭ್ಯವಿಲ್ಲ')}</small><label className="compare-check"><input type="checkbox" checked={selectedIds.includes(s.id)} disabled={!selectedIds.includes(s.id)&&selectedIds.length>=3} onChange={()=>toggle(s.id)}/><span>{lang==='en'?'Add to comparison':'ಹೋಲಿಕೆಗೆ ಸೇರಿಸಿ'}</span></label><button className="text-link" onClick={()=>onOpen(s)}>{lang==='en'?'View scheme details':'ಯೋಜನೆ ವಿವರ ನೋಡಿ'} ↗</button></article>)}</div>}
    </>}
  </section>;
}
export function SchemeDetailTools({scheme,conditions,assessment,lang,accessToken,onSignIn}:{scheme:Scheme;conditions?:Condition[];assessment?:EligibilityAssessment;lang:Language;accessToken?:string;onSignIn:()=>void}) {
  const [checklist,setChecklist]=useState<Record<string,boolean>>({});
  const [checklistLoading,setChecklistLoading]=useState(false);
  const [checklistError,setChecklistError]=useState('');
  const [checklistSaved,setChecklistSaved]=useState(false);
  const [savingDocument,setSavingDocument]=useState('');
  const [selectedChecklistComponent,setSelectedChecklistComponent]=useState<ChecklistComponent|null>(null);
  const kn=lang==='kn';
  const allChecklistDocuments=useMemo(()=>(scheme.checklistDocuments||[]).filter(document=>document.verificationStatus==='VERIFIED'),[scheme.id,scheme.checklistDocuments]);
  const checklistManifest=scheme.documentChecklist||{version:1 as const,status:'NOT_RESEARCHED' as const,documents:[]};
  const hasComponentScopedDocuments=scheme.id==='pm-kusum'&&checklistManifest.documents.some(document=>document.component!==null);
  const checklistDocuments=useMemo(
    ()=>filterChecklistDocuments(scheme.id,selectedChecklistComponent,allChecklistDocuments),
    [scheme.id,selectedChecklistComponent,allChecklistDocuments],
  );
  const unverifiedChecklistDocuments=useMemo(
    ()=>filterChecklistDocuments(
      scheme.id,
      selectedChecklistComponent,
      checklistManifest.documents.filter(document=>document.verificationStatus!=='VERIFIED'),
    ),
    [scheme.id,selectedChecklistComponent,checklistManifest.documents],
  );
  const mandatoryDocuments=checklistDocuments.filter(document=>document.category==='MANDATORY');
  const conditionalDocuments=checklistDocuments.filter(document=>document.category==='CONDITIONAL');
  const showChecklistProgress=!hasComponentScopedDocuments||selectedChecklistComponent!==null;
  const hasSelectedComponentDocuments=selectedChecklistComponent!==null&&allChecklistDocuments.some(document=>document.component===selectedChecklistComponent);
  const steps=kn?scheme.applicationStepsKn:scheme.applicationSteps;
  const resultLabel=(r:Condition['result'])=>kn?({match:'ಹೊಂದಾಣಿಕೆ',mismatch:'ಹೊಂದಿಕೆಯಾಗಿಲ್ಲ',unknown:'ಪರಿಶೀಲನೆ ಅಗತ್ಯ',not_applicable:'ಅನ್ವಯಿಸುವುದಿಲ್ಲ'}[r]):({match:'Match',mismatch:'Mismatch',unknown:'Unknown / verify',not_applicable:'Not applicable'}[r]);
  const assessmentLabel=(status:'eligible'|'not_eligible'|'unknown')=>kn
    ?status==='eligible'?'ಅರ್ಹ':status==='not_eligible'?'ಅರ್ಹರಲ್ಲ':'ಅಜ್ಞಾತ / ಪರಿಶೀಲನೆ ಅಗತ್ಯ'
    :eligibilityLabel(status);
  const assessmentExplanation=(status:'eligible'|'not_eligible'|'unknown')=>kn
    ?status==='eligible'?'ಲಭ್ಯವಿರುವ ರೈತ ಪ್ರೊಫೈಲ್ ವಿವರಗಳು ಪರಿಶೀಲಿತ ಅಗತ್ಯ ಷರತ್ತುಗಳನ್ನು ಪೂರೈಸುತ್ತವೆ. ಇದು ಪ್ರಾಥಮಿಕ ಮಾಹಿತಿ ಮಾತ್ರ.':status==='not_eligible'?'ನಿರ್ದಿಷ್ಟ ಪರಿಶೀಲಿತ ಅಗತ್ಯ ಷರತ್ತು ಪೂರೈಸಿಲ್ಲ. ಅಂತಿಮ ನಿರ್ಧಾರವನ್ನು ಸಂಬಂಧಿತ ಸರ್ಕಾರಿ ಇಲಾಖೆ ಮಾಡುತ್ತದೆ.':'ಅರ್ಹತೆಯನ್ನು ನಿರ್ಧರಿಸಲು ಸಾಕಷ್ಟು ರೈತ ಮಾಹಿತಿ ಅಥವಾ ಪರಿಶೀಲಿತ ಷರತ್ತುಗಳು ಲಭ್ಯವಿಲ್ಲ.'
    :status==='eligible'?'The available farmer profile information satisfies the verified required conditions. This is preliminary guidance.':status==='not_eligible'?'A specified verified required condition is not satisfied. The responsible government department makes the final decision.':'There is insufficient farmer information or verified conditions to determine eligibility.';
  const assessmentConditionExplanation=(explanation:string)=>kn?({
    'This additional catalogue condition is not used to determine the overall eligibility result.':'ಈ ಹೆಚ್ಚುವರಿ ಷರತ್ತು ಒಟ್ಟಾರೆ ಅರ್ಹತಾ ಫಲಿತಾಂಶವನ್ನು ನಿರ್ಧರಿಸುವುದಿಲ್ಲ.',
    'The available profile information satisfies this verified condition.':'ಲಭ್ಯವಿರುವ ಮಾಹಿತಿ ಈ ಪರಿಶೀಲಿತ ಷರತ್ತನ್ನು ಪೂರೈಸುತ್ತದೆ.',
    'The available profile information does not satisfy this verified condition.':'ಲಭ್ಯವಿರುವ ಮಾಹಿತಿ ಈ ಪರಿಶೀಲಿತ ಷರತ್ತನ್ನು ಪೂರೈಸುವುದಿಲ್ಲ.',
    'More information or current verification is needed to assess this condition.':'ಈ ಷರತ್ತನ್ನು ಅಳೆಯಲು ಹೆಚ್ಚಿನ ಮಾಹಿತಿ ಅಥವಾ ಪ್ರಸ್ತುತ ಪರಿಶೀಲನೆ ಅಗತ್ಯ.',
    'More information is needed to assess this additional requirement.':'ಈ ಹೆಚ್ಚುವರಿ ಅವಶ್ಯಕತೆಯನ್ನು ಮೌಲ್ಯಮಾಪನ ಮಾಡಲು ಹೆಚ್ಚಿನ ಮಾಹಿತಿ ಅಗತ್ಯ.',
  }[explanation]||explanation):explanation;
  const missingAssessmentExplanation=kn
    ?'ರೈತ-ನಿರ್ದಿಷ್ಟ ಮೌಲ್ಯಮಾಪನ ಲಭ್ಯವಿಲ್ಲ. ಈ ಯೋಜನೆಯ ಅರ್ಹತೆಯನ್ನು ಮೌಲ್ಯಮಾಪನ ಮಾಡಲು ರೈತ ಪ್ರೊಫೈಲ್ ಸಲ್ಲಿಸಿ.'
    :'No farmer-specific assessment is available. Submit a farmer profile to evaluate this scheme.';
  const missingConditionExplanation=kn
    ?'ಈ ಫಲಿತಾಂಶಕ್ಕೆ ಷರತ್ತು-ವಾರು ಮೌಲ್ಯಮಾಪನ ವಿವರಗಳು ಲಭ್ಯವಿಲ್ಲ.'
    :'No condition-wise assessment details are available for this result.';
  const sourceVerificationLabel=(status:string)=>status==='verified'?(kn?'ಪರಿಶೀಲಿಸಲಾಗಿದೆ':'Verified'):status==='archived'?(kn?'ಆರ್ಕೈವ್ ಮಾಡಲಾಗಿದೆ':'Archived'):(kn?'ಪರಿಶೀಲನೆ ಅಗತ್ಯ':'Needs Review');
  const checklistStatusMessage=(status:ChecklistManifestStatus)=>kn
    ?status==='NOT_RESEARCHED'?'ಈ ಯೋಜನೆಯ ದಾಖಲೆ ಅವಶ್ಯಕತೆಗಳನ್ನು ಇನ್ನೂ ಸಂಶೋಧಿಸಿ ದೃಢಪಡಿಸಲಾಗಿಲ್ಲ.':
      status==='RESEARCH_IN_PROGRESS'?'ಅಧಿಕೃತ ದಾಖಲೆ ಅವಶ್ಯಕತೆಗಳ ಪರಿಶೀಲನೆ ಮುಂದುವರಿದಿದೆ. ದೃಢೀಕೃತ ದಾಖಲೆಗಳು ಈಗ ಲಭ್ಯವಿಲ್ಲ.':
      status==='NO_CONFIRMED_ITEMS'?'ಈ ಯೋಜನೆಗೆ ಅಧಿಕೃತ ಮೂಲಗಳಿಂದ ಯಾವುದೇ ದಾಖಲೆ ಅವಶ್ಯಕತೆ ದೃಢಪಡಿಸಲಾಗಿಲ್ಲ.':
      'ಕ್ಯಾಟಲಾಗ್‌ನಲ್ಲಿ ದೃಢೀಕೃತ ದಾಖಲೆಗಳನ್ನು ಪ್ರದರ್ಶಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ಅಧಿಕೃತ ಮೂಲವನ್ನು ಪರಿಶೀಲಿಸಿ.'
    :status==='NOT_RESEARCHED'?'Document requirements have not yet been researched and confirmed for this scheme.':
      status==='RESEARCH_IN_PROGRESS'?'Official document requirements are still being verified. No documents are available as confirmed checklist items.':
      status==='NO_CONFIRMED_ITEMS'?'No document requirements have been confirmed from official sources for this scheme.':
      'No valid confirmed documents are available in this catalogue entry. Check the official source.';
  const componentLabel=(component:ChecklistComponent)=>kn
    ?component==='C-IPS'?'ಘಟಕ C (IPS)':component==='C-FLS'?'ಘಟಕ C (FLS)':`ಘಟಕ ${component}`
    :component==='C-IPS'?'Component C (IPS)':component==='C-FLS'?'Component C (FLS)':`Component ${component}`;
  const renderChecklistDocument=(document:ChecklistDocumentView)=><article className="checklist-item" key={document.documentKey}>
    <label><input type="checkbox" checked={checklist[document.documentKey]===true} disabled={Boolean(savingDocument)} onChange={event=>void updateChecklist(document.documentKey,event.currentTarget.checked)}/><span>{kn?document.labelKn:document.label}<small>{checklist[document.documentKey]===true?(kn?'ಪೂರ್ಣಗೊಂಡಿದೆ':'Completed'):(kn?'ಬಾಕಿ':'Pending')}</small></span></label>
    <div className="checklist-document-meta">
      {document.component&&<small>{componentLabel(document.component)}</small>}
      {document.category==='CONDITIONAL'&&<p>{localizedConditionExplanation(document.conditionExplanation,document.conditionExplanationKn,lang)}</p>}
      {document.officialSourceUrl&&<a href={document.officialSourceUrl} target="_blank" rel="noreferrer">{kn?'ಅಧಿಕೃತ ಮೂಲ':'Official source'} ↗</a>}
      <small>{kn?'ಪರಿಶೀಲಿಸಲಾಗಿದೆ · ಕೊನೆಯ ಪರಿಶೀಲನೆ:':'Verified · Last verified:'} {document.lastVerifiedAt}</small>
    </div>
    {savingDocument===document.documentKey&&<small role="status">{kn?'ಉಳಿಸಲಾಗುತ್ತಿದೆ…':'Saving…'}</small>}
  </article>;

  useEffect(()=>{
    setSelectedChecklistComponent(null);
  },[scheme.id]);

  useEffect(()=>{
    let active=true;
    setChecklist({});
    setChecklistError('');
    setChecklistSaved(false);
    if(!accessToken||!checklistDocuments.length){setChecklistLoading(false);return()=>{active=false};}
    setChecklistLoading(true);
    fetch(apiUrl(`/api/me/schemes/${encodeURIComponent(scheme.id)}/checklist`),{headers:{Authorization:`Bearer ${accessToken}`}})
      .then(async response=>{
        const result=await response.json() as ChecklistResponse;
        if(!response.ok||!result.success)throw new Error(result.error|| (kn?'ಪಟ್ಟಿ ಲೋಡ್ ಆಗಲಿಲ್ಲ.':'Could not load your checklist.'));
        if(active){
          const saved:Record<string,boolean>={};
          for(const row of result.data||[])if(checklistDocuments.some(document=>document.documentKey===row.document_key))saved[row.document_key]=row.completed;
          setChecklist(saved);
        }
      })
      .catch(error=>{if(active)setChecklistError(error instanceof Error?error.message:(kn?'ಪಟ್ಟಿ ಲೋಡ್ ಆಗಲಿಲ್ಲ.':'Could not load your checklist.'));})
      .finally(()=>{if(active)setChecklistLoading(false);});
    return()=>{active=false};
  },[scheme.id,accessToken,checklistDocuments,kn]);

  async function updateChecklist(documentKey:string,completed:boolean){
    if(!accessToken)return;
    setSavingDocument(documentKey);
    setChecklistError('');
    setChecklistSaved(false);
    try{
      const response=await fetch(apiUrl(`/api/me/schemes/${encodeURIComponent(scheme.id)}/checklist`),{
        method:'PATCH',
        headers:{'Content-Type':'application/json',Authorization:`Bearer ${accessToken}`},
        body:JSON.stringify({documentKey,completed}),
      });
      const result=await response.json() as {success:boolean;error?:string;data?:{document_key:string;completed:boolean}};
      if(!response.ok||!result.success||result.data?.document_key!==documentKey)throw new Error(result.error||(kn?'ಪಟ್ಟಿ ಉಳಿಸಲಾಗಲಿಲ್ಲ.':'Could not save your checklist.'));
      setChecklist(current=>({...current,[documentKey]:result.data!.completed}));
      setChecklistSaved(true);
    }catch(error){
      setChecklistError(error instanceof Error?error.message:(kn?'ಪಟ್ಟಿ ಉಳಿಸಲಾಗಲಿಲ್ಲ.':'Could not save your checklist.'));
    }finally{
      setSavingDocument('');
    }
  }

  const completedCount=mandatoryDocuments.filter(document=>checklist[document.documentKey]===true).length;
  const pendingCount=mandatoryDocuments.length-completedCount;
  const completionPercent=mandatoryDocuments.length?Math.round(completedCount/mandatoryDocuments.length*100):0;

  return <div className="detail-tools">
    <section className="detail-panel"><h2>{kn?'ಅರ್ಹತಾ ಮೌಲ್ಯಮಾಪನ':'Eligibility assessment'} · {assessmentLabel(safeConditionState(assessment?.status))}</h2><p className="soft-note">{assessment?(kn?assessmentExplanation(safeConditionState(assessment.status)):assessment.reason||assessmentExplanation(safeConditionState(assessment.status))):missingAssessmentExplanation}</p>{assessment?.conditions?.length?<div className="condition-list">{assessment.conditions.map(c=><article className="condition-row" key={c.id}><div className="card-top"><b>{c.label}</b><span className={'badge '+(eligibilityConditionBadge(c.required,c.status,lang).state||'')}>{eligibilityConditionBadge(c.required,c.status,lang).label}</span></div><p>{c.description}</p><p><b>{kn?'ನಿಮ್ಮ ಮಾಹಿತಿ':'Your information'}:</b> {c.profileValue==='Not provided'?(kn?'ನೀಡಿಲ್ಲ':'Not provided'):c.profileValue} · <b>{kn?'ಕ್ಯಾಟಲಾಗ್ ಷರತ್ತು':'Catalogue condition'}:</b> {Array.isArray(c.requiredValue)?c.requiredValue.join(', '):String(c.requiredValue??(kn?'ನಿರ್ದಿಷ್ಟಪಡಿಸಿಲ್ಲ':'Not specified'))}</p><p>{kn?'ಷರತ್ತು ಪರಿಶೀಲನೆ':'Condition verification'}: {sourceVerificationLabel(c.verificationStatus)}{c.lastVerifiedAt?` · ${kn?'ದಿನಾಂಕ':'Date'}: ${c.lastVerifiedAt}`:` · ${kn?'ದಿನಾಂಕ ಲಭ್ಯವಿಲ್ಲ':'Date unavailable'}`}</p><p>{assessmentConditionExplanation(c.explanation)}</p>{c.sourceUrl&&<a href={c.sourceUrl} target="_blank" rel="noreferrer">{kn?'ಅಧಿಕೃತ ಮೂಲ':'Official source'} ↗</a>}</article>)}</div>:assessment?<p className="checklist-empty">{missingConditionExplanation}</p>:null}</section>
    <section className="detail-panel"><h2>{kn?'ಪ್ರೊಫೈಲ್ ಹೊಂದಾಣಿಕೆ ಅಂಶಗಳು':'Profile match factors'}</h2><p className="soft-note">{kn?'ಇವು ಕ್ಯಾಟಲಾಗ್ ಹೋಲಿಕೆಗಳು ಮಾತ್ರ; ಅಧಿಕೃತ ಅರ್ಹತಾ ನಿರ್ಧಾರವಲ್ಲ.':'These are catalogue comparisons only, not an official eligibility decision.'}</p>{conditions?.length?<div className="condition-list">{conditions.map(c=><article className="condition-row" key={c.id}><div className="card-top"><b>{kn?({state:'ರಾಜ್ಯ',district:'ಜಿಲ್ಲೆ',crops:'ಬೆಳೆಗಳು',landholdingStatus:'ಭೂಹಿಡುವಳಿ ಸ್ಥಿತಿ',landSize:'ಭೂ ವಿಸ್ತೀರ್ಣ',familyExclusions:'ಕುಟುಂಬ ಮತ್ತು ಹೊರತಾಗುವ ನಿಯಮಗಳು',verification:'ಪ್ರಸ್ತುತ ಲಭ್ಯತೆ'}[c.id]||c.label):c.label}</b><span className={'badge '+c.result}>{resultLabel(c.result)}</span></div><p><b>{kn?'ನಿಮ್ಮ ವಿವರ:':'Your profile:'}</b> {c.profileValue} · <b>{kn?'ಷರತ್ತು:':'Requirement:'}</b> {c.requirement}</p><p>{kn?({state:c.result==='match'?'ಆಯ್ಕೆ ಮಾಡಿದ ರಾಜ್ಯವು ಕ್ಯಾಟಲಾಗ್‌ನಲ್ಲಿ ಇದೆ.':'ಆಯ್ಕೆ ಮಾಡಿದ ರಾಜ್ಯವು ಕ್ಯಾಟಲಾಗ್‌ನಲ್ಲಿ ಇಲ್ಲ.',district:c.result==='unknown'?'ಪ್ರಸ್ತುತ ಋತುವಿನ ಜಿಲ್ಲೆ ಅಧಿಸೂಚನೆಯನ್ನು ಅಧಿಕೃತ ಪೋರ್ಟಲ್‌ನಲ್ಲಿ ಪರಿಶೀಲಿಸಿ.':'ಜಿಲ್ಲೆಯ ನಿಯಮವನ್ನು ಕ್ಯಾಟಲಾಗ್ ದಾಖಲೆಯಿಂದ ಪರಿಶೀಲಿಸಲಾಗಿದೆ.',crops:c.result==='unknown'?'ಪ್ರಸ್ತುತ ಋತುವಿನ ಬೆಳೆ ಅಧಿಸೂಚನೆಯನ್ನು ಅಧಿಕೃತ ಪೋರ್ಟಲ್‌ನಲ್ಲಿ ಪರಿಶೀಲಿಸಿ.':'ಬೆಳೆ ನಿಯಮವನ್ನು ಕ್ಯಾಟಲಾಗ್ ದಾಖಲೆಯಿಂದ ಪರಿಶೀಲಿಸಲಾಗಿದೆ.',landholdingStatus:'ಭೂಹಿಡುವಳಿ ಮತ್ತು ರಾಜ್ಯ ನಿಯಮಗಳು ಇನ್ನೂ ಪರಿಶೀಲನೆಗೆ ಒಳಪಟ್ಟಿವೆ.',landSize:'ಪ್ರಸ್ತುತ ಭೂ ಮಿತಿಯನ್ನು ಈ ಕ್ಯಾಟಲಾಗ್ ದೃಢಪಡಿಸುವುದಿಲ್ಲ.',familyExclusions:'ಈ ವಿವರವನ್ನು ಪ್ರೊಫೈಲ್‌ನಲ್ಲಿ ಸಂಗ್ರಹಿಸುವುದಿಲ್ಲ; ಅಧಿಕೃತ ಮೂಲದಲ್ಲಿ ಪರಿಶೀಲಿಸಿ.',verification:'ಪ್ರಸ್ತುತ ಯೋಜನೆ ಲಭ್ಯತೆಯನ್ನು ಅಧಿಕೃತವಾಗಿ ಪರಿಶೀಲಿಸಿ.'}[c.id]||c.explanation):c.explanation}</p><a href={c.sourceUrl} target="_blank" rel="noreferrer">{kn?'ಮೂಲ ಪರಿಶೀಲಿಸಿ':'Check source'} ↗</a></article>)}</div>:<p>{kn?'ಪ್ರೊಫೈಲ್ ಸಲ್ಲಿಸಿದ ನಂತರ ಈ ಯೋಜನೆಗೆ ಹೊಂದಾಣಿಕೆ ವಿವರಗಳು ಇಲ್ಲಿ ಕಾಣಿಸುತ್ತವೆ.':'Submit a farmer profile to see catalogue comparisons for this scheme.'}</p>}<p className="soft-note">{kn?'ಅಂತಿಮ ಅರ್ಹತೆಯನ್ನು ಸಂಬಂಧಿತ ಸರ್ಕಾರಿ ಇಲಾಖೆ ನಿರ್ಧರಿಸುತ್ತದೆ.':'Final eligibility is decided by the relevant government authority.'}</p></section>
    <section className="detail-panel"><h2>{kn?'ದಾಖಲೆ ಸಿದ್ಧತಾ ಪಟ್ಟಿ':'Document preparation checklist'}</h2>
      {hasComponentScopedDocuments&&<label className="checklist-component-select">{kn?'PM-KUSUM ಘಟಕ ಆಯ್ಕೆಮಾಡಿ':'Choose PM-KUSUM component'}<select value={selectedChecklistComponent||''} onChange={event=>{const value=event.currentTarget.value;setSelectedChecklistComponent(value==='A'||value==='B'||value==='C-IPS'||value==='C-FLS'?value:null)}}><option value="">{kn?'ಘಟಕ ಆಯ್ಕೆಮಾಡಿ':'Select a component'}</option><option value="A">{componentLabel('A')}</option><option value="B">{componentLabel('B')}</option><option value="C-IPS">{componentLabel('C-IPS')}</option><option value="C-FLS">{componentLabel('C-FLS')}</option></select></label>}
      {hasComponentScopedDocuments&&selectedChecklistComponent===null&&<p className="checklist-empty" role="status">{kn?'ಘಟಕ-ನಿರ್ದಿಷ್ಟ ದಾಖಲೆಗಳನ್ನು ನೋಡಲು PM-KUSUM ಘಟಕವನ್ನು ಆಯ್ಕೆಮಾಡಿ. ಘಟಕವನ್ನು ಊಹಿಸಲಾಗುವುದಿಲ್ಲ.':'Select your PM-KUSUM component to view component-specific documents. No component is assumed.'}</p>}
      {!checklistDocuments.length&&(!hasComponentScopedDocuments||allChecklistDocuments.length===0)&&<p className="checklist-empty">{checklistStatusMessage(checklistManifest.status)}</p>}
      {!checklistDocuments.length&&hasComponentScopedDocuments&&selectedChecklistComponent!==null&&!hasSelectedComponentDocuments&&<p className="checklist-empty">{kn?'ಈ ಘಟಕಕ್ಕೆ ದೃಢೀಕೃತ ದಾಖಲೆಗಳು ಲಭ್ಯವಿಲ್ಲ.':'No confirmed documents are available for this component.'}</p>}
      {checklistDocuments.length>0&&!accessToken&&<div className="checklist-empty"><p>{kn?'ನಿಮ್ಮ ಪಟ್ಟಿಯನ್ನು ಖಾಸಗಿಯಾಗಿ ಉಳಿಸಲು ಸೈನ್ ಇನ್ ಮಾಡಿ.':'Sign in to save your checklist privately to your account.'}</p><button className="secondary-button" type="button" onClick={onSignIn}>{kn?'ಸೈನ್ ಇನ್':'Sign in'}</button></div>}
      {checklistDocuments.length>0&&accessToken&&checklistLoading&&<p role="status">{kn?'ನಿಮ್ಮ ಪಟ್ಟಿ ಲೋಡ್ ಆಗುತ್ತಿದೆ…':'Loading your checklist…'}</p>}
      {checklistDocuments.length>0&&accessToken&&checklistError&&<p className="checklist-error" role="alert">{checklistError}</p>}
      {checklistDocuments.length>0&&accessToken&&!checklistLoading&&!checklistError&&<>
        {mandatoryDocuments.length>0&&showChecklistProgress&&<><div className="checklist-summary"><span>{kn?'ಒಟ್ಟು ಕಡ್ಡಾಯ ದಾಖಲೆಗಳು':'Total mandatory documents'}: {mandatoryDocuments.length}</span><span>{kn?'ಪೂರ್ಣ':'Completed'}: {completedCount}</span><span>{kn?'ಬಾಕಿ':'Pending'}: {pendingCount}</span><span>{kn?'ಪೂರ್ಣತೆ':'Complete'}: {completionPercent}%</span></div>
        <div className="checklist-progress" role="progressbar" aria-label={kn?'ಕಡ್ಡಾಯ ದಾಖಲೆಗಳ ಪಟ್ಟಿ ಪೂರ್ಣತೆ':'Mandatory document checklist completion'} aria-valuemin={0} aria-valuemax={100} aria-valuenow={completionPercent}><span style={{width:`${completionPercent}%`}}/></div></>}
        {mandatoryDocuments.length>0&&<div className="checklist-group"><h3>{kn?'ಕಡ್ಡಾಯ ದಾಖಲೆಗಳು':'Mandatory documents'}</h3>{mandatoryDocuments.map(renderChecklistDocument)}</div>}
        {conditionalDocuments.length>0&&<div className="checklist-group"><h3>{kn?'ಷರತ್ತುಬದ್ಧ ದಾಖಲೆಗಳು':'Conditional documents'}</h3><p className="soft-note">{kn?'ದಾಖಲೆಯನ್ನು ಸಿದ್ಧಪಡಿಸುವ ಮೊದಲು ಪ್ರತಿ ಷರತ್ತು ನಿಮಗೆ ಅನ್ವಯಿಸುತ್ತದೆಯೇ ಎಂದು ಪರಿಶೀಲಿಸಿ.':'Check each explanation to determine whether the condition applies before preparing the document.'}</p>{conditionalDocuments.map(renderChecklistDocument)}</div>}
        {checklistSaved&&<p className="checklist-saved" role="status">{kn?'ಪಟ್ಟಿ ಉಳಿಸಲಾಗಿದೆ.':'Checklist saved.'}</p>}
        {checklistError&&<p className="checklist-error" role="alert">{checklistError}</p>}
      </>}
      {unverifiedChecklistDocuments.length>0&&<div className="checklist-unverified"><p>{kn?'ಕೆಳಗಿನ ಅಂಶಗಳು ಅಧಿಕೃತವಾಗಿ ದೃಢೀಕರಿಸಿಲ್ಲ; ಅವುಗಳನ್ನು ಕಡ್ಡಾಯ ದಾಖಲೆಗಳೆಂದು ಪರಿಗಣಿಸಬೇಡಿ.':'The following catalogue entries are not officially confirmed and are not actionable checklist items.'}</p>{unverifiedChecklistDocuments.map(document=><article key={document.documentKey}><b>{kn?document.labelKn:document.label}</b><small>{document.verificationStatus==='NEEDS_VERIFICATION'?(kn?'ಪರಿಶೀಲನೆ ಅಗತ್ಯ':'Needs verification'):(kn?'ದೃಢೀಕರಿಸಿಲ್ಲ':'Unverified')}</small>{document.component&&<small>{componentLabel(document.component)}</small>}{document.category==='CONDITIONAL'&&<p>{localizedConditionExplanation(document.conditionExplanation,document.conditionExplanationKn,lang)}</p>}{document.officialSourceUrl&&<a href={document.officialSourceUrl} target="_blank" rel="noreferrer">{kn?'ಮೂಲ':'Source'} ↗</a>}{document.lastVerifiedAt&&<small>{kn?'ಕೊನೆಯ ಪರಿಶೀಲನೆ:':'Last verified:'} {document.lastVerifiedAt}</small>}</article>)}</div>}
    </section>
    <section className="detail-panel"><h2>{kn?'ಅರ್ಜಿ ಸಲ್ಲಿಸುವ ಹಂತಗಳು':'Application guidance'}</h2><ol>{steps.map((step,i)=><li key={i}>{step}</li>)}</ol><p className="soft-note">{kn?'ಅರ್ಜಿ ವಿಧಾನ ಬದಲಾಗಿರಬಹುದು. ಅರ್ಜಿ ಸಲ್ಲಿಸುವ ಮೊದಲು ಅಧಿಕೃತ ಪೋರ್ಟಲ್‌ನಲ್ಲಿ ಪ್ರಸ್ತುತ ಸೂಚನೆಗಳನ್ನು ದೃಢಪಡಿಸಿ.':'Application procedures may change. Confirm the current instructions on the official portal before applying.'}</p><a className="primary anchor" href={scheme.officialUrl} target="_blank" rel="noreferrer">{kn?'ಅಧಿಕೃತ ಅರ್ಜಿ / ಮಾಹಿತಿ ಪೋರ್ಟಲ್ ತೆರೆಯಿರಿ':'Open official application / information portal'} ↗</a></section>
  </div>;
}
