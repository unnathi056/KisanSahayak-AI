import type {
  ChecklistDocumentView,
  ChecklistComponent,
  ChecklistManifest,
  ChecklistManifestDocument,
  ChecklistManifestStatus,
} from './types.js';

const manifestStatuses: ChecklistManifestStatus[] = [
  'NOT_RESEARCHED',
  'RESEARCH_IN_PROGRESS',
  'VERIFIED_ITEMS_AVAILABLE',
  'NO_CONFIRMED_ITEMS',
];
const checklistComponents: ChecklistComponent[] = ['A', 'B', 'C-IPS', 'C-FLS'];
const verificationStatuses = ['VERIFIED', 'NEEDS_VERIFICATION', 'UNVERIFIED'];
// Add domains only after checking them against an official scheme portal.
const reviewedOfficialHosts = new Set([
  'pmkisan.gov.in',
  'www.pmkisan.gov.in',
  'pmfby.gov.in',
  'www.pmfby.gov.in',
  'mnre.gov.in',
  'www.mnre.gov.in',
  'pmkusum.mnre.gov.in',
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isChecklistComponent(value: unknown): value is ChecklistComponent {
  return typeof value === 'string' && checklistComponents.includes(value as ChecklistComponent);
}

function boundedText(value: unknown, maxLength: number): string | null {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  if (!text || text.length > maxLength) return null;
  return text;
}

function validDate(value: unknown, now = new Date()): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === value &&
    date.getTime() <= now.getTime();
}

function sourceUrl(value: unknown): string | null | undefined {
  if (value === null) return null;
  if (typeof value !== 'string') return undefined;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' &&
      reviewedOfficialHosts.has(url.hostname.toLowerCase()) &&
      !url.username &&
      !url.password &&
      !url.port
      ? url.toString()
      : undefined;
  } catch {
    return undefined;
  }
}

function parseDocument(value: unknown): ChecklistManifestDocument | null {
  if (!isRecord(value)) return null;
  const documentKey = boundedText(value.documentKey, 120);
  const label = boundedText(value.label, 120);
  const labelKn = boundedText(value.labelKn, 120);
  const category = value.category;
  const component = value.component;
  const verificationStatus = value.verificationStatus;
  const officialSourceUrl = sourceUrl(value.officialSourceUrl);
  const lastVerifiedAt = value.lastVerifiedAt;
  const rawConditionExplanation = value.conditionExplanation;
  const rawConditionExplanationKn = value.conditionExplanationKn;
  const conditionExplanation = rawConditionExplanation === null
    ? null
    : boundedText(rawConditionExplanation, 500);
  const conditionExplanationKn = rawConditionExplanationKn === undefined || rawConditionExplanationKn === null
    ? null
    : boundedText(rawConditionExplanationKn, 500);

  if (
    !documentKey ||
    !label ||
    !labelKn ||
    (category !== 'MANDATORY' && category !== 'CONDITIONAL') ||
    (component !== null && !isChecklistComponent(component)) ||
    !verificationStatuses.includes(verificationStatus as string) ||
    officialSourceUrl === undefined ||
    (lastVerifiedAt !== null && !validDate(lastVerifiedAt)) ||
    (rawConditionExplanation !== null && !conditionExplanation) ||
    (rawConditionExplanationKn !== undefined && rawConditionExplanationKn !== null && !conditionExplanationKn) ||
    (category === 'CONDITIONAL' && !conditionExplanation)
  ) return null;

  if (verificationStatus === 'VERIFIED' && (!officialSourceUrl || !validDate(lastVerifiedAt))) return null;

  return {
    documentKey,
    label,
    labelKn,
    category,
    component,
    conditionExplanation,
    conditionExplanationKn,
    officialSourceUrl,
    verificationStatus: verificationStatus as ChecklistManifestDocument['verificationStatus'],
    lastVerifiedAt,
  };
}

function emptyManifest(status: ChecklistManifestStatus): ChecklistManifest {
  return { version: 1, status, documents: [] };
}

export function normalizeChecklistManifest(value: unknown): ChecklistManifest {
  if (value === undefined || value === null) return emptyManifest('NOT_RESEARCHED');
  if (!isRecord(value)) return emptyManifest('RESEARCH_IN_PROGRESS');

  let invalid = value.version !== 1 || !Array.isArray(value.documents);
  const inputStatus = manifestStatuses.includes(value.status as ChecklistManifestStatus)
    ? value.status as ChecklistManifestStatus
    : 'RESEARCH_IN_PROGRESS';
  if (inputStatus !== value.status) invalid = true;

  const rawDocuments = Array.isArray(value.documents) ? value.documents : [];
  const parsed = rawDocuments.map(parseDocument);
  if (parsed.some(document => document === null)) invalid = true;
  const validDocuments = parsed.filter((document): document is ChecklistManifestDocument => document !== null);
  const keyCounts = new Map<string, number>();
  for (const document of validDocuments) {
    keyCounts.set(document.documentKey, (keyCounts.get(document.documentKey) || 0) + 1);
  }
  const duplicateKeys = new Set([...keyCounts].filter(([, count]) => count > 1).map(([key]) => key));
  if (duplicateKeys.size) invalid = true;
  const documents = validDocuments.filter(document => !duplicateKeys.has(document.documentKey));

  if (
    (inputStatus === 'NOT_RESEARCHED' && rawDocuments.length > 0) ||
    (inputStatus === 'VERIFIED_ITEMS_AVAILABLE' && !documents.some(document => document.verificationStatus === 'VERIFIED')) ||
    (inputStatus === 'NO_CONFIRMED_ITEMS' && documents.some(document => document.verificationStatus === 'VERIFIED'))
  ) invalid = true;

  return {
    version: 1,
    status: invalid ? 'RESEARCH_IN_PROGRESS' : inputStatus,
    documents,
  };
}

export function getChecklistDocuments(manifest: unknown): ChecklistDocumentView[] {
  return normalizeChecklistManifest(manifest).documents.flatMap((document, index) =>
    document.verificationStatus === 'VERIFIED' ? [{ ...document, index }] : [],
  );
}
