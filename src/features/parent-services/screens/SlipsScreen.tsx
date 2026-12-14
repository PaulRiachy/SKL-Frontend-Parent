// #42 Permission slips (spec-screens #42, prototype P `slips` @2810). Parents: the active child's slips, the ones to
// answer first. "Review & sign" opens #43. Decline asks first: an answer can't be changed (409).
import React, { useState } from 'react';
import { Alert, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { PermissionSlip, StudentSlips } from '@skl/shared/api/types/slips';
import { SlipCard } from '../components/SlipCard';
import { Screen } from '@skl/shared/components/layout/Screen';
import { useToast } from '@skl/shared/components/overlays/Toast';
import { useNow } from '@skl/shared/hooks/useNow';
import { useStudentScope } from '@skl/shared/hooks/useStudentScope';
import { useLanguage } from '@skl/shared/i18n/I18nProvider';
import { useTheme } from '@skl/shared/theme';
import { beirutDay } from '@skl/shared/utils/dates';
import { haptics } from '@skl/shared/utils/haptics';
import { isSlipClosed, useRespondSlip, useStudentSlips } from '@skl/shared/features/slips/api';
import { SignSlipSheet, slipErrorKey } from '../components/SignSlipSheet';

export function SlipsScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { language } = useLanguage();
  const scope = useStudentScope();
  const studentId = scope.studentId ?? '';
  const slips = useStudentSlips(scope.studentId, language);
  const today = beirutDay(useNow());
  const toast = useToast();
  const [signing, setSigning] = useState<PermissionSlip | null>(null);

  const decline = useRespondSlip(studentId, {
    onSuccess: () => {
      haptics.light();
      toast.show({ tone: 'success', message: t('slips.declined') });
    },
    onError: e => {
      haptics.error();
      toast.show({ tone: isSlipClosed(e) ? 'info' : 'error', message: t(slipErrorKey(e)) });
    },
  });

  const onDecline = (slip: PermissionSlip) => {
    Alert.alert(
      t('slips.declineTitle'),
      t('slips.declineBody', { title: slip.title }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('slips.decline'),
          style: 'destructive',
          onPress: () => decline.mutate({ slipId: slip.slipId, response: { decision: 'declined' } }),
        },
      ],
      { cancelable: true },
    );
  };

  return (
    <>
      <Screen
        testID="slips"
        header={{ title: t('slips.title'), subtitle: scope.childLine }}
        query={slips}
        isEmpty={(d: StudentSlips) => d.items.length === 0}
        empty={{ icon: 'file-signature', title: t('slips.emptyTitle'), message: t('slips.emptyBody') }}
        skeleton={{ variant: 'card', count: 3 }}
      >
        {(d: StudentSlips) => (
          <View style={{ gap: theme.space[3] }} testID="slips.list">
            {d.items.map(slip => (
              <SlipCard
                key={slip.slipId}
                slip={slip}
                today={today}
                onSign={setSigning}
                onDecline={onDecline}
                declining={decline.isPending && decline.variables?.slipId === slip.slipId}
                disabled={decline.isPending && decline.variables?.slipId !== slip.slipId}
                testID={`slips.card.${slip.slipId}`}
              />
            ))}
          </View>
        )}
      </Screen>
      <SignSlipSheet
        slip={signing}
        studentId={studentId}
        childLine={scope.childLine ?? ''}
        childName={scope.firstName ?? ''}
        onClose={() => setSigning(null)}
      />
    </>
  );
}
