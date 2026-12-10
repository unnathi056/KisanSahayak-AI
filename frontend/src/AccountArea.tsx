import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase, supabaseConfigured } from './supabaseClient';
import { apiUrl } from './api';
import { IRRIGATION_TYPES, buildProfileSavePayload, formatIrrigationSummary, formatSocialCategory, getLandSizeInputRules, hasValidOtherIrrigation, irrigationTypeLabel, isValidLandSize, normalizeLoadedIrrigationTypes, toggleIrrigationType, updateProfileFormField, updateSavedLandholdingStatus, type IrrigationType, type SavedLandholdingStatus, type SocialCategory, type SocialCategoryFormValue } from './profileValidation';
import { requestRecommendations, type Recommendation } from './recommendations';

type Lang='en'|'kn';
type Scheme={id:string;name:string;nameKn:string;shortDescription:string;shortDescriptionKn:string;level:string;status:string;officialUrl:string;sourceUrl:string;lastVerifiedAt?:string};
type Profile={id:string;full_name:string;email:string;mobile_number:string|null;state:string;district:string;village:string|null;crops:string[];annual_family_income:number|null;social_category:SocialCategory|null;irrigation_types?:IrrigationType[]|null;irrigation_other?:string|null;land_size:number;land_unit:'acre'|'hectare';landholding_status:SavedLandholdingStatus};
type ProfileForm={full_name:string;mobile_number:string;state:string;district:string;village:string;crops:string;annual_family_income:string;social_category:SocialCategoryFormValue;irrigation_types:IrrigationType[];irrigation_other:string;land_size:string;land_unit:'acre'|'hectare';landholding_status:SavedLandholdingStatus};
const copy={en:{account:'Account',login:'Sign in',register:'Create account',forgot:'Forgot password?',email:'Email',password:'Password',confirm:'Confirm password',fullName:'Full name',sendReset:'Send reset link',reset:'Set new password',checkEmail:'Check your email to finish registration or reset your password.',dashboard:'Scheme Hub',welcome:'Welcome',profile:'Farmer profile',edit:'Edit profile',save:'Save profile',cancel:'Cancel',mobile:'Mobile number (optional)',state:'State',district:'District',village:'Village (optional)',crops:'Crops (separate with commas)',land:'Land size',unit:'Unit',acre:'Acre',hectare:'Hectare',holding:'Landholding status',owner:'Owner / landholder',tenant:'Tenant / sharecropper',unknown:'Not sure / prefer not to say',recommendations:'Recommended schemes',notifications:'Scheme notifications',all:'All',unread:'Unread',read:'Read',markRead:'Mark as read',markAll:'Mark all as read',view:'View scheme',hub:'Browse All Schemes',logout:'Log out',emptyProfile:'Create a farmer profile to receive recommendations and notifications.',noNotifications:'No notifications in this view.',noRecommendations:'No schemes currently match your profile.',loadingRecommendations:'Loading recommendations…',retry:'Retry',notConfigured:'Supabase is not configured yet. Account, saved profile and notification features are unavailable. The public scheme discovery flow still works.',setup:'Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in the project root .env, then apply the SQL migration. Keep the Supabase secret key only on the backend.',source:'Official source',preliminary:'Preliminary guidance only. Final eligibility is decided by the relevant government authority.',error:'The request could not be completed. Check your connection and Supabase setup.',badPassword:'Passwords must match and contain at least 8 characters.',invalid:'Complete all required fields. Add at least one crop and a land size greater than zero.',verify:'Needs verification',potential:'Potential match',mismatch:'Not matched',none:'No result',saved:'Profile saved. Your Scheme Hub is ready.'} ,kn:{account:'ಖಾತೆ',login:'ಲಾಗಿನ್',register:'ಖಾತೆ ರಚಿಸಿ',forgot:'ಪಾಸ್‌ವರ್ಡ್ ಮರೆತಿರಾ?',email:'ಇಮೇಲ್',password:'ಪಾಸ್‌ವರ್ಡ್',confirm:'ಪಾಸ್‌ವರ್ಡ್ ದೃಢೀಕರಿಸಿ',fullName:'ಪೂರ್ಣ ಹೆಸರು',sendReset:'ಮರುಹೊಂದಿಸುವ ಲಿಂಕ್ ಕಳುಹಿಸಿ',reset:'ಹೊಸ ಪಾಸ್‌ವರ್ಡ್ ಹೊಂದಿಸಿ',checkEmail:'ನೋಂದಣಿ ಅಥವಾ ಪಾಸ್‌ವರ್ಡ್ ಮರುಹೊಂದಿಸಲು ಇಮೇಲ್ ಪರಿಶೀಲಿಸಿ.',dashboard:'ಯೋಜನೆ ಕೇಂದ್ರ',welcome:'ಸ್ವಾಗತ',profile:'ರೈತ ಪ್ರೊಫೈಲ್',edit:'ಪ್ರೊಫೈಲ್ ಸಂಪಾದಿಸಿ',save:'ಪ್ರೊಫೈಲ್ ಉಳಿಸಿ',cancel:'ರದ್ದುಮಾಡಿ',mobile:'ಮೊಬೈಲ್ ಸಂಖ್ಯೆ (ಐಚ್ಛಿಕ)',state:'ರಾಜ್ಯ',district:'ಜಿಲ್ಲೆ',village:'ಗ್ರಾಮ (ಐಚ್ಛಿಕ)',crops:'ಬೆಳೆಗಳು (ಅಲ್ಪವಿರಾಮದಿಂದ ಬೇರ್ಪಡಿಸಿ)',land:'ಭೂ ವಿಸ್ತೀರ್ಣ',unit:'ಘಟಕ',acre:'ಎಕರೆ',hectare:'ಹೆಕ್ಟೇರ್',holding:'ಭೂಹಿಡುವಳಿ ಸ್ಥಿತಿ',owner:'ಮಾಲೀಕ / ಭೂಹಿಡುವಳಿದಾರ',tenant:'ಗೇಣಿದಾರ / ಹಂಚಿಕೆದಾರ',unknown:'ಖಚಿತವಿಲ್ಲ / ಹೇಳಲು ಇಷ್ಟವಿಲ್ಲ',recommendations:'ಶಿಫಾರಸು ಮಾಡಿದ ಯೋಜನೆಗಳು',notifications:'ಯೋಜನೆ ಅಧಿಸೂಚನೆಗಳು',all:'ಎಲ್ಲಾ',unread:'ಓದದವು',read:'ಓದಿದವು',markRead:'ಓದಲಾಗಿದೆ ಎಂದು ಗುರುತುಮಾಡಿ',markAll:'ಎಲ್ಲವನ್ನೂ ಓದಲಾಗಿದೆ ಎಂದು ಗುರುತುಮಾಡಿ',view:'ಯೋಜನೆ ನೋಡಿ',hub:'ಎಲ್ಲಾ ಯೋಜನೆಗಳನ್ನು ನೋಡಿ',logout:'ಲಾಗ್ ಔಟ್',emptyProfile:'ಶಿಫಾರಸು ಮತ್ತು ಅಧಿಸೂಚನೆಗಳಿಗಾಗಿ ರೈತ ಪ್ರೊಫೈಲ್ ರಚಿಸಿ.',noNotifications:'ಈ ವಿಭಾಗದಲ್ಲಿ ಅಧಿಸೂಚನೆಗಳಿಲ್ಲ.',noRecommendations:'ಪ್ರಸ್ತುತ ನಿಮ್ಮ ಪ್ರೊಫೈಲ್‌ಗೆ ಯಾವುದೇ ಯೋಜನೆಗಳು ಹೊಂದಿಕೆಯಾಗಿಲ್ಲ.',loadingRecommendations:'ಶಿಫಾರಸುಗಳನ್ನು ಲೋಡ್ ಮಾಡಲಾಗುತ್ತಿದೆ…',retry:'ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ',notConfigured:'Supabase ಇನ್ನೂ ಹೊಂದಿಸಲಾಗಿಲ್ಲ. ಖಾತೆ, ಉಳಿಸಿದ ಪ್ರೊಫೈಲ್ ಮತ್ತು ಅಧಿಸೂಚನೆಗಳು ಲಭ್ಯವಿಲ್ಲ. ಸಾರ್ವಜನಿಕ ಯೋಜನೆ ಹುಡುಕಾಟ ಇನ್ನೂ ಕಾರ್ಯನಿರ್ವಹಿಸುತ್ತದೆ.',setup:'ಯೋಜನೆಯ ಮೂಲ .env ಕಡತದಲ್ಲಿ VITE_SUPABASE_URL ಮತ್ತು VITE_SUPABASE_PUBLISHABLE_KEY ಹೊಂದಿಸಿ, ನಂತರ SQL migration ಅನ್ವಯಿಸಿ. secret key ಅನ್ನು backend ನಲ್ಲೇ ಇರಿಸಿ.',source:'ಅಧಿಕೃತ ಮೂಲ',preliminary:'ಇದು ಪ್ರಾಥಮಿಕ ಮಾರ್ಗದರ್ಶನ ಮಾತ್ರ. ಅಂತಿಮ ಅರ್ಹತೆಯನ್ನು ಸಂಬಂಧಿತ ಸರ್ಕಾರಿ ಇಲಾಖೆ ನಿರ್ಧರಿಸುತ್ತದೆ.',error:'ವಿನಂತಿ ಪೂರ್ಣಗೊಳ್ಳಲಿಲ್ಲ. ಸಂಪರ್ಕ ಮತ್ತು Supabase ಸೆಟಪ್ ಪರಿಶೀಲಿಸಿ.',badPassword:'ಪಾಸ್‌ವರ್ಡ್‌ಗಳು ಒಂದೇ ಆಗಿರಬೇಕು ಮತ್ತು ಕನಿಷ್ಠ 8 ಅಕ್ಷರ ಇರಬೇಕು.',invalid:'ಅಗತ್ಯ ವಿವರಗಳನ್ನು ಭರ್ತಿ ಮಾಡಿ. ಕನಿಷ್ಠ ಒಂದು ಬೆಳೆ ಮತ್ತು ಶೂನ್ಯಕ್ಕಿಂತ ಹೆಚ್ಚಿನ ಭೂ ವಿಸ್ತೀರ್ಣ ನಮೂದಿಸಿ.',verify:'ಪರಿಶೀಲನೆ ಅಗತ್ಯ',potential:'ಸಂಭಾವ್ಯ ಹೊಂದಾಣಿಕೆ',mismatch:'ಹೊಂದಿಕೆಯಾಗಿಲ್ಲ',none:'ಫಲಿತಾಂಶವಿಲ್ಲ',saved:'ಪ್ರೊಫೈಲ್ ಉಳಿಸಲಾಗಿದೆ. ನಿಮ್ಮ ಯೋಜನೆ ಕೇಂದ್ರ ಸಿದ್ಧವಾಗಿದೆ.'}};

