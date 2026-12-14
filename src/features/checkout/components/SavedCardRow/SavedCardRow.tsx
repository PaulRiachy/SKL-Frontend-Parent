// SavedCardRow (not in the blueprint catalogue; C26). One saved card in the checkout (#31), prototype P `.pay-m` @3156:
// "Visa •••• 4242", "Expires 08/28" and a radio. An expired card stays listed but can't be picked.
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { SavedCard } from '@skl/shared/api/types/fees';
import { isoLTR } from '@skl/shared/i18n/isoLTR';
import { useTheme } from '@skl/shared/theme';
import { isExpired } from '@skl/shared/utils/card';
import { Icon } from '@skl/shared/components/primitives/Icon';
import { Text } from '@skl/shared/components/primitives/Text';
import { usePressFeedback } from '@skl/shared/components/primitives/usePressFeedback';

/** Brand names are not translated. An unknown brand shows as "Card". */
const BRANDS: Record<string, string> = { visa: 'Visa', mastercard: 'Mastercard', amex: 'American Express' };

export interface SavedCardRowProps {
  card: SavedCard;
  selected: boolean;
  onSelect: (card: SavedCard) => void;
  /** The school day, "2026-11-16". */
  today: string;
  disabled?: boolean;
  testID?: string;
}

export function SavedCardRow({ card, selected, onSelect, today, disabled = false, testID }: SavedCardRowProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const pressFeedback = usePressFeedback();
  const expired = isExpired(card.expiryMonth, card.expiryYear, today);
  const off = disabled || expired;
  const brand = BRANDS[card.brand.toLowerCase()] ?? t('fees.method.card');
  const date = `${String(card.expiryMonth).padStart(2, '0')}/${String(card.expiryYear % 100).padStart(2, '0')}`;
  const expiry = (d: string) => t(expired ? 'fees.card.expired' : 'fees.card.expires', { date: d });
  const dot = theme.layout.checkbox;

  return (
    <Pressable
      testID={testID ?? `savedCard.${card.savedCardId}`}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected, disabled: off }}
      accessibilityLabel={`${t('fees.card.a11y', { brand, last4: card.last4 })}, ${expiry(date)}`}
      disabled={off}
      onPress={() => onSelect(card)}
      style={({ pressed }) => [
        styles.row,
        {
          gap: theme.space[3],
          padding: theme.space[3],
          minHeight: theme.layout.listRowMinHeight,
          borderRadius: theme.radius.input,
          borderWidth: theme.layout.focusBorder,
          borderColor: selected ? theme.colors.accent : theme.colors.border,
          backgroundColor: theme.colors.surface,
        },
        pressFeedback(pressed),
        disabled ? { opacity: theme.layout.disabledOpacity } : null,
      ]}
    >
      <Icon name="wallet" size={theme.layout.iconButtonIcon} color={expired ? 'textMuted' : 'accent'} />
      <View style={styles.fill}>
        <Text variant="body" weight={700} tabular color={expired ? 'textMuted' : 'text'}>
          {isoLTR(`${brand} •••• ${card.last4}`)}
        </Text>
        <Text variant="bodySmall" color={expired ? 'dangerOn' : 'textMuted'}>
          {expiry(isoLTR(date))}
        </Text>
      </View>
      <View
        style={[
          styles.center,
          {
            width: dot,
            height: dot,
            borderRadius: theme.radius.pill,
            borderWidth: theme.layout.focusBorder,
            borderColor: selected ? theme.colors.accent : theme.colors.textMuted,
          },
        ]}
      >
        {selected ? (
          <View style={{ width: dot / 2, height: dot / 2, borderRadius: theme.radius.pill, backgroundColor: theme.colors.accent }} />
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  center: { alignItems: 'center', justifyContent: 'center' },
  fill: { flex: 1, minWidth: 0 },
});
