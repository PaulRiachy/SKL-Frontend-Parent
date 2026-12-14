// #43 Sign a permission slip (spec-screens #43, prototype P `signSlip` @3080). Parents: the details again (the consent
// line points at them), child, when and cost, the name (filled in) and the consent tick, which names the fee. Sign stays off until both are there. No drawn signature: the
// request has no field for one (ADR-034). 409 / 422 (answered meanwhile, too late) closes, says why and refreshes.
import React, { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { errorMessageKey, isAppError } from '@skl/shared/api/errors';
import type { PermissionSlip } from '@skl/shared/api/types/slips';
import { useAuth } from '@skl/shared/auth/AuthProvider';
import { KeyValueCard } from '@skl/shared/components/data-display/KeyValueCard';
import { Callout } from '@skl/shared/components/feedback/Callout';
import { BottomSheet } from '@skl/shared/components/overlays/BottomSheet';
import { useToast } from '@skl/shared/components/overlays/Toast';
import { Button } from '@skl/shared/components/primitives/Button';
import { Checkbox } from '@skl/shared/components/primitives/Checkbox';
import { Text } from '@skl/shared/components/primitives/Text';
import { TextField } from '@skl/shared/components/primitives/TextField';
import { useMounted } from '@skl/shared/hooks/useMounted';
import { isoRanges } from '@skl/shared/i18n/isoLTR';
import { useLanguage } from '@skl/shared/i18n/I18nProvider';
import { useTheme } from '@skl/shared/theme';
import { formatUSD } from '@skl/shared/utils/format';
import { haptics } from '@skl/shared/utils/haptics';
import { isSlipClosed, useRespondSlip } from '@skl/shared/features/slips/api';

/** 409 → already answered, 422 → too late, also when the server sends no code. */
export function slipErrorKey(e: unknown): string {
  if (isAppError(e) && isSlipClosed(e)) {
    return e.status === 409 ? 'errors.SLIP_ALREADY_ANSWERED' : 'errors.SLIP_DEADLINE_PASSED';
  }
  return errorMessageKey(e);
}

export interface SignSlipSheetProps {
  /** Open when set. */
  slip: PermissionSlip | null;
  studentId: string;
  /** "Omar Haddad · EB9 B". */
  childLine: string;
  /** "Omar", for the consent line. */
  childName: string;
  onClose: () => void;
}

export function SignSlipSheet({ slip, ...rest }: SignSlipSheetProps) {
  const { t } = useTranslation();
  return (
    <BottomSheet visible={!!slip} onClose={rest.onClose} variant="full" title={t('slips.sign.title')} testID="slipSheet">
      {slip ? <Form key={slip.slipId} slip={slip} {...rest} /> : null}
    </BottomSheet>
  );
}

function Form({ slip, studentId, childLine, childName, onClose }: SignSlipSheetProps & { slip: PermissionSlip }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { language } = useLanguage();
  const { user } = useAuth();
  const toast = useToast();
  const mounted = useMounted();
  const [name, setName] = useState(user?.fullName ?? '');
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const label = (s: string) => (language === 'ar' ? isoRanges(s) : s);
  const amount = slip.fee ? formatUSD(slip.fee, language) : undefined;

  const respond = useRespondSlip(studentId, {
    onSuccess: res => {
      haptics.light();
      toast.show({
        tone: 'success',
        message: res.createdFee
          ? t('slips.signedWithFee', { amount: formatUSD(res.createdFee.amount, language) })
          : t('slips.signed'),
      });
      if (mounted.current) {
        onClose();
      }
    },
    onError: e => {
      haptics.error();
      const closed = isSlipClosed(e);
      const message = t(slipErrorKey(e));
      if (mounted.current && !closed) {
        setError(message);
        return;
      }
      toast.show({ tone: closed ? 'info' : 'error', message });
      if (mounted.current) {
        onClose();
      }
    },
  });
  const busy = respond.isPending;
  const ready = consent && !!name.trim();

  const submit = () => {
    if (!ready || busy) {
      return;
    }
    setError(undefined);
    respond.mutate({ slipId: slip.slipId, response: { decision: 'signed', signerName: name.trim(), confirmedConsent: true } });
  };

  return (
    <View style={{ gap: theme.space[4] }}>
      <Text variant="body" weight={700} testID="slipSheet.slip">
        {label(slip.title)}
      </Text>
      <Text variant="bodySmall" testID="slipSheet.text">
        {label(slip.details)}
      </Text>
      <KeyValueCard
        testID="slipSheet.details"
        rows={[
          { key: 'child', label: t('slips.sign.child'), value: childLine },
          { key: 'when', label: t('slips.sign.when'), value: label(slip.eventWindow) },
          { key: 'cost', label: t('slips.sign.cost'), value: amount ? t('slips.sign.costFee', { amount }) : t('slips.free') },
        ]}
      />
      <TextField
        label={t('slips.sign.name')}
        value={name}
        onChange={setName}
        error={name.trim() ? undefined : t('signature.nameRequired')}
        disabled={busy}
        autoComplete="name"
        testID="slipSheet.name"
      />
      <Checkbox
        checked={consent}
        onChange={setConsent}
        label={amount ? t('slips.sign.consentFee', { name: childName, amount }) : t('slips.sign.consentFree')}
        disabled={busy}
        testID="slipSheet.consent"
      />
      {error ? <Callout announce tone="danger" title={error} testID="slipSheet.error" /> : null}
      <Button
        label={t('slips.sign.submit')}
        icon="signature"
        disabled={!ready}
        loading={busy}
        onPress={submit}
        testID="slipSheet.submit"
      />
    </View>
  );
}
