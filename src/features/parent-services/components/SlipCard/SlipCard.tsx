// SlipCard (not in the blueprint catalogue; C26). Permission slips (#42), prototype P `slips` @2810: title and status
// tag, when, the details, the cost, "Sign by …" and, while it can still be answered, Decline / Review & sign. Answered:
// who and when. Past the deadline: no buttons, the server would refuse (422).
// Title, when and details are server labels.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { PermissionSlip, SlipStatus } from '@skl/shared/api/types/slips';
import { useLargeText } from '@skl/shared/hooks/useLargeText';
import { isoRanges } from '@skl/shared/i18n/isoLTR';
import { useLanguage } from '@skl/shared/i18n/I18nProvider';
import { useTheme } from '@skl/shared/theme';
import { formatDay } from '@skl/shared/utils/dates';
import { formatUSD } from '@skl/shared/utils/format';
import { Button } from '@skl/shared/components/primitives/Button';
import { Card } from '@skl/shared/components/primitives/Card';
import { StatusBadge, type StatusTone } from '@skl/shared/components/primitives/StatusBadge';
import { Text } from '@skl/shared/components/primitives/Text';

const TONE: Record<SlipStatus, StatusTone> = { pending: 'warning', signed: 'success', declined: 'danger' };

export interface SlipCardProps {
  slip: PermissionSlip;
  /** The school day, "2026-11-16": a slip can be answered up to and including its deadline. */
  today: string;
  onSign?: (slip: PermissionSlip) => void;
  onDecline?: (slip: PermissionSlip) => void;
  /** The "declined" answer is being sent. */
  declining?: boolean;
  /** Another slip's answer is being sent. */
  disabled?: boolean;
  testID?: string;
}

export function SlipCard({ slip, today, onSign, onDecline, declining = false, disabled = false, testID }: SlipCardProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { language } = useLanguage();
  const large = useLargeText();
  const id = testID ?? `slipCard.${slip.slipId}`;
  const label = (s: string) => (language === 'ar' ? isoRanges(s) : s);
  const title = label(slip.title);
  const pending = slip.status === 'pending';
  const closed = pending && (slip.isPastDeadline ?? slip.deadline < today);
  const deadline = formatDay(slip.deadline, language, 'medium');
  const status = t(`slips.status.${slip.status}`);
  const amount = slip.fee ? formatUSD(slip.fee, language) : undefined;
  const cost = !amount ? t('slips.free') : t(slip.status === 'signed' ? 'slips.addedToFees' : 'slips.tripFee', { amount });
  const answeredOn = !pending && slip.signedAt ? formatDay(slip.signedAt, language, 'medium') : undefined;
  const answered = answeredOn
    ? slip.signedBy
      ? t(slip.status === 'signed' ? 'slips.signedBy' : 'slips.declinedBy', { name: slip.signedBy, date: answeredOn })
      : t(slip.status === 'signed' ? 'slips.signedOn' : 'slips.declinedOn', { date: answeredOn })
    : undefined;
  const due = pending ? t(closed ? 'slips.closed' : 'slips.signBy', { date: deadline }) : undefined;

  return (
    <Card testID={id}>
      <View style={{ gap: theme.space[3] }}>
        <View
          accessible
          accessibilityLabel={[title, status, label(slip.eventWindow), slip.details, cost, due, answered].filter(Boolean).join(', ')}
          style={{ gap: theme.space[3] }}
        >
          <View style={[large ? styles.stacked : styles.head, { gap: theme.space[2] }]}>
            <View style={[large ? null : styles.fill, { gap: theme.space[1] }]}>
              <Text variant="body" weight={800}>
                {title}
              </Text>
              <Text variant="bodySmall" color="textMuted">
                {label(slip.eventWindow)}
              </Text>
            </View>
            <StatusBadge label={status} tone={TONE[slip.status]} size="S" testID={`${id}.status`} />
          </View>
          <Text variant="bodySmall">{label(slip.details)}</Text>
          <View style={[styles.wrap, { gap: theme.space[2] }]}>
            <StatusBadge label={cost} tone="neutral" size="S" wrap testID={`${id}.cost`} />
            {due ? <StatusBadge label={due} tone={closed ? 'neutral' : 'danger'} size="S" wrap testID={`${id}.due`} /> : null}
            {answered ? (
              <Text variant="caption" color="textMuted" testID={`${id}.answered`}>
                {answered}
              </Text>
            ) : null}
          </View>
        </View>
        {pending && !closed && onSign && onDecline ? (
          <View style={[large ? null : styles.row, { gap: theme.space[2] }]}>
            <View style={large ? null : styles.fill}>
              <Button
                variant="outline"
                size="S"
                label={t('slips.decline')}
                accessibilityLabel={t('slips.declineA11y', { title: slip.title })}
                loading={declining}
                disabled={disabled}
                onPress={() => onDecline(slip)}
                testID={`${id}.decline`}
              />
            </View>
            <View style={large ? null : styles.fill}>
              <Button
                size="S"
                icon="signature"
                label={t('slips.review')}
                accessibilityLabel={t('slips.reviewA11y', { title: slip.title })}
                disabled={declining || disabled}
                onPress={() => onSign(slip)}
                testID={`${id}.sign`}
              />
            </View>
          </View>
        ) : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'flex-start' },
  stacked: { alignItems: 'flex-start' },
  row: { flexDirection: 'row' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  fill: { flex: 1, minWidth: 0 },
});
