// #31 Checkout (spec-screens #31, prototype P `payFees` @3147, `confirmPay` @3171). Parents, card only: the other methods
// are recorded by the Finance Office and a callout says so (spec "Decided"). Three steps in one sheet: pay, add a card,
// done. The amount is what the rows add up to; the server works out the real total and the last step shows that one.
// It stays mounted while closed: a payment that ends after the sheet was closed, or while other fees are on display, says
// so in a toast. usePayFees makes sure a retry never pays twice.
import React, { useRef, useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { errorMessageKey, isAppError, isOutcomeUnknown } from '@skl/shared/api/errors';
import type { FeeItem, PaymentResult, SavedCard } from '@skl/shared/api/types/fees';
import { KeyValueCard } from '@skl/shared/components/data-display/KeyValueCard';
import { ListRow } from '@skl/shared/components/data-display/ListRow';
import { SavedCardRow } from './SavedCardRow';
import { Callout } from '@skl/shared/components/feedback/Callout';
import { BottomSheet } from '@skl/shared/components/overlays/BottomSheet';
import { useToast } from '@skl/shared/components/overlays/Toast';
import { Button } from '@skl/shared/components/primitives/Button';
import { Card } from '@skl/shared/components/primitives/Card';
import { statusTone } from '@skl/shared/components/primitives/StatusBadge';
import { Text } from '@skl/shared/components/primitives/Text';
import { useNetworkStatus } from '@skl/shared/hooks/useNetworkStatus';
import { useNow } from '@skl/shared/hooks/useNow';
import { isoLTR } from '@skl/shared/i18n/isoLTR';
import { useLanguage } from '@skl/shared/i18n/I18nProvider';
import { useTheme } from '@skl/shared/theme';
import { isExpired } from '@skl/shared/utils/card';
import { beirutDay } from '@skl/shared/utils/dates';
import { formatUSD } from '@skl/shared/utils/format';
import { haptics } from '@skl/shared/utils/haptics';
import { feesTotal, usePayFees } from '@skl/shared/features/fees/api';
import type { FeesCheckoutProps } from '@skl/shared/features/fees/screens/FeesScreen';
import { useOpenReceipt } from '@skl/shared/features/fees/useOpenReceipt';
import { AddCardForm } from './AddCardForm';

type Step = 'pay' | 'card';
interface PayError {
  title: string;
  text?: string;
  /** It may have been paid: only the same request can be tried again. */
  unknown?: boolean;
}

const sameFees = (fees: FeeItem[] | null, ids: string[]) =>
  !!fees && fees.length === ids.length && fees.every(f => ids.includes(f.feeId));

export function CheckoutSheet({ fees, studentId, savedCards, onClose, onPaid }: FeesCheckoutProps) {
  const { t } = useTranslation();
  const { language } = useLanguage();
  const toast = useToast();
  const { isOnline } = useNetworkStatus();
  const today = beirutDay(useNow());
  const [step, setStep] = useState<Step>('pay');
  const [picked, setPicked] = useState<string | null>(null);
  /** Just saved. Listed even if the refetch of the saved cards failed. */
  const [added, setAdded] = useState<SavedCard | null>(null);
  const [result, setResult] = useState<PaymentResult | null>(null);
  const [error, setError] = useState<PayError | null>(null);
  const sentOnline = useRef(true);

  const close = () => {
    setStep('pay');
    setResult(null);
    setError(null);
    onClose();
  };

  // TanStack calls the newest callbacks, so `fees` is what the sheet shows now.
  const pay = usePayFees(studentId, {
    onSuccess: (res, vars) => {
      haptics.light();
      onPaid();
      if (sameFees(fees, vars.feeIds)) {
        setResult(res);
      } else {
        toast.show({ tone: 'success', message: t('fees.success.toast', { amount: formatUSD(res.amount, language) }) });
      }
    },
    onError: (e, vars) => {
      haptics.error();
      const shown = sameFees(fees, vars.feeIds);
      if (isAppError(e) && e.status === 409 && (!e.code || e.code === 'ALREADY_PAID')) {
        toast.show({ tone: 'info', message: t('errors.ALREADY_PAID') });
        onPaid();
        if (shown) {
          close();
        }
        return;
      }
      // Without a connection when Pay was tapped, nothing was sent. Otherwise it may have been paid.
      const unknown = isOutcomeUnknown(e) && sentOnline.current;
      const title = t(unknown ? 'fees.checkout.unknownTitle' : errorMessageKey(e));
      if (shown) {
        setError({ title, text: unknown ? t('fees.checkout.unknownBody') : undefined, unknown });
      } else {
        toast.show({ tone: 'error', message: title });
      }
    },
  });

  const cards = added && !savedCards.some(c => c.savedCardId === added.savedCardId) ? [...savedCards, added] : savedCards;
  const usable = cards.filter(c => !isExpired(c.expMonth, c.expYear, today));
  const cardId = (usable.find(c => c.savedCardId === picked) ?? usable.find(c => c.isDefault) ?? usable[0])?.savedCardId;
  const title = result ? t('fees.receipt.title') : t(step === 'card' ? 'fees.card.title' : 'fees.checkout.title');

  return (
    // 'full' for the card form's keyboard; switching the variant while open would make the sheet jump.
    <BottomSheet visible={!!fees} onClose={close} variant="full" title={title} testID="checkout">
      {!fees ? null : result ? (
        <Done result={result} onClose={close} />
      ) : step === 'card' ? (
        <AddCardForm
          today={today}
          onBack={() => setStep('pay')}
          onSaved={card => {
            setAdded(card);
            setPicked(card.savedCardId);
            setError(null);
            setStep('pay');
          }}
        />
      ) : (
        <PayStep
          fees={fees}
          savedCards={cards}
          cardId={cardId}
          today={today}
          busy={pay.isPending}
          error={error}
          onPick={id => {
            setPicked(id);
            setError(null);
          }}
          onAddCard={() => setStep('card')}
          onPay={() => {
            if (cardId && !pay.isPending) {
              setError(null);
              sentOnline.current = isOnline;
              pay.mutate({ feeIds: fees.map(f => f.feeId), savedCardId: cardId });
            }
          }}
        />
      )}
    </BottomSheet>
  );
}

interface PayStepProps {
  fees: FeeItem[];
  savedCards: SavedCard[];
  cardId: string | undefined;
  today: string;
  busy: boolean;
  error: PayError | null;
  onPick: (savedCardId: string) => void;
  onAddCard: () => void;
  onPay: () => void;
}

function PayStep({ fees, savedCards, cardId, today, busy, error, onPick, onAddCard, onPay }: PayStepProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { language } = useLanguage();
  const total = formatUSD(feesTotal(fees), language);
  const locked = busy || !!error?.unknown;
  return (
    <View style={{ gap: theme.space[4] }}>
      <KeyValueCard
        testID="checkout.summary"
        rows={[
          ...fees.map(f => ({ key: f.feeId, label: f.title, value: formatUSD(f.remainingAmountUsd, language), tabular: true })),
          ...(fees.length > 1 ? [{ key: 'total', label: t('fees.checkout.amountDue'), value: total, tabular: true }] : []),
        ]}
      />
      <View style={{ gap: theme.space[2] }}>
        <Text variant="overline" color="textMuted" accessibilityRole="header">
          {t('fees.checkout.method')}
        </Text>
        {savedCards.length > 0 ? (
          <View accessibilityRole="radiogroup" style={{ gap: theme.space[2] }}>
            {savedCards.map(card => (
              <SavedCardRow
                key={card.savedCardId}
                card={card}
                today={today}
                selected={card.savedCardId === cardId}
                disabled={locked}
                onSelect={c => onPick(c.savedCardId)}
                testID={`checkout.card.${card.last4}`}
              />
            ))}
          </View>
        ) : null}
        <Card style={{ paddingVertical: theme.space[1] }}>
          <ListRow icon="plus" title={t('fees.checkout.addCard')} chevron disabled={locked} onPress={onAddCard} testID="checkout.addCard" />
        </Card>
      </View>
      {error ? (
        <Callout announce tone={error.unknown ? 'warning' : 'danger'} title={error.title} text={error.text} testID="checkout.error" />
      ) : null}
      {cardId ? null : (
        <Text variant="bodySmall" color="textMuted" align="center" testID="checkout.needCard">
          {t('fees.checkout.needCard')}
        </Text>
      )}
      <Button
        label={t('fees.checkout.pay', { amount: total })}
        icon="lock"
        disabled={!cardId}
        loading={busy}
        onPress={onPay}
        testID="checkout.pay"
      />
      <Callout tone="info" title={t('fees.checkout.otherTitle')} text={t('fees.checkout.otherBody')} testID="checkout.other" />
    </View>
  );
}

function Done({ result, onClose }: { result: PaymentResult; onClose: () => void }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { language } = useLanguage();
  const receipt = useOpenReceipt();
  const ltr = (s: string) => (language === 'ar' ? isoLTR(s) : s);
  return (
    <View style={{ gap: theme.space[4] }} testID="checkout.done">
      <Callout
        announce
        tone="success"
        title={t('fees.success.title')}
        text={result.receiptEmailSentTo ? t('fees.success.receipt', { email: ltr(result.receiptEmailSentTo) }) : undefined}
        testID="checkout.success"
      />
      <KeyValueCard
        testID="checkout.receipt"
        rows={[
          { key: 'amount', label: t('fees.receipt.amount'), value: formatUSD(result.amount, language), tabular: true },
          { key: 'status', label: t('fees.receipt.status'), badge: { label: t('fees.paid'), tone: statusTone('paid') } },
          { key: 'reference', label: t('fees.success.reference'), value: ltr(result.referenceCode), tabular: true },
        ]}
      />
      {receipt.error ? <Callout announce tone="danger" title={receipt.error} testID="checkout.receiptError" /> : null}
      <Button label={t('common.done')} onPress={onClose} testID="checkout.finish" />
      <Button
        variant="secondary"
        label={t('fees.receipt.download')}
        icon="download"
        loading={receipt.isPending}
        onPress={() => {
          receipt.open(result.receiptId);
        }}
        testID="checkout.download"
      />
    </View>
  );
}
