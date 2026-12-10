export type EligibilityViewState = 'eligible'|'not_eligible'|'unknown';
export function eligibilityConditionBadge(required:boolean,status:unknown,language:'en'|'kn'='en'):{
  state:EligibilityViewState|null;
  label:string;
} {
  if(!required) return {state:null,label:language==='kn'?'ಮಾಹಿತಿಗಾಗಿ ಮಾತ್ರ':'Informational only'};
  const safeState=safeConditionState(status);
  return {
    state:safeState,
    label:language==='kn'
      ?safeState==='eligible'?'ಪೂರೈಸಲಾಗಿದೆ':safeState==='not_eligible'?'ಪೂರೈಸಿಲ್ಲ':'ಹೆಚ್ಚಿನ ಮಾಹಿತಿ ಅಗತ್ಯ'
      :safeState==='eligible'?'Satisfied':safeState==='not_eligible'?'Not satisfied':'More information needed',
  };
}
export function eligibilityLabel(status: EligibilityViewState, language:'en'|'kn'='en'):string {
  if(language==='kn') return status==='eligible'?'ಅರ್ಹ':status==='not_eligible'?'ಅರ್ಹರಲ್ಲ':'ಅಜ್ಞಾತ / ಪರಿಶೀಲನೆ ಅಗತ್ಯ';
  return status==='eligible'?'Eligible':status==='not_eligible'?'Not Eligible':'Unknown / Requires Verification';
}
export function safeConditionState(status: unknown): EligibilityViewState {
  return status==='eligible'||status==='not_eligible'?status:'unknown';
}
