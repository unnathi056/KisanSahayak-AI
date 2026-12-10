export type ChecklistComponent = 'A' | 'B' | 'C-IPS' | 'C-FLS';

export function getGeneralDocumentGuidanceNotice(
  hasVerifiedDocuments: boolean,
  language: 'en' | 'kn',
): string | null {
  if (hasVerifiedDocuments) return null;
  return language === 'kn'
    ? 'ಮೇಲಿನ ದಾಖಲೆ ಉದಾಹರಣೆಗಳು ಸಾಮಾನ್ಯ ಮಾರ್ಗದರ್ಶನ ಮಾತ್ರ; ಅವು ದೃಢೀಕರಿಸಿದ ಅಪ್‌ಲೋಡ್ ಅವಶ್ಯಕತೆಗಳಲ್ಲ. ಪ್ರಸ್ತುತ ಸೂಚನೆಗಳಿಗಾಗಿ ಅಧಿಕೃತ ಯೋಜನಾ ಪೋರ್ಟಲ್ ಪರಿಶೀಲಿಸಿ.'
    : 'Any document examples above are general guidance only and are NOT confirmed upload requirements. Check the official scheme portal for current instructions.';
}

export function filterChecklistDocuments<T extends { component: ChecklistComponent | null }>(
  schemeId: string,
  selectedComponent: ChecklistComponent | null,
  documents: readonly T[],
): T[] {
  return documents.filter(document =>
    document.component === null ||
    (schemeId === 'pm-kusum' && selectedComponent !== null && document.component === selectedComponent),
  );
}

export function localizedConditionExplanation(
  explanation: string | null,
  explanationKn: string | null | undefined,
  language: 'en' | 'kn',
): string | null {
  return language === 'kn' ? explanationKn?.trim() || explanation : explanation;
}
