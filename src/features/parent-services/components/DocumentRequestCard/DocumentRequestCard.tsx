// DocumentRequestCard (not in the blueprint catalogue; C27). Document requests (#46), prototype P `documents` @2836: the
// document and its status, whose it is, language, copies and purpose, when it was asked for and the fee per copy. Ready:
// where and when to collect it. The fee is the server's and is paid at pickup, so no total is worked out here.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { DocumentRequest, DocumentRequestStatus } from '@skl/shared/api/types/documentRequests';
import { Button } from '@skl/shared/components/primitives/Button';
import { Card } from '@skl/shared/components/primitives/Card';
import { StatusBadge, type StatusTone } from '@skl/shared/components/primitives/StatusBadge';
import { Text } from '@skl/shared/components/primitives/Text';
import { useLargeText } from '@skl/shared/hooks/useLargeText';
import { isoParts, isoRanges, stripBidi } from '@skl/shared/i18n/isoLTR';
import { useLanguage } from '@skl/shared/i18n/I18nProvider';
import { useTheme } from '@skl/shared/theme';
import { formatDay } from '@skl/shared/utils/dates';
import { formatUSD } from '@skl/shared/utils/format';

const TONE: Record<DocumentRequestStatus, StatusTone> = {
  pending: 'warning',
  processing: 'info',
  ready: 'success',
  delivered: 'neutral',
  rejected: 'danger',
};

export interface DocumentRequestCardProps {
  request: DocumentRequest;
  /** Server label: "Mon–Fri 07:30–14:00". */
  pickupHours?: string | null;
  /** The ready PDF: only given where the backend has the download (not in live builds, ADR-054). */
  onDownload?: () => void;
  downloading?: boolean;
  testID?: string;
}

export function DocumentRequestCard({ request: r, pickupHours, onDownload, downloading = false, testID }: DocumentRequestCardProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { language } = useLanguage();
  const large = useLargeText();
  const id = testID ?? `documentCard.${r.id}`;
  const status = t(`documents.status.${r.status}`);
  const rtl = language === 'ar';
  const title = r.typeLabel;
  const who = isoParts(r.studentName, rtl);
  const what = isoParts(
    [t(`documents.language.${r.language}`), t('documents.copies', { count: r.copies }), t(`documents.delivery.${r.deliveryMethod}`), r.purpose].filter(Boolean).join(' · '),
    rtl,
  );
  const fee = r.feeUsd ? t('documents.feeAtPickup', { amount: formatUSD(r.feeUsd, language) }) : t('documents.free');
  const asked = `${t('documents.requested', { date: formatDay(r.requestedAt.slice(0, 10), language, 'medium') })} · ${fee}`;
  const hours = pickupHours && rtl ? isoRanges(pickupHours) : pickupHours;
  const pdfOnly = r.deliveryMethod === 'pdf';
  const ready =
    r.status !== 'ready'
      ? undefined
      : pdfOnly
        ? t('documents.readyPdf')
        : hours
          ? t('documents.readyHours', { hours })
          : t('documents.ready');

  return (
    <Card testID={id}>
      <View
        accessible
        accessibilityLabel={stripBidi([title, status, who, what, asked, ready].filter(Boolean).join(', '))}
        testID={`${id}.info`}
        style={{ gap: theme.space[2] }}
      >
        <View style={[large ? styles.stacked : styles.head, { gap: theme.space[2] }]}>
          <View style={[large ? null : styles.fill, { gap: theme.space[1] }]}>
            <Text variant="body" weight={700}>
              {title}
            </Text>
          </View>
          <StatusBadge label={status} tone={TONE[r.status]} size="S" testID={`${id}.status`} />
        </View>
        <View style={{ gap: theme.space[1] }}>
          <Text variant="bodySmall" weight={600}>
            {who}
          </Text>
          <Text variant="bodySmall" color="textMuted">
            {what}
          </Text>
          <Text variant="caption" color="textMuted">
            {asked}
          </Text>
        </View>
        {ready ? (
          <Text variant="bodySmall" weight={700} color="successOn" testID={`${id}.ready`}>
            {ready}
          </Text>
        ) : null}
      </View>
      {onDownload && r.hasReadyPdf ? (
        <View style={{ marginTop: theme.space[3] }}>
          <Button
            variant="secondary"
            icon="download"
            label={t('documents.download')}
            loading={downloading}
            onPress={onDownload}
            testID={`${id}.download`}
          />
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'flex-start' },
  stacked: { alignItems: 'flex-start' },
  fill: { flex: 1, minWidth: 0 },
});
