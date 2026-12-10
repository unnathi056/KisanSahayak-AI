import { Suspense, lazy, useEffect, useState } from 'react';
import { SchemeCatalogue, SchemeDetailTools, type Scheme } from './SchemePanels';
import AssistantAnswer from './AssistantAnswer';
import HomepageAssistant from './HomepageAssistant';
import { answerWithSource, askAssistant } from './aiChat';
import { apiUrl } from './api';
import type { Recommendation } from './recommendations';
import { getSchemeLastVerifiedAt, getSchemeVerificationStatus, schemeVerificationLabel } from './schemeVerification';
import { getGeneralDocumentGuidanceNotice } from './checklistView';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './supabaseClient';
import { isLandholdingStatus, isValidLandSize, type LandholdingStatus } from './profileValidation';

const AccountArea=lazy(()=>import('./AccountArea'));
const NotificationsPage=lazy(()=>import('./NotificationsPage'));
type Lang='en'|'kn';
type ProfileForm={state:string;district:string;landSize:string;landUnit:'acres'|'hectares';landholdingType:LandholdingStatus};
type Result=Recommendation;
type ProfileErrors={district?:string;crops?:string;landSize?:string};
type AppPage='home'|'profile'|'results'|'detail'|'catalog'|'account'|'notifications';
type DetailOrigin='account'|'catalog'|'results'|'notifications';
type AccountFocus='home'|'dashboard'|'profile';
type AppHistoryState={kisanSahayak?:boolean;page?:AppPage;backPage?:AppPage;detailOrigin?:DetailOrigin;accountFocus?:AccountFocus};
const appPages:AppPage[]=['home','profile','results','detail','catalog','account','notifications'];
const detailOrigins:DetailOrigin[]=['account','catalog','results','notifications'];
function readAppRoute():{page:AppPage;detailOrigin:DetailOrigin;accountFocus:AccountFocus;schemeId:string|null}{const params=new URLSearchParams(window.location.search);const page=params.get('page');const origin=params.get('from');const focus=params.get('focus');return{page:appPages.includes(page as AppPage)?page as AppPage:'home',detailOrigin:detailOrigins.includes(origin as DetailOrigin)?origin as DetailOrigin:'catalog',accountFocus:focus==='profile'?'profile':focus==='dashboard'?'dashboard':'home',schemeId:params.get('scheme')};}
const t={en:{tag:'FARMER SCHEME DISCOVERY',title:'Find Support for Your Farm',sub:'Explore government schemes that may fit your farming profile. Get clear guidance, then verify details with official sources.',start:'Check My Schemes',how:'How it works',step1:'Share your farm profile',step2:'See possible matches',step3:'Verify on official portals',state:'State',district:'District',crops:'Crops you grow',cropHint:'Add one or more crops',land:'Land size',unit:'Unit',acres:'Acres',hectares:'Hectares',holding:'Landholding status',select:'Select',owner:'I own/hold agricultural land',tenant:'Tenant / sharecropper',unknown:'Not sure / prefer not to say',find:'Find schemes',back:'Back',results:'Your scheme guidance',resultsSub:'These are preliminary matches based on the available catalogue, not a guarantee of eligibility.',noResults:'No scheme results yet. Submit your profile to see guidance.',details:'View details',official:'Visit official website',eligibility:'Eligibility guidance',benefits:'Benefits listed by source',docs:'Documents',steps:'How to apply',source:'Official source',verified:'Last verified date',disclaimer:'This is an independent discovery tool, not a government service. Final eligibility, documents, dates, benefits and approval are determined by the responsible department.',review:'Needs verification',likely:'Likely match',potential:'Potential match',notmatched:'Not matched',missing:'Confirm these details',ask:'Ask about this scheme',question:'Type your question…',send:'Ask',assistant:'Scheme assistant',answer:'Answer',home:'Home',profile:'Farmer Profile',language:'Language',error:'Could not load data. Check that both app services are running.',required:'Please complete the required fields.',landError:'Enter a valid land size of 0 or more.',cropAdd:'Add crop',remove:'Remove',description:'About this scheme',freshness:'Always confirm current rules on the official portal.'},kn:{tag:'ರೈತ ಯೋಜನೆ ಹುಡುಕಾಟ',title:'ನಿಮ್ಮ ಕೃಷಿಗೆ ನೆರವು ಹುಡುಕಿ.',sub:'ನಿಮ್ಮ ಕೃಷಿ ಪ್ರೊಫೈಲ್‌ಗೆ ಹೊಂದಬಹುದಾದ ಸರ್ಕಾರಿ ಯೋಜನೆಗಳನ್ನು ನೋಡಿ. ಸರಳ ಮಾರ್ಗದರ್ಶನ ಪಡೆದು ಅಧಿಕೃತ ಮೂಲಗಳಲ್ಲಿ ವಿವರ ದೃಢಪಡಿಸಿ.',start:'ನನ್ನ ಯೋಜನೆಗಳನ್ನು ನೋಡಿ',how:'ಇದು ಹೇಗೆ ಕೆಲಸ ಮಾಡುತ್ತದೆ',step1:'ನಿಮ್ಮ ಕೃಷಿ ವಿವರ ನೀಡಿ',step2:'ಸಂಭಾವ್ಯ ಹೊಂದಾಣಿಕೆ ನೋಡಿ',step3:'ಅಧಿಕೃತ ಪೋರ್ಟಲ್‌ನಲ್ಲಿ ದೃಢಪಡಿಸಿ',state:'ರಾಜ್ಯ',district:'ಜಿಲ್ಲೆ',crops:'ನೀವು ಬೆಳೆಯುವ ಬೆಳೆಗಳು',cropHint:'ಒಂದು ಅಥವಾ ಹೆಚ್ಚು ಬೆಳೆ ಸೇರಿಸಿ',land:'ಭೂಮಿಯ ವಿಸ್ತೀರ್ಣ',unit:'ಘಟಕ',acres:'ಎಕರೆ',hectares:'ಹೆಕ್ಟೇರ್',holding:'ಭೂಹಿಡುವಳಿ ಸ್ಥಿತಿ',select:'ಆಯ್ಕೆಮಾಡಿ',owner:'ನಾನು ಕೃಷಿ ಭೂಮಿ ಹೊಂದಿದ್ದೇನೆ',tenant:'ಗೇಣಿದಾರ / ಹಂಚಿಕೆದಾರ',unknown:'ಖಚಿತವಿಲ್ಲ / ಹೇಳಲು ಇಷ್ಟವಿಲ್ಲ',find:'ಯೋಜನೆ ಹುಡುಕಿ',back:'ಹಿಂದೆ',results:'ನಿಮ್ಮ ಯೋಜನೆ ಮಾರ್ಗದರ್ಶನ',resultsSub:'ಲಭ್ಯ ಕ್ಯಾಟಲಾಗ್ ಆಧಾರಿತ ಪ್ರಾಥಮಿಕ ಹೊಂದಾಣಿಕೆಗಳು; ಅರ್ಹತೆಯ ಖಾತರಿ ಅಲ್ಲ.',noResults:'ಇನ್ನೂ ಫಲಿತಾಂಶವಿಲ್ಲ. ಮಾರ್ಗದರ್ಶನಕ್ಕಾಗಿ ಪ್ರೊಫೈಲ್ ಸಲ್ಲಿಸಿ.',details:'ವಿವರ ನೋಡಿ',official:'ಅಧಿಕೃತ ವೆಬ್‌ಸೈಟ್‌ಗೆ ಭೇಟಿ',eligibility:'ಅರ್ಹತೆ ಮಾರ್ಗದರ್ಶನ',benefits:'ಮೂಲದಲ್ಲಿ ಪಟ್ಟಿ ಮಾಡಿದ ಪ್ರಯೋಜನಗಳು',docs:'ದಾಖಲೆಗಳು',steps:'ಅರ್ಜಿ ಸಲ್ಲಿಸುವ ವಿಧಾನ',source:'ಅಧಿಕೃತ ಮೂಲ',verified:'ಕೊನೆಯ ಪರಿಶೀಲನೆ ದಿನಾಂಕ',disclaimer:'ಇದು ಸ್ವತಂತ್ರ ಮಾಹಿತಿ ಸಾಧನ; ಸರ್ಕಾರಿ ಸೇವೆಯಲ್ಲ. ಅಂತಿಮ ಅರ್ಹತೆ, ದಾಖಲೆ, ದಿನಾಂಕ, ಪ್ರಯೋಜನ ಮತ್ತು ಅನುಮೋದನೆಯನ್ನು ಸಂಬಂಧಿತ ಇಲಾಖೆ ನಿರ್ಧರಿಸುತ್ತದೆ.',review:'ಪರಿಶೀಲನೆ ಅಗತ್ಯ',likely:'ಸಂಭಾವ್ಯ ಹೊಂದಾಣಿಕೆ',potential:'ಹೊಂದಬಹುದಾದ ಯೋಜನೆ',notmatched:'ಹೊಂದಿಕೆಯಾಗಿಲ್ಲ',missing:'ಈ ವಿವರಗಳನ್ನು ದೃಢಪಡಿಸಿ',ask:'ಈ ಯೋಜನೆ ಬಗ್ಗೆ ಕೇಳಿ',question:'ನಿಮ್ಮ ಪ್ರಶ್ನೆ ಬರೆಯಿರಿ…',send:'ಕೇಳಿ',assistant:'ಯೋಜನೆ ಸಹಾಯಕ',answer:'ಉತ್ತರ',home:'ಮುಖಪುಟ',profile:'ರೈತ ಪ್ರೊಫೈಲ್',language:'ಭಾಷೆ',error:'ಡೇಟಾ ಲೋಡ್ ಆಗಲಿಲ್ಲ. ಎರಡೂ ಅಪ್ಲಿಕೇಶನ್ ಸೇವೆಗಳು ಚಾಲನೆಯಲ್ಲಿವೆಯೇ ಪರಿಶೀಲಿಸಿ.',required:'ಅಗತ್ಯ ವಿವರಗಳನ್ನು ಭರ್ತಿ ಮಾಡಿ.',landError:'0 ಅಥವಾ ಅದಕ್ಕಿಂತ ಹೆಚ್ಚಿನ ಸರಿಯಾದ ಭೂವಿಸ್ತೀರ್ಣ ನಮೂದಿಸಿ.',cropAdd:'ಬೆಳೆ ಸೇರಿಸಿ',remove:'ತೆಗೆದುಹಾಕಿ',description:'ಯೋಜನೆ ಬಗ್ಗೆ',freshness:'ಪ್ರಸ್ತುತ ನಿಯಮಗಳನ್ನು ಅಧಿಕೃತ ಪೋರ್ಟಲ್‌ನಲ್ಲಿ ದೃಢಪಡಿಸಿ.'}} as const;
const statusLabel=(s:string,l:Lang)=>s==='likely_match'?t[l].likely:s==='potential_match'?t[l].potential:s==='not_matched'?t[l].notmatched:t[l].review;
type RecommendationTranslationValues={state:string;district:string;crops:string[]};
// Kannada translations need review by a native speaker before public release.
const recommendationTranslations:Record<string,(values:RecommendationTranslationValues)=>string>={
 'The selected state is not listed in this scheme record.':values=>`ಆಯ್ಕೆ ಮಾಡಿದ ರಾಜ್ಯ (${values.state}) ಈ ಯೋಜನೆಯ ದಾಖಲೆಯಲ್ಲಿ ಪಟ್ಟಿ ಮಾಡಿಲ್ಲ.`,
 'The selected district is not listed for this scheme.':values=>`ಆಯ್ಕೆ ಮಾಡಿದ ಜಿಲ್ಲೆ (${values.district}) ಈ ಯೋಜನೆಗೆ ಪಟ್ಟಿ ಮಾಡಿಲ್ಲ.`,
 'The selected crops do not match the crops listed in this scheme record.':values=>`ಆಯ್ಕೆ ಮಾಡಿದ ಬೆಳೆಗಳು (${values.crops.join(', ')}) ಈ ಯೋಜನೆಯ ದಾಖಲೆಯಲ್ಲಿರುವ ಬೆಳೆಗಳಿಗೆ ಹೊಂದಿಕೆಯಾಗುವುದಿಲ್ಲ.`,
 'Crop-specific conditions are not defined in the catalogue.':()=> 'ಕ್ಯಾಟಲಾಗ್‌ನಲ್ಲಿ ಬೆಳೆ-ನಿರ್ದಿಷ್ಟ ಷರತ್ತುಗಳನ್ನು ನಿರ್ದಿಷ್ಟಪಡಿಸಿಲ್ಲ.',
 'The scheme is for eligible landholding farmer families.':()=> 'ಈ ಯೋಜನೆ ಅರ್ಹ ಭೂಹಿಡುವಳಿ ಹೊಂದಿರುವ ರೈತ ಕುಟುಂಬಗಳಿಗಾಗಿ.',
 'PM-KISAN is for landholding farmer families; tenant/sharecropper status does not match the landholding criterion in the official FAQ.':()=> 'PM-KISAN ಯೋಜನೆಯು ಭೂಹಿಡುವಳಿ ರೈತ ಕುಟುಂಬಗಳಿಗಾಗಿ; ಬಾಡಿಗೆದಾರ ಅಥವಾ ಹಂಚಿಕೆದಾರ ಸ್ಥಿತಿ ಅಧಿಕೃತ FAQಯಲ್ಲಿನ ಭೂಹಿಡುವಳಿ ಮಾನದಂಡಕ್ಕೆ ಹೊಂದಿಕೆಯಾಗುವುದಿಲ್ಲ.',
 'You indicated landholder status.':()=> 'ನೀವು ಭೂಹಿಡುವಳಿದಾರ ಸ್ಥಿತಿಯನ್ನು ಸೂಚಿಸಿದ್ದೀರಿ.',
 'Confirm landholding/family conditions and exclusion categories on the official portal.':()=> 'ಭೂಹಿಡುವಳಿ ಮತ್ತು ಕುಟುಂಬದ ಷರತ್ತುಗಳು ಹಾಗೂ ಹೊರತಾಗುವ ವರ್ಗಗಳನ್ನು ಅಧಿಕೃತ ಪೋರ್ಟಲ್‌ನಲ್ಲಿ ದೃಢಪಡಿಸಿ.',
 'The profile does not cover the scheme exclusion categories or government family verification.':()=> 'ಪ್ರೊಫೈಲ್‌ನಲ್ಲಿ ಯೋಜನೆಯ ಹೊರತಾಗುವ ವರ್ಗಗಳು ಅಥವಾ ಸರ್ಕಾರಿ ಕುಟುಂಬ ಪರಿಶೀಲನೆ ಒಳಗೊಂಡಿಲ್ಲ.',
 'The profile does not establish the current land-size rule; verify it on the official portal.':()=> 'ಪ್ರಸ್ತುತ ಭೂವಿಸ್ತೀರ್ಣ ನಿಯಮವನ್ನು ಈ ಪ್ರೊಫೈಲ್‌ನಿಂದ ದೃಢಪಡಿಸಲಾಗುವುದಿಲ್ಲ; ಅಧಿಕೃತ ಪೋರ್ಟಲ್‌ನಲ್ಲಿ ಪರಿಶೀಲಿಸಿ.',
 'Confirm that your crop and district are notified for the current season and that you have insurable interest.':()=> 'ಪ್ರಸ್ತುತ ಋತುವಿಗೆ ನಿಮ್ಮ ಬೆಳೆ ಮತ್ತು ಜಿಲ್ಲೆ ಅಧಿಸೂಚಿತವಾಗಿದೆಯೇ ಹಾಗೂ ವಿಮೆ ಮಾಡಬಹುದಾದ ಹಿತಾಸಕ್ತಿ ಇದೆಯೇ ದೃಢಪಡಿಸಿ.',
 'The scheme record needs current official verification.':()=> 'ಈ ಯೋಜನೆಯ ದಾಖಲೆಗೆ ಪ್ರಸ್ತುತ ಅಧಿಕೃತ ಪರಿಶೀಲನೆ ಅಗತ್ಯವಿದೆ.',
};
function translateRecommendationText(text:string,language:Lang,values:RecommendationTranslationValues):string{
 if(language!=='kn')return text;
 const exact=recommendationTranslations[text];
 if(exact)return exact(values);
 const location=/^Location matches the recorded availability: (.+)\.$/.exec(text);
 if(location)return `ಸ್ಥಳವು ದಾಖಲಿಸಿರುವ ಲಭ್ಯತೆಗೆ ಹೊಂದಿದೆ: ${location[1]}.`;
 const cropMatch=/^Crop matches: (.+)\.$/.exec(text);
 if(cropMatch)return `ಬೆಳೆ ಹೊಂದಾಣಿಕೆ: ${cropMatch[1]}.`;
 const landSize=/^Your reported land size is (.+?) (acres|hectares); (.+)\.$/.exec(text);
 if(landSize){
  const unit=landSize[2]==='acres'?'ಎಕರೆ':'ಹೆಕ್ಟೇರ್';
  const note=landSize[3].startsWith('the insured area')
   ? 'ವಿಮೆ ಮಾಡಲಾದ ಪ್ರದೇಶ ಮತ್ತು ಮಿತಿಗಳು ಪ್ರಸ್ತುತ ರಾಜ್ಯ ಅಧಿಸೂಚನೆಯನ್ನು ಅವಲಂಬಿಸಿವೆ.'
   : 'PM-KUSUM ನಿಯಮಗಳು ಘಟಕ ಮತ್ತು ಪ್ರಸ್ತುತ ರಾಜ್ಯ ಅನುಷ್ಠಾನವನ್ನು ಅವಲಂಬಿಸಿವೆ.';
  return `ನೀವು ವರದಿ ಮಾಡಿದ ಭೂವಿಸ್ತೀರ್ಣ ${landSize[1]} ${unit}; ${note}`;
 }
 return text;
}
export default function App(){
 const [lang,setLang]=useState<Lang>('en');
 const [page,setPageState]=useState<AppPage>('home');
 const [schemes,setSchemes]=useState<Scheme[]>([]),[results,setResults]=useState<Result[]>([]),[selected,setSelected]=useState<Scheme|null>(null),[selectedResult,setSelectedResult]=useState<Result|null>(null),[session,setSession]=useState<Session|null>(null),[authReady,setAuthReady]=useState(!supabase),[authView,setAuthView]=useState<'login'|'register'>('register'),[accountFocus,setAccountFocus]=useState<AccountFocus>('home'),[unreadCount,setUnreadCount]=useState(0),[recoveryMode,setRecoveryMode]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[profileErrors,setProfileErrors]=useState<ProfileErrors>({}),[crops,setCrops]=useState<string[]>([]),[cropInput,setCropInput]=useState(''),[chat,setChat]=useState<{q:string;a:string}[]>([]),[question,setQuestion]=useState('');
 const [form,setForm]=useState<ProfileForm>({state:'Karnataka',district:'',landSize:'',landUnit:'acres',landholdingType:'unknown'}); const x=t[lang]; const landlessLabel=lang==='en'?'I do not hold agricultural land':'ನನ್ನ ಬಳಿ ಕೃಷಿ ಭೂಮಿ ಇಲ್ಲ'; const landSizeError=lang==='en'?'Enter zero land for a landless profile; otherwise enter a value greater than zero.':'ಭೂಹೀನ ಪ್ರೊಫೈಲ್‌ಗೆ ಶೂನ್ಯ ನಮೂದಿಸಿ; ಇಲ್ಲದಿದ್ದರೆ ಶೂನ್ಯಕ್ಕಿಂತ ಹೆಚ್ಚಿನ ವಿಸ್ತೀರ್ಣ ನಮೂದಿಸಿ.';
 const [detailOrigin,setDetailOrigin]=useState<DetailOrigin>(()=>readAppRoute().detailOrigin);
 const [assistantOpenRequest,setAssistantOpenRequest]=useState(0);
 function navigate(destination:AppPage,options:{replace?:boolean;detailOrigin?:DetailOrigin;schemeId?:string;accountFocus?:AccountFocus}={}){
  const nextOrigin=options.detailOrigin||(destination==='detail'&&detailOrigins.includes(page as DetailOrigin)?page as DetailOrigin:detailOrigin);
  const params=new URLSearchParams(window.location.search);
  if(destination==='home')params.delete('page');else params.set('page',destination);
  if(destination==='detail'){params.set('scheme',options.schemeId||selected?.id||'');params.set('from',nextOrigin)}else{params.delete('scheme');params.delete('from')}
  if(destination==='account')params.set('focus',options.accountFocus||accountFocus);else params.delete('focus');
  const query=params.toString();
  const url=`${window.location.pathname}${query?`?${query}`:''}${window.location.hash}`;
  const state:AppHistoryState={kisanSahayak:true,page:destination,backPage:page,detailOrigin:nextOrigin,accountFocus:options.accountFocus||accountFocus};
  if(options.replace)window.history.replaceState(state,'',url);else if(destination!==page||(destination==='detail'&&options.schemeId!==selected?.id)||(destination==='account'&&options.accountFocus!==undefined&&options.accountFocus!==accountFocus))window.history.pushState(state,'',url);
  setPageState(destination);
  if(destination==='detail')setDetailOrigin(nextOrigin);
  if(destination==='account'&&options.accountFocus)setAccountFocus(options.accountFocus);
 }
 function setPage(destination:AppPage){
  if(page==='detail'&&(destination==='results'||destination==='catalog')){backTo(detailOrigin);return}
  navigate(destination)
 }
 function backTo(destination:AppPage){
  const current=window.history.state as AppHistoryState|null;
  if(current?.kisanSahayak&&current.backPage===destination){window.history.back();return}
  if(destination==='account')setAccountFocus('dashboard');
  navigate(destination,{replace:true,accountFocus:destination==='account'?'dashboard':undefined});
 }
 useEffect(()=>{
  const route=readAppRoute();
  setPageState(route.page);setDetailOrigin(route.detailOrigin);setAccountFocus(route.accountFocus);
  if(route.page==='account')setAuthView('login');
  const initialState=(window.history.state||{}) as AppHistoryState;
  window.history.replaceState({...initialState,kisanSahayak:true,page:route.page,detailOrigin:route.detailOrigin,accountFocus:route.accountFocus},'',window.location.href);
  const onPopState=()=>{const current=readAppRoute();setPageState(current.page);setDetailOrigin(current.detailOrigin);setAccountFocus(current.accountFocus)};
  window.addEventListener('popstate',onPopState);
  return()=>window.removeEventListener('popstate',onPopState);
 },[]);
 function changeLandholdingType(value:string){if(!isLandholdingStatus(value))return;setForm(current=>({...current,landholdingType:value,landSize:value==='landless'?'0':current.landholdingType==='landless'?'':current.landSize}));}
 useEffect(()=>{
    fetch(apiUrl('/api/schemes'))
      .then(r=>{
        if(!r.ok) throw new Error(`HTTP ${r.status}: ${r.statusText}`);
        return r.json();
      })
      .then(j=>{
        if(j.success) setSchemes(j.data);
        else {
          console.error('API returned scheme fetch error:', j.error);
          setError(x.error);
        }
      })
      .catch(err=>{
        console.error('Failed to load schemes from API:', err);
        setError(x.error);
      });
  },[]);
 useEffect(()=>{if(!supabase)return;let active=true;supabase.auth.getSession().then(({data})=>{if(active){setSession(data.session);setAuthReady(true)}}).catch(()=>{if(active)setAuthReady(true)});const {data:{subscription}}=supabase.auth.onAuthStateChange((event,next)=>{setSession(next);setAuthReady(true);if(event==='PASSWORD_RECOVERY'){setRecoveryMode(true);navigate('account',{replace:true})}if(event==='SIGNED_IN'){setRecoveryMode(false);setAccountFocus('home');navigate('account',{replace:true,accountFocus:'home'})}if(event==='SIGNED_OUT'){setRecoveryMode(false);setAuthView('login');navigate('home',{replace:true})}});return()=>{active=false;subscription.unsubscribe()}},[]);
 useEffect(()=>{
  if(!session){setUnreadCount(0);return}
  let active=true;
  const loadUnreadCount=async()=>{
   try{
    const response=await fetch(apiUrl('/api/me/notifications?status=unread'),{headers:{Authorization:'Bearer '+session.access_token}});
    const payload=await response.json();
    if(!response.ok||!payload.success)throw new Error(payload.error||'Could not refresh notification count.');
    if(active)setUnreadCount(payload.data.length);
   }catch(error){if(active)console.error('Could not refresh the unread notification count.',error)}
  };
  if(page!=='notifications')void loadUnreadCount();
  const timer=window.setInterval(()=>void loadUnreadCount(),30000);
  return()=>{active=false;window.clearInterval(timer)};
 },[session?.access_token,page]);
 useEffect(()=>{
  if(page==='notifications'&&authReady&&!session){setAuthView('login');navigate('account',{replace:true});return}
  if(page!=='detail'||!schemes.length)return;
  const {schemeId}=readAppRoute();
  const scheme=schemes.find(item=>item.id===schemeId);
  if(!scheme){navigate(session?'account':'catalog',{replace:true,accountFocus:'dashboard'});return}
  if(detailOrigin==='results'&&!results.length){navigate('detail',{replace:true,detailOrigin:'catalog',schemeId:scheme.id});return}
  setSelected(current=>current?.id===scheme.id?current:scheme);
  setSelectedResult(results.find(result=>result.schemeId===scheme.id)||null);
 },[page,authReady,session?.access_token,schemes,results,detailOrigin]);
 const addCrop=()=>{const c=cropInput.trim();if(c&&!crops.some(x=>x.toLowerCase()===c.toLowerCase()))setCrops([...crops,c]);setCropInput('');};
 async function submit(e:React.FormEvent){e.preventDefault();setError('');const size=Number(form.landSize);const next:ProfileErrors={};if(!form.district.trim())next.district=lang==='en'?'Enter your district.':'ನಿಮ್ಮ ಜಿಲ್ಲೆಯನ್ನು ನಮೂದಿಸಿ.';if(!crops.length)next.crops=lang==='en'?'Add at least one crop.':'ಕನಿಷ್ಠ ಒಂದು ಬೆಳೆಯನ್ನು ಸೇರಿಸಿ.';if(!form.landSize||!isValidLandSize(form.landholdingType,size))next.landSize=landSizeError;setProfileErrors(next);if(Object.keys(next).length)return;setBusy(true);try{const r=await fetch(apiUrl('/api/schemes/recommend'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...form,district:form.district.trim(),crops,landSize:size,language:lang})});const j=await r.json();if(!j.success)throw new Error(j.error);setResults(j.data);setPage('results');}catch(err){setError(err instanceof Error?err.message:x.error)}finally{setBusy(false)}}
 async function ask(){if(!selected||!question.trim())return;const q=question.trim();setQuestion('');setChat(old=>[...old,{q,a:'…'}]);try{const reply=await askAssistant(q,lang,selected.id);setChat(old=>[...old.slice(0,-1),{q,a:answerWithSource(reply)}]);}catch(error){setChat(old=>[...old.slice(0,-1),{q,a:error instanceof Error?error.message:x.error}]);}}
 const openDetail=(s:Scheme,result?:Result)=>{const origin=page==='account'||page==='catalog'||page==='results'||page==='notifications'?page:'catalog';setSelected(s);setSelectedResult(result||(origin==='results'?results.find(r=>r.schemeId===s.id):null)||null);setChat([]);navigate('detail',{detailOrigin:origin,schemeId:s.id})};
 const openAccount=(focus:AccountFocus='home')=>{if(!session)setAuthView('login');navigate('account',{accountFocus:focus})};
 const logOut=async()=>{if(!supabase)return;const {error}=await supabase.auth.signOut();if(error)setError(error.message)};
 const documentGuidanceNotice=getGeneralDocumentGuidanceNotice(
  Boolean(selected?.checklistDocuments?.some(document=>document.verificationStatus==='VERIFIED')),
  lang,
 );
 if(!authReady)return <div className="app-shell auth-loading" role="status">Loading your secure session…</div>;
 return <div className="app-shell"><header className="topbar">
   <button className="brand" onClick={()=>setPage('home')} aria-label="Kisan Sahayak home"><span className="brand-mark">✳</span><span>Kisan<span className="brand-light"> Sahayak</span></span></button>
   <nav aria-label="Main navigation">{session?<><button className={`dashboard-nav-item ${page==='account'&&accountFocus==='home'?'active':''}`} onClick={()=>openAccount('home')} aria-label={lang==='en'?'Home':'ಮುಖಪುಟ'}><span aria-hidden="true">⌂</span> {lang==='en'?'Home':'ಮುಖಪುಟ'}</button><button className={`dashboard-nav-item ${page==='account'&&accountFocus==='profile'?'active':''}`} onClick={()=>openAccount('profile')}>{x.profile}</button><button className={`dashboard-nav-item ${page==='account'&&accountFocus==='dashboard'?'active':''}`} onClick={()=>openAccount('dashboard')}>{lang==='en'?'Scheme Hub':'ಯೋಜನೆ ಕೇಂದ್ರ'}</button><button className={`dashboard-nav-item notification-nav ${page==='notifications'?'active':''}`} onClick={()=>setPage('notifications')} aria-label={'Notifications'+(unreadCount?', '+unreadCount+' unread':'')}><span aria-hidden="true">🔔</span> {lang==='en'?'Notifications':'ಅಧಿಸೂಚನೆಗಳು'}{unreadCount>0&&<span className="notification-badge">{unreadCount>99?'99+':unreadCount}</span>}</button><button onClick={()=>setAssistantOpenRequest(value=>value+1)}>{lang==='en'?'AI Chatbot':'AI ಸಹಾಯಕ'}</button></>:<button onClick={()=>setPage('catalog')}>{lang==='en'?'Browse schemes':'ಯೋಜನೆಗಳನ್ನು ನೋಡಿ'}</button>}</nav>
   <label className="language">{x.language}<select value={lang} onChange={e=>setLang(e.target.value as Lang)}><option value="en">English</option><option value="kn">ಕನ್ನಡ</option></select></label>
   <div className="header-actions">{session?<button className="secondary-button" onClick={logOut}>{lang==='en'?'Log out':'ಲಾಗ್ ಔಟ್'}</button>:<><button className="primary header-signup" onClick={()=>{setAuthView('register');setPage('account')}}>{lang==='en'?'Create account':'ಖಾತೆ ರಚಿಸಿ'}</button><button className="secondary-button header-signin" onClick={()=>{setAuthView('login');setPage('account')}}>{lang==='en'?'Sign in':'ಸೈನ್ ಇನ್'}</button></>}</div>
 </header>
 {error&&<div className="global-error" role="alert">{error}<button onClick={()=>setError('')}>×</button></div>}
 {page==='home'&&<main><section className="hero"><div className="hero-copy"><div className="eyebrow"><span className="eyebrow-dot"/>{x.tag}</div><h1>{x.title}</h1><p>{x.sub}</p><div className="hero-actions"><button className="primary" onClick={()=>{setAuthView('register');setPage('account')}}>{lang==='en'?'Create account':'ಖಾತೆ ರಚಿಸಿ'}<span>↗</span></button><button className="secondary-button" onClick={()=>{setAuthView('login');setPage('account')}}>{lang==='en'?'Sign in':'ಸೈನ್ ಇನ್'}</button></div><button className="text-link hero-discovery" onClick={()=>setPage('profile')}>{lang==='en'?'Explore schemes without an account':'ಖಾತೆಯಿಲ್ಲದೆ ಯೋಜನೆಗಳನ್ನು ನೋಡಿ'} →</button><div className="hero-note"><span>✓</span> Karnataka-focused · English and Kannada</div></div><div className="hero-art"><div className="sun"/><div className="field field-one"/><div className="field field-two"/><div className="field field-three"/><div className="art-label">ಶ್ರಮಕ್ಕೆ ತಕ್ಕ ಬೆಂಬಲ<br/><small>Support for every season</small></div></div></section><section className="how"><div className="section-heading"><div><span className="eyebrow">A CLEARER WAY FORWARD</span><h2>{x.how}</h2></div><span className="heading-rule"/></div><div className="steps-row"><article><b>01</b><div className="step-icon">⌕</div><h3>{x.step1}</h3></article><article><b>02</b><div className="step-icon">◉</div><h3>{x.step2}</h3></article><article><b>03</b><div className="step-icon">↗</div><h3>{x.step3}</h3></article></div></section><section className="trust"><span>✳</span><p>{x.disclaimer}</p></section></main>}
 <HomepageAssistant language={lang} onLanguageChange={setLang} authenticated={Boolean(session)} onSignIn={()=>{setAuthView('login');setPage('account')}} onDashboard={()=>openAccount('dashboard')} openRequest={assistantOpenRequest}/>
 {page==='profile'&&<main className="flow"><button className="back" onClick={()=>setPage('home')}>← {x.back}</button><div className="flow-head"><span className="eyebrow">STEP 01 / FARM PROFILE</span><h1>{x.profile}</h1><p>{lang==='en'?'Only share what is needed to find relevant guidance. Do not enter Aadhaar or bank details.':'ಸಂಬಂಧಿತ ಮಾರ್ಗದರ್ಶನಕ್ಕೆ ಅಗತ್ಯವಿರುವ ವಿವರಗಳನ್ನು ಮಾತ್ರ ನೀಡಿ. ಆಧಾರ್ ಅಥವಾ ಬ್ಯಾಂಕ್ ವಿವರಗಳನ್ನು ನಮೂದಿಸಬೇಡಿ.'}</p></div><form className="profile-form" onSubmit={submit}><div className="form-grid"><label>{x.state}<select value={form.state} onChange={e=>setForm({...form,state:e.target.value})}><option>Karnataka</option></select><small>{lang==='en'?'More states can be added when the catalogue has verified coverage.':'ಪರಿಶೀಲಿತ ಮಾಹಿತಿ ಲಭ್ಯವಾದಂತೆ ಇತರ ರಾಜ್ಯಗಳನ್ನು ಸೇರಿಸಲಾಗುತ್ತದೆ.'}</small></label><label>{x.district}<input value={form.district} onChange={e=>setForm({...form,district:e.target.value})} placeholder={lang==='en'?'e.g. Mysuru':'ಉದಾ. ಮೈಸೂರು'} required/></label><label className="full">{x.crops}<div className="chip-input">{crops.map(c=><span key={c} className="chip">{c}<button type="button" aria-label={x.remove} onClick={()=>setCrops(crops.filter(v=>v!==c))}>×</button></span>)}<input value={cropInput} onChange={e=>setCropInput(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();addCrop()}}} placeholder={x.cropHint}/><button className="add-crop" type="button" onClick={addCrop}>+ {x.cropAdd}</button></div></label><label>{x.land}<input type="number" min={form.landholdingType==='landless'?'0':'0.01'} step="0.01" value={form.landSize} disabled={form.landholdingType==='landless'} onChange={e=>setForm({...form,landSize:e.target.value})} placeholder="0.0" required/></label><label>{x.unit}<select value={form.landUnit} onChange={e=>{const unit=e.target.value;if(unit==='acres'||unit==='hectares')setForm({...form,landUnit:unit})}}><option value="acres">{x.acres}</option><option value="hectares">{x.hectares}</option></select></label><label className="full">{x.holding}<select value={form.landholdingType} onChange={e=>changeLandholdingType(e.target.value)}><option value="unknown">{x.unknown}</option><option value="landholder">{x.owner}</option><option value="tenant">{x.tenant}</option><option value="landless">{landlessLabel}</option></select><small>{lang==='en'?'Some schemes use this information to explain eligibility.':'ಕೆಲವು ಯೋಜನೆಗಳು ಅರ್ಹತೆ ವಿವರಿಸಲು ಈ ಮಾಹಿತಿಯನ್ನು ಬಳಸುತ್ತವೆ.'}</small></label></div><div className="form-footer"><span>🔒 {lang==='en'?'Your profile is used only for this search.':'ನಿಮ್ಮ ಪ್ರೊಫೈಲ್ ಈ ಹುಡುಕಾಟಕ್ಕೆ ಮಾತ್ರ ಬಳಕೆಯಾಗುತ್ತದೆ.'}</span><button className="primary" disabled={busy}>{busy?'…':x.find}<span>→</span></button></div></form></main>}
 {page==='results'&&<main className="flow"><button className="back" onClick={()=>setPage('profile')}>← {x.back}</button><div className="flow-head"><span className="eyebrow">STEP 02 / YOUR RESULTS</span><h1>{x.results}</h1><p>{x.resultsSub}</p></div>{!results.length?<div className="empty">{x.noResults}</div>:<div className="scheme-grid">{results.map(result=>{const s=schemes.find(a=>a.id===result.schemeId);if(!s)return null;return <article className="scheme-card" key={s.id}><div className="card-top"><span className="level">{s.level} · {s.status==='needs_review'?x.review:'Karnataka'}</span><span className={'badge '+result.status}>{statusLabel(result.status,lang)}</span></div><h2>{lang==='kn'?s.nameKn:s.name}</h2><p>{lang==='kn'?s.shortDescriptionKn:s.shortDescription}</p><div className="reasons"><b>{lang==='en'?'Why it appears':'ಏಕೆ ಕಾಣುತ್ತಿದೆ'}</b>{result.reasons.map(r=><span key={r}>✓ {translateRecommendationText(r,lang,{state:form.state,district:form.district,crops})}</span>)}{result.missingInformation.length>0&&<><b className="verify-title">{x.missing}</b>{result.missingInformation.map(r=><span key={r}>! {translateRecommendationText(r,lang,{state:form.state,district:form.district,crops})}</span>)}</>}</div><button className="text-link" onClick={()=>openDetail(s)}>{x.details} <span>↗</span></button></article>})}</div>}<div className="notice">{x.disclaimer}</div></main>}
 {page==='detail'&&selected&&<main className="flow"><button className="back" onClick={()=>setPage(selectedResult?'results':'catalog')}>← {x.back}</button><div className="detail-head"><span className="eyebrow">{selected.level.toUpperCase()} · {schemeVerificationLabel(getSchemeVerificationStatus(selected),lang)}</span><h1>{lang==='kn'?selected.nameKn:selected.name}</h1><p>{lang==='kn'?selected.descriptionKn:selected.description}</p><a className="primary anchor" href={selected.officialUrl} target="_blank" rel="noreferrer">{x.official}<span>↗</span></a></div><div className="detail-grid"><section className="detail-panel"><h2>{x.eligibility}</h2><ul>{selected.targetBeneficiaries.map(a=><li key={a}>{a}</li>)}{selected.landholdingRules.map(a=><li key={a}>{a}</li>)}{selected.otherEligibility.map(a=><li key={a}>{a}</li>)}</ul><p className="soft-note">{lang==='kn'?selected.notesKn:selected.notes}</p></section><section className="detail-panel"><h2>{x.benefits}</h2><ul>{(lang==='kn'?selected.benefitsKn:selected.benefits).map(a=><li key={a}>{a}</li>)}</ul></section><section className="detail-panel"><h2>{x.docs}</h2><ul>{(lang==='kn'?selected.requiredDocumentsKn:selected.requiredDocuments).map(a=><li key={a}>{a}</li>)}</ul></section><section className="detail-panel"><h2>{x.steps}</h2><ol>{(lang==='kn'?selected.applicationStepsKn:selected.applicationSteps).map((step,i)=><li key={i}>{step}</li>)}</ol></section></div><section className="source-info detail-panel"><h2>{lang==='en'?'Official source and verification':'ಅಧಿಕೃತ ಮೂಲ ಮತ್ತು ಪರಿಶೀಲನೆ'}</h2><div className="source-line"><div><b>{x.source}</b><a href={selected.sourceUrl} target="_blank" rel="noreferrer">{selected.sourceName} ↗</a><a className="source-url" href={selected.sourceUrl} target="_blank" rel="noreferrer">{selected.sourceUrl}</a></div><div><b>{lang==='en'?'Verification status':'ಪರಿಶೀಲನಾ ಸ್ಥಿತಿ'}</b><span className={'badge '+getSchemeVerificationStatus(selected)}>{schemeVerificationLabel(getSchemeVerificationStatus(selected),lang)}</span></div><div><b>{x.verified}</b><span>{getSchemeLastVerifiedAt(selected.lastVerifiedAt)||(lang==='en'?'Date unavailable':'ದಿನಾಂಕ ಲಭ್ಯವಿಲ್ಲ')}</span></div></div></section><section className="chat-panel"><div><span className="eyebrow">✳ {x.assistant}</span><h2>{x.ask}</h2><p>{x.freshness}</p></div><div className="chat-messages">{chat.map((m,i)=><article key={i}><b>{m.q}</b><AssistantAnswer text={m.a.split('\n\nOfficial source: ')[0]}/>{m.a.includes('\n\nOfficial source: ')&&<a href={m.a.split('\n\nOfficial source: ')[1]} target="_blank" rel="noreferrer">{x.source} ↗</a>}</article>)}</div><form className="chat-form" onSubmit={e=>{e.preventDefault();ask()}}><input value={question} onChange={e=>setQuestion(e.target.value)} placeholder={x.question} maxLength={1500}/><button className="primary">{x.send} →</button></form><small>{lang==='en'?'AI explanations may be incomplete and are not official guidance.':'AI ವಿವರಣೆಗಳು ಅಪೂರ್ಣವಾಗಿರಬಹುದು; ಅವು ಅಧಿಕೃತ ಮಾರ್ಗದರ್ಶನವಲ್ಲ.'}</small></section></main>}
 {page==='profile'&&Object.keys(profileErrors).length>0&&<div className="profile-validation" role="alert"><b>{lang==='en'?'Please correct these fields:':'ದಯವಿಟ್ಟು ಈ ವಿವರಗಳನ್ನು ಸರಿಪಡಿಸಿ:'}</b><ul>{profileErrors.district&&<li>{x.district}: {profileErrors.district}</li>}{profileErrors.crops&&<li>{x.crops}: {profileErrors.crops}</li>}{profileErrors.landSize&&<li>{x.land}: {profileErrors.landSize}</li>}</ul></div>}
 <div hidden={page!=='catalog'}><SchemeCatalogue schemes={schemes} lang={lang} onBack={()=>backTo(session?'account':'home')} backLabel={session?(lang==='en'?'Back to Scheme Hub':'ಯೋಜನೆ ಕೇಂದ್ರಕ್ಕೆ ಹಿಂತಿರುಗಿ'):(lang==='en'?'Back to Home':'ಮುಖಪುಟಕ್ಕೆ ಹಿಂತಿರುಗಿ')} onOpen={s=>openDetail(s)}/></div>
 {page==='detail'&&selected&&documentGuidanceNotice&&<p className="notice" role="note">{documentGuidanceNotice}</p>}
 {page==='detail'&&selected&&<SchemeDetailTools scheme={selected} conditions={selectedResult?.conditions} assessment={selectedResult?.eligibilityAssessment} lang={lang} accessToken={session?.access_token} onSignIn={()=>{setAuthView('login');setPage('account')}}/>}
 {session&&(page==='notifications'||(page==='detail'&&detailOrigin==='notifications'))&&<div hidden={page!=='notifications'}><Suspense fallback={<main className="flow account-flow auth-loading" role="status">Loading notifications…</main>}><NotificationsPage lang={lang} session={session} schemes={schemes} onUnreadCountChange={setUnreadCount} onBackToHub={()=>backTo('account')} onOpenProfile={()=>openAccount('profile')} onOpenScheme={id=>{const scheme=schemes.find(item=>item.id===id);if(scheme)openDetail(scheme)}}/></Suspense></div>}
 {(page==='account'||(page==='detail'&&detailOrigin==='account'))&&<div hidden={page!=='account'}><Suspense fallback={<main className="flow account-flow auth-loading" role="status">Loading your account…</main>}><AccountArea lang={lang} session={session} schemes={schemes} recoveryMode={recoveryMode} authView={authView} focus={accountFocus} unreadCount={unreadCount} onAuthViewChange={setAuthView} onRecoveryFinished={()=>setRecoveryMode(false)} onOpenScheme={(id,recommendation)=>{const s=schemes.find(item=>item.id===id);if(s)openDetail(s,recommendation)}} onOpenHub={()=>setPage('catalog')} onOpenProfile={()=>openAccount('profile')} onOpenRecommendations={()=>openAccount('dashboard')} onOpenNotifications={()=>setPage('notifications')}/></Suspense></div>}
 {page==='home'&&<section className="feature-strip" aria-label={lang==='en'?'What Kisan Sahayak offers':'ಕಿಸಾನ್ ಸಹಾಯಕದ ಸೇವೆಗಳು'}><article><b>{lang==='en'?'Personalized discovery':'ವೈಯಕ್ತಿಕ ಯೋಜನೆ ಹುಡುಕಾಟ'}</b><p>{lang==='en'?'Find schemes using your saved farm profile.':'ಉಳಿಸಿದ ಕೃಷಿ ಪ್ರೊಫೈಲ್ ಬಳಸಿ ಯೋಜನೆಗಳನ್ನು ಹುಡುಕಿ.'}</p></article><article><b>{lang==='en'?'Eligibility guidance':'ಅರ್ಹತಾ ಮಾರ್ಗದರ್ಶನ'}</b><p>{lang==='en'?'Understand possible matches and what still needs official verification.':'ಸಂಭಾವ್ಯ ಹೊಂದಾಣಿಕೆ ಮತ್ತು ಅಧಿಕೃತ ದೃಢೀಕರಣ ಅಗತ್ಯವಿರುವ ವಿವರಗಳನ್ನು ತಿಳಿಯಿರಿ.'}</p></article><article><b>{lang==='en'?'AI-powered assistance':'AI ಮಾರ್ಗದರ್ಶನ'}</b><p>{lang==='en'?'Ask Kisan Sahayak about scheme information in simple language.':'ಯೋಜನೆ ಮಾಹಿತಿಯನ್ನು ಸರಳವಾಗಿ ತಿಳಿಯಲು ಕಿಸಾನ್ ಸಹಾಯಕನನ್ನು ಕೇಳಿ.'}</p></article><article><b>{lang==='en'?'Scheme updates':'ಯೋಜನೆ ಅಧಿಸೂಚನೆಗಳು'}</b><p>{lang==='en'?'Receive and manage actual scheme notifications in your account.':'ನಿಮ್ಮ ಖಾತೆಯಲ್ಲಿ ನೈಜ ಯೋಜನೆ ಅಧಿಸೂಚನೆಗಳನ್ನು ಪಡೆಯಿರಿ ಮತ್ತು ನಿರ್ವಹಿಸಿ.'}</p></article></section>}
 <footer><div className="footer-brand">✳ Kisan Sahayak</div><span>{x.disclaimer}</span></footer></div>
}
