// The name of a document type (#46, #47). The server's titles come first; the spec has no French one (ADR-035), so French
// falls back to our own text, as does a missing Arabic title.
import type { TFunction } from 'i18next';
import type { DocumentType, DocumentTypeInfo } from '@skl/shared/api/types/documentRequests';
import type { Language } from '@skl/shared/i18n/languages';

export function documentTitle(type: DocumentType, types: DocumentTypeInfo[], language: Language, t: TFunction): string {
  const info = types.find(d => d.type === type);
  const title = language === 'ar' ? info?.titleAr : language === 'fr' ? info?.titleFr : info?.titleEn;
  return title ?? t(`documents.type.${type}`);
}

/**
 * The document's official Arabic name, shown next to the translated one (user's decision, C27: the school certificate is a
 * legal document). As in the prototype, only types the server gives an Arabic title have it. The Arabic app already shows it.
 */
export function officialArabicTitle(type: DocumentType, types: DocumentTypeInfo[], language: Language): string | undefined {
  return language === 'ar' ? undefined : types.find(d => d.type === type)?.titleAr ?? undefined;
}
