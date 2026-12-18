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
import { endpoints } from '@skl/shared/api/endpoints';
import { useFeatureAvailable } from '@skl/shared/api/availability';
import { errorMessageKey } from '@skl/shared/api/errors';
import { useToast } from '@skl/shared/components/overlays/Toast';
import { useDocumentDownload, useDocumentRequests } from '@skl/shared/features/documentRequests/api';
import { openExternal } from '@skl/shared/services/openExternal';
import { haptics } from '@skl/shared/utils/haptics';
import { useActiveChild } from '@skl/shared/hooks/useActiveChild';
import { useLanguage } from '@skl/shared/i18n/I18nProvider';
import { useTheme } from '@skl/shared/theme';
import { DocumentRequestCard } from '../components/DocumentRequestCard';
import { NewDocumentSheet } from '../components/NewDocumentSheet';

export function DocumentsScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { language } = useLanguage();
  const active = useActiveChild();
  const documents = useDocumentRequests(language);
  const toast = useToast();
  // The PDF link is a direct-API route: live builds have no download (ADR-054).
  const canDownload = useFeatureAvailable(endpoints.documentRequests.download);
  const download = useDocumentDownload();
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const ask = () => setAsking(true);
  const open = async (requestId: string) => {
    setDownloadingId(requestId);
    try {
      await openExternal((await download.mutateAsync(requestId)).url);
      haptics.light();
      toast.show({ tone: 'success', message: t('documents.downloadOpened') });
    } catch (e) {
      haptics.error();
      toast.show({ tone: 'error', message: t(errorMessageKey(e)) });
    } finally {
      setDownloadingId(null);
    }
  };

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
                  key={r.id}
                  request={r}
                  pickupHours={d.pickupHours}
                  onDownload={canDownload ? () => open(r.id) : undefined}
                  downloading={downloadingId === r.id}
                  testID={`documents.card.${r.id}`}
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
