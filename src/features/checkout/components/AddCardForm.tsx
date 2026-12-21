// #31 Add a card (prototype P `addCard` @3167). The details go to the gateway only (services/cardGateway), which gives back
// a token for POST /me/cards. The gateway is a test one (O-3, ADR-071): in mock mode and with the backend sandbox the form says
// which test cards to use; anywhere else there is no form at all.
// Autofill is off, so the phone doesn't offer a real card.
import React, { useRef, useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { errorMessageKey } from '@skl/shared/api/errors';
import type { SavedCard } from '@skl/shared/api/types/fees';
import { Callout } from '@skl/shared/components/feedback/Callout';
import { useToast } from '@skl/shared/components/overlays/Toast';
import { Button } from '@skl/shared/components/primitives/Button';
import { Checkbox } from '@skl/shared/components/primitives/Checkbox';
import { TextField, type TextFieldHandle } from '@skl/shared/components/primitives/TextField';
import { useBackHandler } from '@skl/shared/navigation/useBackHandler';
import { useMounted } from '@skl/shared/hooks/useMounted';
import { isoLTR } from '@skl/shared/i18n/isoLTR';
import { CardGatewayError, isCardGatewayReady, TEST_CARDS } from '@skl/shared/services/cardGateway';
import { useTheme } from '@skl/shared/theme';
import { cardBrand, formatCardNumber, formatExpiry, isCardNumber, isCvc, isExpired, parseExpiry } from '@skl/shared/utils/card';
import { haptics } from '@skl/shared/utils/haptics';
import { useSaveCard } from '@skl/shared/features/fees/api';

const NO_AUTOFILL = { keyboardType: 'number-pad', autoComplete: 'off', textContentType: 'none', importantForAutofill: 'no' } as const;

export interface AddCardFormProps {
  today: string;
  onSaved: (card: SavedCard) => void;
  onBack: () => void;
}

export function AddCardForm({ today, onSaved, onBack }: AddCardFormProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const toast = useToast();
  const mounted = useMounted();
  const saveCard = useSaveCard();
  const [number, setNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvc, setCvc] = useState('');
  const [holder, setHolder] = useState('');
  const [asDefault, setAsDefault] = useState(false);
  const [tried, setTried] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const expiryRef = useRef<TextFieldHandle>(null);
  const cvcRef = useRef<TextFieldHandle>(null);
  const busy = saveCard.isPending;

  // Android back returns to the payment, not out of the checkout (the newest listener runs first).
  useBackHandler(true, () => {
    if (!busy) {
      onBack();
    }
    return true;
  });

  const date = parseExpiry(expiry);
  const problems = {
    number: !isCardNumber(number)
      ? t('fees.card.numberError')
      : // The backend takes Visa and Mastercard only (UNSUPPORTED_CARD_BRAND).
        ['visa', 'mastercard'].includes(cardBrand(number))
        ? undefined
        : t('fees.card.cardBrandError'),
    holder: holder.trim() ? undefined : t('fees.card.cardNameError'),
    expiry: !date
      ? t('fees.card.expiryError')
      : isExpired(date.month, date.year, today)
        ? t('fees.card.expiredError')
        : undefined,
    cvc: isCvc(cvc, number) ? undefined : t('fees.card.cvcError'),
  };

  const submit = async () => {
    setTried(true);
    setError(undefined);
    if (problems.number || problems.expiry || problems.cvc || problems.holder) {
      haptics.error();
      return;
    }
    try {
      const card = await saveCard.save({ number, expiry, cvc }, { cardholderName: holder.trim(), setAsDefault: asDefault });
      haptics.light();
      toast.show({ tone: 'success', message: t('fees.card.saved') });
      if (mounted.current) {
        onSaved(card);
      }
    } catch (e) {
      haptics.error();
      const message = t(e instanceof CardGatewayError ? 'fees.card.unavailableTitle' : errorMessageKey(e));
      if (mounted.current) {
        setError(message);
      } else {
        toast.show({ tone: 'error', message });
      }
    }
  };

  if (!isCardGatewayReady()) {
    return (
      <View style={{ gap: theme.space[4] }}>
        <Callout
          tone="info"
          title={t('fees.card.unavailableTitle')}
          text={t('fees.card.unavailableBody')}
          testID="addCard.unavailable"
        />
        <Button variant="secondary" label={t('common.back')} onPress={onBack} testID="addCard.back" />
      </View>
    );
  }

  return (
    <View style={{ gap: theme.space[4] }}>
      <Callout
        tone="warning"
        title={t('fees.card.testTitle')}
        text={t('fees.card.testBody', { works: isoLTR(TEST_CARDS.works), declined: isoLTR(TEST_CARDS.declined) })}
        testID="addCard.test"
      />
      <TextField
        label={t('fees.card.cardName')}
        value={holder}
        onChange={setHolder}
        error={tried ? problems.holder : undefined}
        autoComplete="off"
        textContentType="none"
        importantForAutofill="no"
        disabled={busy}
        returnKeyType="next"
        testID="addCard.holder"
      />
      <TextField
        {...NO_AUTOFILL}
        type="phone"
        label={t('fees.card.number')}
        value={number}
        onChange={text => setNumber(formatCardNumber(text))}
        error={tried ? problems.number : undefined}
        placeholder="1234 5678 9012 3456"
        disabled={busy}
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => expiryRef.current?.focus()}
        testID="addCard.number"
      />
      <TextField
        {...NO_AUTOFILL}
        ref={expiryRef}
        type="phone"
        label={t('fees.card.expiry')}
        value={expiry}
        onChange={text => setExpiry(formatExpiry(text))}
        error={tried ? problems.expiry : undefined}
        placeholder="08/28"
        disabled={busy}
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => cvcRef.current?.focus()}
        testID="addCard.expiry"
      />
      <TextField
        {...NO_AUTOFILL}
        ref={cvcRef}
        type="phone"
        label={t('fees.card.cvc')}
        value={cvc}
        onChange={text => setCvc(text.replace(/\D/g, '').slice(0, 4))}
        error={tried ? problems.cvc : undefined}
        placeholder="123"
        disabled={busy}
        testID="addCard.cvc"
      />
      <Checkbox checked={asDefault} onChange={setAsDefault} label={t('fees.card.cardMakeDefault')} disabled={busy} testID="addCard.default" />
      {error ? <Callout announce tone="danger" title={error} testID="addCard.error" /> : null}
      <Button
        label={t('fees.card.save')}
        loading={busy}
        onPress={() => {
          submit();
        }}
        testID="addCard.submit"
      />
      <Button variant="secondary" label={t('common.back')} disabled={busy} onPress={onBack} testID="addCard.back" />
    </View>
  );
}