async function api<T>(path:string,session:Session,options:RequestInit={}):Promise<T>{
  const response=await fetch(apiUrl(path),{...options,headers:{'Content-Type':'application/json',Authorization:`Bearer ${session.access_token}`,...options.headers}});
  const payload=await response.json();
  if(!response.ok||!payload.success)throw new Error(payload.error||'Request failed');
  return payload.data as T;
}

export default function AccountArea({lang,session,schemes,onOpenScheme,onOpenHub,onOpenProfile,onOpenRecommendations,onOpenNotifications,unreadCount,recoveryMode,authView,focus,onAuthViewChange,onRecoveryFinished}:{lang:Lang;session:Session|null;schemes:Scheme[];onOpenScheme:(id:string,recommendation:Recommendation)=>void;onOpenHub:()=>void;onOpenProfile:()=>void;onOpenRecommendations:()=>void;onOpenNotifications:()=>void;unreadCount:number;recoveryMode:boolean;authView:'login'|'register';focus:'home'|'dashboard'|'profile';onAuthViewChange:(mode:'login'|'register')=>void;onRecoveryFinished:()=>void}){
  const t=copy[lang];
  const landlessLabel=lang==='en'?'Landless farmer':'ಭೂಹೀನ ರೈತ';
  const landSizeError=lang==='en'?'Enter zero land for a landless profile; otherwise enter a value greater than zero.':'ಭೂಹೀನ ಪ್ರೊಫೈಲ್‌ಗೆ ಶೂನ್ಯ ನಮೂದಿಸಿ; ಇಲ್ಲದಿದ್ದರೆ ಶೂನ್ಯಕ್ಕಿಂತ ಹೆಚ್ಚಿನ ವಿಸ್ತೀರ್ಣ ನಮೂದಿಸಿ.';
  const [mode,setMode]=useState<'login'|'register'|'forgot'|'reset'>(authView);
  const [form,setForm]=useState({full_name:'',email:'',password:'',confirm:''});
  const [message,setMessage]=useState('');const [error,setError]=useState('');const [busy,setBusy]=useState(false);
  const [profile,setProfile]=useState<Profile|null>(null);const [editing,setEditing]=useState(false);const [saving,setSaving]=useState(false);const [saveMessage,setSaveMessage]=useState('');
  const [loadedSessionToken,setLoadedSessionToken]=useState<string|null>(null);
  const [profileForm,setProfileForm]=useState<ProfileForm>({full_name:'',mobile_number:'',state:'Karnataka',district:'',village:'',crops:'',annual_family_income:'',social_category:'',irrigation_types:[],irrigation_other:'',land_size:'',land_unit:'acre',landholding_status:'unknown'});
  const landSizeInputRules=getLandSizeInputRules(profileForm.landholding_status);
  const [recommendations,setRecommendations]=useState<Recommendation[]>([]);const [recommendationStatus,setRecommendationStatus]=useState<'idle'|'loading'|'success'|'error'>('idle');const [recommendationError,setRecommendationError]=useState('');
  const recommendationRequestGeneration=useRef(0);
  const [recovery,setRecovery]=useState(recoveryMode);
  useEffect(()=>{if(mode==='login'||mode==='register')setMode(authView)},[authView]);
  useEffect(()=>{if(recoveryMode){setRecovery(true);setMode('reset')}},[recoveryMode]);
  useEffect(()=>{
    if(!supabase)return;
    if(window.location.hash.includes('type=recovery')){setRecovery(true);setMode('reset')}
    const {data:{subscription}}=supabase.auth.onAuthStateChange(event=>{if(event==='PASSWORD_RECOVERY'){setRecovery(true);setMode('reset')}});
    return ()=>subscription.unsubscribe();
  },[]);
  useEffect(()=>{
    recommendationRequestGeneration.current+=1;
    if(!session){setLoadedSessionToken(null);setProfile(null);setRecommendations([]);setRecommendationStatus('idle');setRecommendationError('');return}
    let active=true;
    setLoadedSessionToken(null);setProfile(null);setRecommendations([]);setRecommendationStatus('idle');setRecommendationError('');setEditing(false);setSaveMessage('');
    setError('');
    api<Profile|null>('/api/me/profile',session).then(saved=>{
      if(!active)return;
      setProfile(saved);
      if(saved){
        setProfileForm({full_name:saved.full_name,mobile_number:saved.mobile_number||'',state:saved.state,district:saved.district,village:saved.village||'',crops:saved.crops.join(', '),annual_family_income:saved.annual_family_income===null?'':String(saved.annual_family_income),social_category:saved.social_category||'',irrigation_types:normalizeLoadedIrrigationTypes(saved.irrigation_types),irrigation_other:saved.irrigation_other||'',land_size:String(saved.land_size),land_unit:saved.land_unit,landholding_status:saved.landholding_status});
        void loadRecommendations(session,saved);
      }else{setProfileForm(old=>({...old,full_name:String(session.user.user_metadata.full_name||''),irrigation_types:[],irrigation_other:''}));setEditing(true)}
    }).catch(e=>{if(active)setError(e.message||t.error)}).finally(()=>{if(active)setLoadedSessionToken(session.access_token)});
    return ()=>{active=false;recommendationRequestGeneration.current+=1};
  },[session?.access_token]);
  useEffect(()=>{
    if(!session||loadedSessionToken!==session.access_token)return;
    if(focus==='profile')setEditing(true);
    else if(profile)setEditing(false);
  },[focus,session?.access_token,loadedSessionToken]);
  async function loadRecommendations(current:Session,p:Profile){
    const requestGeneration=++recommendationRequestGeneration.current;
    setRecommendations([]);setRecommendationError('');setRecommendationStatus('loading');
    try{
      const rows=await requestRecommendations(fetch,current.access_token,{state:p.state,district:p.district,crops:p.crops,landSize:Number(p.land_size),landUnit:p.land_unit==='acre'?'acres':'hectares',landholdingType:p.landholding_status==='owner'?'landholder':p.landholding_status==='tenant_sharecropper'?'tenant':p.landholding_status==='landless'?'landless':'unknown',language:lang},t.error);
      if(requestGeneration!==recommendationRequestGeneration.current)return;
      setRecommendations(rows);setRecommendationStatus('success');
    }catch(e){if(requestGeneration!==recommendationRequestGeneration.current)return;setRecommendationError(e instanceof Error?e.message:t.error);setRecommendationStatus('error')}
  }
  function changeProfileField<K extends keyof ProfileForm>(field:K,value:ProfileForm[K]){
    setProfileForm(updateProfileFormField(field,value));
  }
  async function authSubmit(event:FormEvent){event.preventDefault();if(!supabase)return;setBusy(true);setError('');setMessage('');try{
    if(mode==='register'){
      if(!form.full_name.trim()){setError(t.invalid);return}
      if(form.password.length<8||form.password!==form.confirm){setError(t.badPassword);return}
      const {data,error}=await supabase.auth.signUp({email:form.email.trim(),password:form.password,options:{data:{full_name:form.full_name.trim()},emailRedirectTo:window.location.origin}});if(error)throw error;
      setMessage(data.session?t.dashboard:t.checkEmail);
    }else if(mode==='login'){
      const {error}=await supabase.auth.signInWithPassword({email:form.email.trim(),password:form.password});if(error)throw error;
    }else if(mode==='forgot'){
      const {error}=await supabase.auth.resetPasswordForEmail(form.email.trim(),{redirectTo:window.location.origin});if(error)throw error;setMessage(t.checkEmail);
    }else{
      if(form.password.length<8||form.password!==form.confirm){setError(t.badPassword);return}
      const {error}=await supabase.auth.updateUser({password:form.password});if(error)throw error;setRecovery(false);onRecoveryFinished();setMode('login');setMessage(t.checkEmail);
    }
  }catch(e){setError(e instanceof Error?e.message:t.error)}finally{setBusy(false)}}
  function beginEdit(){if(profile)setProfileForm({full_name:profile.full_name,mobile_number:profile.mobile_number||'',state:profile.state,district:profile.district,village:profile.village||'',crops:profile.crops.join(', '),annual_family_income:profile.annual_family_income===null?'':String(profile.annual_family_income),social_category:profile.social_category||'',irrigation_types:normalizeLoadedIrrigationTypes(profile.irrigation_types),irrigation_other:profile.irrigation_other||'',land_size:String(profile.land_size),land_unit:profile.land_unit,landholding_status:profile.landholding_status});setEditing(true)}
  function changeProfileLandholdingStatus(value:string){setProfileForm(current=>updateSavedLandholdingStatus(current,value))}
  async function saveProfile(event:FormEvent){event.preventDefault();if(!session)return;const cropsValue=profileForm.crops.split(',').map(c=>c.trim()).filter(Boolean);const size=Number(profileForm.land_size);if(!profileForm.full_name.trim()||!profileForm.state.trim()||!profileForm.district.trim()||!cropsValue.length){setError(t.invalid);return}if(!isValidLandSize(profileForm.landholding_status,size)){setError(landSizeError);return}if(!hasValidOtherIrrigation(profileForm.irrigation_types,profileForm.irrigation_other)){setError(lang==='en'?'Specify your other irrigation type (up to 120 characters).':'ಇತರೆ ನೀರಾವರಿ ವಿಧವನ್ನು ನಮೂದಿಸಿ (ಗರಿಷ್ಠ 120 ಅಕ್ಷರಗಳು).');return}const payload=buildProfileSavePayload(profileForm,cropsValue);setSaving(true);setError('');setSaveMessage('');try{const saved=await api<Profile>('/api/me/profile',session,{method:'PUT',body:JSON.stringify(payload)});setProfile(saved);setEditing(false);setSaveMessage(t.saved);void loadRecommendations(session,saved)}catch(e){setError(e instanceof Error?e.message:t.error)}finally{setSaving(false)}}
  async function signOut(){if(!supabase)return;const {error}=await supabase.auth.signOut();if(error)setError(error.message)}
  const label=(s:string)=>s==='not_matched'?t.mismatch:s==='potential_match'?t.potential:t.verify;
  const changeAuthMode=(next:'login'|'register')=>{setMode(next);onAuthViewChange(next)};

  if(!session||recovery){
    return <main className="flow account-flow auth-flow"><div className="flow-head"><span className="eyebrow">{t.account.toUpperCase()}</span><h1>{recovery?t.reset:mode==='register'?t.register:mode==='forgot'?t.forgot:t.login}</h1><p>{lang==='en'?'Sign in to save your farmer profile and receive in-app scheme notifications. Scheme discovery remains available without an account.':'ನಿಮ್ಮ ರೈತ ಪ್ರೊಫೈಲ್ ಉಳಿಸಲು ಮತ್ತು ಯೋಜನೆ ಅಧಿಸೂಚನೆ ಪಡೆಯಲು ಲಾಗಿನ್ ಮಾಡಿ. ಖಾತೆಯಿಲ್ಲದೆಯೂ ಯೋಜನೆ ಹುಡುಕಬಹುದು.'}</p></div>{!supabaseConfigured?<div className="setup-notice"><b>{t.notConfigured}</b><p>{t.setup}</p></div>:<form className="profile-form account-card auth-card" onSubmit={authSubmit}>{(mode==='register')&&<label>{t.fullName}<input required maxLength={120} autoComplete="name" value={form.full_name} onChange={e=>setForm({...form,full_name:e.target.value})}/></label>}<label>{t.email}<input type="email" required autoComplete="email" value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/></label>{mode!=='forgot'&&<label>{t.password}<input type="password" required minLength={8} autoComplete={mode==='register'?'new-password':'current-password'} value={form.password} onChange={e=>setForm({...form,password:e.target.value})}/></label>}{(mode==='register'||recovery)&&<label>{t.confirm}<input type="password" required minLength={8} autoComplete="new-password" value={form.confirm} onChange={e=>setForm({...form,confirm:e.target.value})}/></label>}{error&&<p className="account-error" role="alert">{error}</p>}{message&&<p className="account-message" role="status">{message}</p>}<button className="primary" disabled={busy}>{busy?'…':recovery?t.reset:mode==='register'?t.register:mode==='forgot'?t.sendReset:t.login}</button><div className="auth-links">{mode==='login'&&<button type="button" onClick={()=>{setMode('forgot');setError('')}}>{t.forgot}</button>}{mode==='login'?<button type="button" onClick={()=>{changeAuthMode('register');setError('')}}>{t.register}</button>:<button type="button" onClick={()=>{changeAuthMode('login');setRecovery(false);setError('')}}>{t.login}</button>}</div></form>}</main>;
  }

  if(session&&loadedSessionToken!==session.access_token)return <main className="flow account-flow auth-loading" role="status">Loading your saved farmer profile…</main>;
  const profileSetup=!profile&&editing;
  const visibleRecommendations=recommendations.filter(r=>r.status!=='not_matched').slice(0,3);
  if(focus==='home')return <main className="flow account-flow dashboard-home">
    <div className="dashboard-heading"><div><span className="eyebrow">{lang==='en'?'DASHBOARD':'ಡ್ಯಾಶ್‌ಬೋರ್ಡ್'}</span><h1>{lang==='en'?'Welcome to Kisan Sahayak':`${t.welcome}, ${profile?.full_name||session.user.user_metadata.full_name||session.user.email}`}</h1><p>{lang==='en'?'Discover government schemes relevant to your farming profile.':'ನಿಮ್ಮ ಕೃಷಿ ಪ್ರೊಫೈಲ್‌ಗೆ ಸಂಬಂಧಿಸಿದ ಸರ್ಕಾರಿ ಯೋಜನೆಗಳನ್ನು ಹುಡುಕಿ.'}</p></div><button className="secondary-button" onClick={signOut}>{t.logout}</button></div>
    {!profile&&<section className="dashboard-getting-started" role="status"><span aria-hidden="true">🌱</span><div><b>{lang==='en'?'Get started':'ಪ್ರಾರಂಭಿಸಿ'}</b><p>{lang==='en'?'Create your farmer profile to receive personalized scheme recommendations.':'ವೈಯಕ್ತಿಕ ಯೋಜನೆ ಶಿಫಾರಸುಗಳನ್ನು ಪಡೆಯಲು ನಿಮ್ಮ ರೈತ ಪ್ರೊಫೈಲ್ ರಚಿಸಿ.'}</p></div><button className="primary" onClick={onOpenProfile}>{lang==='en'?'Create profile':'ಪ್ರೊಫೈಲ್ ರಚಿಸಿ'}</button></section>}
    {error&&<div className="account-error" role="alert">{error}</div>}
    {saveMessage&&<div className="account-message" role="status">{saveMessage}</div>}
    <section className="dashboard-summary" aria-label={lang==='en'?'Dashboard summary':'ಡ್ಯಾಶ್‌ಬೋರ್ಡ್ ಸಾರಾಂಶ'}>
      <button className="dashboard-summary-card" onClick={onOpenProfile} aria-label={lang==='en'?'Open Farmer Profile':'ರೈತ ಪ್ರೊಫೈಲ್ ತೆರೆಯಿರಿ'}>
        <span className="dashboard-summary-icon" aria-hidden="true">♟</span><div><b>{lang==='en'?'Farmer Profile':'ರೈತ ಪ್ರೊಫೈಲ್'}</b><p>{profile?`${profile.district} · ${profile.crops.length} ${lang==='en'?'crops':'ಬೆಳೆಗಳು'}`:(lang==='en'?'Profile not created':'ಪ್ರೊಫೈಲ್ ರಚಿಸಲಾಗಿಲ್ಲ')}</p></div><span className="dashboard-summary-arrow" aria-hidden="true">→</span>
      </button>
      <button className="dashboard-summary-card" onClick={onOpenRecommendations}>
        <span className="dashboard-summary-icon" aria-hidden="true">▦</span><div><b>{lang==='en'?'Recommended Schemes':'ಶಿಫಾರಸು ಮಾಡಿದ ಯೋಜನೆಗಳು'}</b><p>{recommendationStatus==='loading'?t.loadingRecommendations:profile?`${visibleRecommendations.length} ${lang==='en'?'recommended':'ಶಿಫಾರಸುಗಳು'}`:(lang==='en'?'Create a profile to get recommendations':'ಶಿಫಾರಸು ಪಡೆಯಲು ಪ್ರೊಫೈಲ್ ರಚಿಸಿ')}</p></div><span className="dashboard-summary-arrow" aria-hidden="true">→</span>
      </button>
      <button className="dashboard-summary-card" onClick={onOpenNotifications}>
        <span className="dashboard-summary-icon" aria-hidden="true">🔔</span><div><b>{lang==='en'?'Notifications':'ಅಧಿಸೂಚನೆಗಳು'}</b><p>{unreadCount>0?`${unreadCount} ${lang==='en'?'unread':'ಓದದವು'}`:(lang==='en'?'No unread notifications':'ಓದದ ಅಧಿಸೂಚನೆಗಳಿಲ್ಲ')}</p></div><span className="dashboard-summary-arrow" aria-hidden="true">→</span>
      </button>
    </section>
  </main>;
  return <main className="flow account-flow"><div className="dashboard-heading"><div><span className="eyebrow">{profileSetup?(lang==='en'?'PROFILE SETUP':'ಪ್ರೊಫೈಲ್ ಹೊಂದಿಕೆ'):t.dashboard.toUpperCase()}</span><h1>{profileSetup?(lang==='en'?'Set up your farmer profile':'ನಿಮ್ಮ ರೈತ ಪ್ರೊಫೈಲ್ ಹೊಂದಿಸಿ'):`${t.welcome}, ${profile?.full_name||session.user.user_metadata.full_name||session.user.email}`}</h1>{profileSetup&&<p className="setup-intro">{lang==='en'?'Add the farm details needed for recommendations. Village and mobile number are optional.':'ಶಿಫಾರಸುಗಳಿಗಾಗಿ ಅಗತ್ಯವಿರುವ ಕೃಷಿ ವಿವರಗಳನ್ನು ಸೇರಿಸಿ. ಗ್ರಾಮ ಮತ್ತು ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ಐಚ್ಛಿಕ.'}</p>}</div><button className="secondary-button" onClick={signOut}>{t.logout}</button></div>{error&&<div className="account-error" role="alert">{error}</div>}
    {saveMessage&&<div className="account-message" role="status">{saveMessage}</div>}
    <section className="account-card dashboard-profile">
      <div className="card-top"><h2>{t.profile}</h2>{profile&&!editing&&<button className="secondary-button" onClick={beginEdit}>{t.edit}</button>}</div>
      {editing?<form onSubmit={saveProfile}>
        <div className="account-grid">
          <label>{t.fullName}<input required maxLength={120} value={profileForm.full_name} onChange={e=>changeProfileField('full_name',e.target.value)}/></label>
          <label>{t.email}<input type="email" value={profile?.email||session.user.email||''} disabled/></label>
          <label>{t.mobile}<input type="tel" maxLength={20} value={profileForm.mobile_number} onChange={e=>changeProfileField('mobile_number',e.target.value)}/></label>
          <label>{t.state}<input required maxLength={100} value={profileForm.state} onChange={e=>changeProfileField('state',e.target.value)}/></label>
          <label>{t.district}<input required maxLength={100} value={profileForm.district} onChange={e=>changeProfileField('district',e.target.value)}/></label>
          <label>{t.village}<input maxLength={120} value={profileForm.village} onChange={e=>changeProfileField('village',e.target.value)}/></label>
          <label>{t.crops}<input required value={profileForm.crops} onChange={e=>changeProfileField('crops',e.target.value)}/></label>
          <label>{lang==='en'?'Annual Family Income (INR ₹, optional)':'ವಾರ್ಷಿಕ ಕುಟುಂಬ ಆದಾಯ (INR ₹, ಐಚ್ಛಿಕ)'}<input type="number" min="0" max="999999999999.99" step="0.01" inputMode="decimal" value={profileForm.annual_family_income} onChange={e=>changeProfileField('annual_family_income',e.target.value)}/></label>
          <label>{lang==='en'?'Social Category (optional)':'ಸಾಮಾಜಿಕ ವರ್ಗ (ಐಚ್ಛಿಕ)'}<select value={profileForm.social_category} onChange={e=>changeProfileField('social_category',e.target.value as SocialCategoryFormValue)}><option value="">{lang==='en'?'Not specified':'ನಿರ್ದಿಷ್ಟಪಡಿಸಿಲ್ಲ'}</option><option value="general">General</option><option value="obc">OBC</option><option value="sc">SC</option><option value="st">ST</option><option value="prefer_not_to_say">{lang==='en'?'Prefer not to say':'ಹೇಳಲು ಇಷ್ಟವಿಲ್ಲ'}</option></select></label>
          <label>{t.land}<input type="number" min={landSizeInputRules.min} step={landSizeInputRules.step} required={landSizeInputRules.required} disabled={landSizeInputRules.disabled} value={profileForm.land_size} onChange={e=>changeProfileField('land_size',e.target.value)}/></label>
          <label>{t.unit}<select value={profileForm.land_unit} onChange={e=>{const unit=e.target.value;if(unit==='acre'||unit==='hectare')changeProfileField('land_unit',unit)}}><option value="acre">{t.acre}</option><option value="hectare">{t.hectare}</option></select></label>
          <label>{t.holding}<select value={profileForm.landholding_status} onChange={e=>changeProfileLandholdingStatus(e.target.value)}><option value="owner">{t.owner}</option><option value="tenant_sharecropper">{t.tenant}</option><option value="unknown">{t.unknown}</option><option value="landless">{landlessLabel}</option></select></label>
          <fieldset className="full irrigation-fieldset">
            <legend>{lang==='en'?'Irrigation Type (optional — select all that apply)':'ನೀರಾವರಿ ವಿಧ (ಐಚ್ಛಿಕ — ಅನ್ವಯಿಸುವುದನ್ನು ಆಯ್ಕೆಮಾಡಿ)'}</legend>
            <div className="irrigation-options">
              {IRRIGATION_TYPES.map(option=><label key={option} className="irrigation-option"><input type="checkbox" checked={profileForm.irrigation_types.includes(option)} onChange={()=>setProfileForm(current=>({...current,irrigation_types:toggleIrrigationType(current.irrigation_types,option)}))}/><span>{irrigationTypeLabel(option,lang)}</span></label>)}
            </div>
            {profileForm.irrigation_types.includes('other')&&<label className="irrigation-other">{lang==='en'?'Other Irrigation Type':'ಇತರೆ ನೀರಾವರಿ ವಿಧವನ್ನು ನಮೂದಿಸಿ'}<input required maxLength={120} placeholder={lang==='en'?'Specify irrigation type':'ನೀರಾವರಿ ವಿಧವನ್ನು ಬರೆಯಿರಿ'} value={profileForm.irrigation_other} onChange={e=>changeProfileField('irrigation_other',e.target.value)}/></label>}
          </fieldset>
        </div>
        <div className="account-actions"><button className="primary" disabled={saving}>{saving?'…':t.save}</button>{profile&&<button type="button" className="secondary-button" onClick={()=>setEditing(false)}>{t.cancel}</button>}</div>
      </form>:profile?<div className="account-grid profile-summary">
        <p><b>{lang==='en'?'Annual Family Income (INR ₹)':'ವಾರ್ಷಿಕ ಕುಟುಂಬ ಆದಾಯ (INR ₹)'}:</b> {profile.annual_family_income===null?'—':`₹${profile.annual_family_income.toLocaleString(lang==='en'?'en-IN':'kn-IN')}`}</p>
        <p><b>{t.state}:</b> {profile.state}</p><p><b>{t.district}:</b> {profile.district}</p><p><b>{t.village}:</b> {profile.village||'—'}</p><p><b>{t.mobile}:</b> {profile.mobile_number||'—'}</p><p><b>{t.crops}:</b> {profile.crops.join(', ')}</p><p><b>{lang==='en'?'Social Category':'ಸಾಮಾಜಿಕ ವರ್ಗ'}:</b> {formatSocialCategory(profile.social_category,lang)}</p><p><b>{lang==='en'?'Irrigation Type':'ನೀರಾವರಿ ವಿಧ'}:</b> {formatIrrigationSummary(profile.irrigation_types,profile.irrigation_other,lang)}</p><p><b>{t.land}:</b> {profile.land_size} {profile.land_unit==='acre'?t.acre:t.hectare}</p><p><b>{t.holding}:</b> {profile.landholding_status==='owner'?t.owner:profile.landholding_status==='tenant_sharecropper'?t.tenant:profile.landholding_status==='landless'?landlessLabel:t.unknown}</p>
      </div>:<><p>{t.emptyProfile}</p><button className="primary" onClick={()=>setEditing(true)}>{t.edit}</button></>}</section>
    {profile&&<><section className="account-card dashboard-tools"><div className="card-top"><h2>{lang==='en'?'Your scheme tools':'ನಿಮ್ಮ ಯೋಜನೆ ಸಾಧನಗಳು'}</h2></div><div className="dashboard-shortcuts"><button onClick={onOpenHub}><b>{t.hub}</b><span>{lang==='en'?'Browse the verified catalogue and official sources':'ಪರಿಶೀಲಿಸಿದ ಕ್ಯಾಟಲಾಗ್ ಮತ್ತು ಅಧಿಕೃತ ಮೂಲಗಳನ್ನು ನೋಡಿ'}</span></button></div></section>
      <section className="account-card"><div className="card-top"><h2>{t.recommendations}</h2></div>
        {recommendationStatus==='loading'&&<p role="status">{t.loadingRecommendations}</p>}
        {recommendationStatus==='error'&&<div className="account-error" role="alert"><p>{recommendationError}</p><button type="button" className="text-link" onClick={()=>{if(session&&profile)void loadRecommendations(session,profile)}}>{t.retry}</button></div>}
        {recommendationStatus==='success'&&(visibleRecommendations.length?<div className="dashboard-schemes">{visibleRecommendations.map(r=>{const scheme=schemes.find(s=>s.id===r.schemeId);if(!scheme)return null;return <article key={r.schemeId}><div className="card-top"><b>{lang==='kn'?scheme.nameKn:scheme.name}</b><span className={'badge '+r.status}>{label(r.status)}</span></div><p>{r.reasons.join(' ')||t.verify}</p>{r.missingInformation.map((m,i)=><small key={i}>• {m}</small>)}<button className="text-link" onClick={()=>onOpenScheme(scheme.id,r)}>{t.view} ↗</button></article>})}</div>:<p>{t.noRecommendations}</p>)}
        {recommendationStatus==='success'&&<p className="soft-note">{t.preliminary}</p>}
      </section></>}
  </main>;
}
