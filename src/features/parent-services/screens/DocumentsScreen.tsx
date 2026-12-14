// #46 Document requests (spec-screens #46, prototype P `documents` @2836). Parents: every child's requests to the
// Registrar, the newest first, and "New request" (#47). Pickup hours and the note are the server's text.
import React, { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { DocumentRequests } from '@skl/shared/api/types/documentRequests';
import { SectionHeader } from '@skl/shared/components/data-display/SectionHeader';
import { Screen } from '@skl/shared/components/layout/Screen';
import { Button } from '@skl/shared/components/primitives/Button';
import { Text } from '@skl/shared/components/primitives/Text';
import { useDocumentRequests } from '@skl/shared/features/documentRequests/api';
import { useActiveChild } from '@skl/shared/hooks/useActiveChild';
import { useLanguage } from '@skl/shared/i18n/I18nProvider';
import { useTheme } from '@skl/shared/theme';
import { DocumentRequestCard } from '../components/DocumentRequestCard';
import { NewDocumentSheet } from '../components/NewDocumentSheet';
import { documentTitle, officialArabicTitle } from '../documentTitle';

export function DocumentsScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { language } = useLanguage();
  const active = useActiveChild();
  const documents = useDocumentRequests(language);
  const [asking, setAsking] = useState(false);
  const ask = () => setAsking(true);

  return (
    <>
      <Screen
        testID="documents"
        header={{ title: t('documents.title'), subtitle: t('documents.subtitle') }}
        query={documents}
        isEmpty={(d: DocumentRequests) => d.requests.length === 0}
        empty={{
          icon: 'file-badge',
          title: t('documents.emptyTitle'),
          message: t('documents.emptyBody'),
          actionLabel: t('documents.new'),
          onAction: ask,
        }}
        skeleton={{ variant: 'card', count: 3 }}
      >
        {(d: DocumentRequests) => (
          <View style={{ gap: theme.space[4] }}>
            <Button label={t('documents.new')} icon="plus" onPress={ask} testID="documents.new" />
            <View style={{ gap: theme.space[3] }} testID="documents.list">
              <SectionHeader title={t('documents.yours')} />
              {d.requests.map(r => (
                <DocumentRequestCard
                  key={r.requestId}
                  request={r}
                  title={documentTitle(r.type, d.documentTypes, language, t)}
                  arabicTitle={officialArabicTitle(r.type, d.documentTypes, language)}
                  pickupHours={d.pickupHours}
                  testID={`documents.card.${r.requestId}`}
                />
              ))}
            </View>
            {d.processingNote ? (
              <Text variant="caption" color="textMuted" testID="documents.note">
                {d.processingNote}
              </Text>
            ) : null}
          </View>
        )}
      </Screen>
      <NewDocumentSheet
        visible={asking}
        documentTypes={documents.data?.documentTypes ?? []}
        students={active.children}
        studentId={active.studentId}
        onClose={() => setAsking(false)}
      />
    </>
  );
}
