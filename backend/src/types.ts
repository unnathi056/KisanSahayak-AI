export type Language = 'en' | 'kn';
export const SOCIAL_CATEGORIES = ['general', 'obc', 'sc', 'st', 'prefer_not_to_say'] as const;
export type SocialCategory = (typeof SOCIAL_CATEGORIES)[number];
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
export type SavedFarmerProfile = {
  id: string;
  full_name: string;
  email: string;
  mobile_number: string | null;
  state: string;
  district: string;
  village: string | null;
  crops: string[];
  annual_family_income?: number | null;
  social_category?: SocialCategory | null;
  irrigation_types?: IrrigationType[] | null;
  irrigation_other?: string | null;
  land_size: number;
  land_unit: 'acre' | 'hectare';
  landholding_status: 'owner' | 'tenant_sharecropper' | 'landless' | 'unknown';
};
export type SchemeStatus = 'active' | 'inactive' | 'needs_review';
export type ChecklistManifestStatus = 'NOT_RESEARCHED' | 'RESEARCH_IN_PROGRESS' | 'VERIFIED_ITEMS_AVAILABLE' | 'NO_CONFIRMED_ITEMS';
export type ChecklistDocumentCategory = 'MANDATORY' | 'CONDITIONAL';
export type ChecklistComponent = 'A' | 'B' | 'C-IPS' | 'C-FLS';
export type ChecklistVerificationStatus = 'VERIFIED' | 'NEEDS_VERIFICATION' | 'UNVERIFIED';
export type ChecklistManifestDocument = {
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
export type ChecklistManifest = {
  version: 1;
  status: ChecklistManifestStatus;
  documents: ChecklistManifestDocument[];
};
export type ChecklistDocumentView = ChecklistManifestDocument & { index: number };
export type Scheme = {
  id: string; name: string; nameKn: string; shortDescription: string; shortDescriptionKn: string;
  description: string; descriptionKn: string; level: 'Central' | 'State'; stateAvailability: string[];
  districts: string[] | null; targetBeneficiaries: string[]; eligibleCrops: string[] | null;
  landholdingRules: string[]; otherEligibility: string[]; benefits: string[]; benefitsKn: string[];
  requiredDocuments: string[]; requiredDocumentsKn: string[]; applicationSteps: string[];
  applicationStepsKn: string[]; officialUrl: string; sourceName: string; sourceUrl: string;
  lastVerifiedAt: string; status: SchemeStatus; notes: string; notesKn: string;
  requiredDocumentChecklist?: string[]; requiredDocumentChecklistKn?: string[];
  documentChecklist?: ChecklistManifest;
  checklistDocuments?: ChecklistDocumentView[];
};
export type FarmerProfile = { state:string; district:string; crops:string[]; landSize:number; landUnit:'acres'|'hectares'; landholdingType?:string; irrigation?:string; language:Language };
export type ConditionResult = {
  id: string;
  label: string;
  profileValue: string;
  requirement: string;
  result: 'match' | 'mismatch' | 'unknown' | 'not_applicable';
  explanation: string;
  sourceUrl: string;
  verificationStatus?: EligibilityVerificationStatus;
  lastVerifiedAt?: string;
};

export type EligibilityState = 'eligible' | 'not_eligible' | 'unknown';
export type EligibilityVerificationStatus = 'verified' | 'unverified' | 'needs_review' | 'archived';
export type EligibilityConditionType = 'inclusion' | 'exclusion' | 'documentation' | 'administrative';
export type SchemeComponent = 'A' | 'B' | 'C';
export type EligibilityCondition = {
  id: string;
  field: 'state' | 'district' | 'crop' | 'crops' | 'landholding_status' | 'landholdingStatus' | 'land_size' | 'landSize';
  operator: 'eq' | 'in' | 'gte' | 'lte';
  expectedValue: string | number | string[];
  expectedUnit?: 'acre' | 'hectare';
  description: string;
  sourceUrl: string;
  verificationStatus: EligibilityVerificationStatus;
  lastVerifiedAt: string;
  required: boolean;
  label?: string;
  /** Thematic grouping; intentionally open-ended so categories do not encode eligibility policy. */
  category?: string;
  conditionType?: EligibilityConditionType;
  sourcePublicationDate?: string | null;
  applicableState?: string | string[] | null;
  applicableSeasonOrPeriod?: string | null;
  schemeComponent?: SchemeComponent | null;
  manualVerificationRequired?: boolean;
  scope?: { state?: string; district?: string; season?: string; component?: string; validFrom?: string; validTo?: string };
};
export type EligibilityEvaluation = {
  status: EligibilityState;
  reason: string;
  matchedConditionIds: string[];
  mismatchedConditionIds: string[];
  unknownConditionIds: string[];
};
