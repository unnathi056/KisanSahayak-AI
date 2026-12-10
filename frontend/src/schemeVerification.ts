export type SchemeVerificationStatus = 'verified' | 'needs_review' | 'archived';

export function getSchemeVerificationStatus(scheme: { verification_status?: string; status?: string; lastVerifiedAt?: string }): SchemeVerificationStatus {
  if (scheme.verification_status === 'archived' || scheme.status === 'inactive' || scheme.status === 'archived') return 'archived';
  if (scheme.verification_status === 'verified' && getSchemeLastVerifiedAt(scheme.lastVerifiedAt)) return 'verified';
  return 'needs_review';
}

export function getSchemeLastVerifiedAt(value?: string): string | null {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0,10) !== value || date.getTime() > Date.now()) return null;
  return value;
}

export function schemeVerificationLabel(status: SchemeVerificationStatus, language: 'en' | 'kn' = 'en'): string {
  if (language === 'kn') {
    return status === 'verified' ? 'ಪರಿಶೀಲಿಸಲಾಗಿದೆ' : status === 'archived' ? 'ಆರ್ಕೈವ್ ಮಾಡಲಾಗಿದೆ' : 'ಪರಿಶೀಲನೆ ಅಗತ್ಯ';
  }
  return status === 'verified' ? 'Verified' : status === 'archived' ? 'Archived' : 'Needs Review';
}
