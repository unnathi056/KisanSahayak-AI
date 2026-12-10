export type LandholdingStatus = 'owner' | 'landholder' | 'tenant' | 'tenant_sharecropper' | 'landless' | 'unknown';
export type SavedLandholdingStatus = 'owner' | 'tenant_sharecropper' | 'landless' | 'unknown';
export type SocialCategory = 'general' | 'obc' | 'sc' | 'st' | 'prefer_not_to_say';
export type SocialCategoryFormValue = SocialCategory | '';
export const IRRIGATION_TYPES = [
  'rainfed',
  'borewell',
  'open_well',
  'canal',
  'drip_irrigation',
  'sprinkler_irrigation',
  'other',
] as const;
export type IrrigationType = (typeof IRRIGATION_TYPES)[number];
export type SavedLandholdingForm = { landholding_status: SavedLandholdingStatus; land_size: string };
export type LandSizeInputRules = { min?: number; step: number; required: boolean; disabled: boolean };
export type ProfileSaveForm = {
  full_name: string;
  mobile_number: string;
  state: string;
  district: string;
  village: string;
  crops: string;
  annual_family_income: string;
  social_category: SocialCategoryFormValue;
  irrigation_types: IrrigationType[];
  irrigation_other: string;
  land_size: string;
  land_unit: 'acre' | 'hectare';
  landholding_status: SavedLandholdingStatus;
};

export function updateProfileFormField<K extends keyof ProfileSaveForm>(
  field: K,
  value: ProfileSaveForm[K],
): (current: ProfileSaveForm) => ProfileSaveForm {
  return current => ({ ...current, [field]: value });
}

export function isLandholdingStatus(value: string): value is LandholdingStatus {
  return ['owner', 'landholder', 'tenant', 'tenant_sharecropper', 'landless', 'unknown'].includes(value);
}

export function isSavedLandholdingStatus(value: string): value is SavedLandholdingStatus {
  return ['owner', 'tenant_sharecropper', 'landless', 'unknown'].includes(value);
}

export function updateSavedLandholdingStatus<T extends SavedLandholdingForm>(current: T, value: string): T {
  if (!isSavedLandholdingStatus(value)) return current;
  return {
    ...current,
    landholding_status: value,
    land_size: value === 'landless' ? '0' : current.landholding_status === 'landless' ? '' : current.land_size,
  };
}

export function getLandSizeInputRules(status: SavedLandholdingStatus): LandSizeInputRules {
  const landless = status === 'landless';
  return {
    min: landless ? undefined : 0.001,
    step: 0.001,
    required: !landless,
    disabled: landless,
  };
}

export function buildProfileSavePayload(form: ProfileSaveForm, crops: string[]) {
  const normalizedIrrigationTypes = Array.from(new Set(form.irrigation_types));
  const hasOtherIrrigation = normalizedIrrigationTypes.includes('other');
  const trimmedOther = form.irrigation_other.trim();
  return {
    ...form,
    crops,
    land_size: Number(form.land_size),
    annual_family_income: form.annual_family_income.trim() === '' ? null : Number(form.annual_family_income),
    social_category: form.social_category || null,
    irrigation_types: normalizedIrrigationTypes.length > 0 ? normalizedIrrigationTypes : null,
    irrigation_other: hasOtherIrrigation ? (trimmedOther || null) : null,
  };
}

export function isIrrigationType(value: string): value is IrrigationType {
  return (IRRIGATION_TYPES as readonly string[]).includes(value);
}

export function normalizeLoadedIrrigationTypes(value: unknown): IrrigationType[] {
  if (!Array.isArray(value)) return [];
  const valid = value.filter((item): item is IrrigationType => typeof item === 'string' && isIrrigationType(item));
  return Array.from(new Set(valid));
}

export function toggleIrrigationType(current: IrrigationType[], value: IrrigationType): IrrigationType[] {
  const next = current.includes(value)
    ? current.filter(item => item !== value)
    : [...current, value];
  return IRRIGATION_TYPES.filter(item => next.includes(item));
}

export function hasValidOtherIrrigation(types: IrrigationType[], other: string): boolean {
  if (!types.includes('other')) return true;
  const trimmed = other.trim();
  return trimmed.length > 0 && trimmed.length <= 120;
}

export function irrigationTypeLabel(value: IrrigationType, lang: 'en' | 'kn' = 'en'): string {
  switch (value) {
    case 'rainfed':
      return lang === 'en' ? 'Rainfed' : 'ಮಳೆಯಾಶ್ರಿತ';
    case 'borewell':
      return lang === 'en' ? 'Borewell' : 'ಕೊಳವೆ ಬಾವಿ';
    case 'open_well':
      return lang === 'en' ? 'Open Well' : 'ತೆರೆದ ಬಾವಿ';
    case 'canal':
      return lang === 'en' ? 'Canal' : 'ಕಾಲುವೆ';
    case 'drip_irrigation':
      return lang === 'en' ? 'Drip Irrigation' : 'ಹನಿ ನೀರಾವರಿ';
    case 'sprinkler_irrigation':
      return lang === 'en' ? 'Sprinkler Irrigation' : 'ತುಂತುರು ನೀರಾವರಿ';
    case 'other':
      return lang === 'en' ? 'Other' : 'ಇತರೆ';
  }
}

export function formatIrrigationSummary(
  types: IrrigationType[] | null | undefined,
  other: string | null | undefined,
  lang: 'en' | 'kn' = 'en',
): string {
  const normalized = normalizeLoadedIrrigationTypes(types);
  if (!normalized.length) return '—';
  const trimmedOther = typeof other === 'string' ? other.trim() : '';
  return normalized
    .map(item => {
      if (item === 'other' && trimmedOther) {
        return `${irrigationTypeLabel('other', lang)}: ${trimmedOther}`;
      }
      return irrigationTypeLabel(item, lang);
    })
    .join(', ');
}

export function formatSocialCategory(value: SocialCategory | '' | null | undefined, lang: 'en' | 'kn' = 'en'): string {
  switch (value) {
    case 'general':
      return 'General';
    case 'obc':
      return 'OBC';
    case 'sc':
      return 'SC';
    case 'st':
      return 'ST';
    case 'prefer_not_to_say':
      return lang === 'en' ? 'Prefer not to say' : 'ಹೇಳಲು ಇಷ್ಟವಿಲ್ಲ';
    default:
      return '—';
  }
}

export function isValidLandSize(landholdingType: LandholdingStatus, landSize: number): boolean {
  if (!Number.isFinite(landSize) || landSize < 0 || landSize > 100000) return false;
  return landholdingType === 'landless' ? landSize === 0 : landSize > 0;
}
