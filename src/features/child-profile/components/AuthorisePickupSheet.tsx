// #41 Authorise a person (spec-screens #41, prototype P `addPickup` @3110 / `savePickup` @3116; C28). Full name,
// relationship and phone, all required (the spec body has all three; the prototype's "Family" default is dropped,
// ADR-036). The phone is sent as E.164. 400 field errors show under their fields, 409 PICKUP_DUPLICATE in a callout.
import React, { useRef, useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { isAppError, isOutcomeUnknown } from '@skl/shared/api/errors';
import { PICKUP_TEXT_MAX } from '@skl/shared/api/types/profiles';
import { Callout } from '@skl/shared/components/feedback/Callout';
import { BottomSheet } from '@skl/shared/components/overlays/BottomSheet';
import { useToast } from '@skl/shared/components/overlays/Toast';
import { Button } from '@skl/shared/components/primitives/Button';
import { Text } from '@skl/shared/components/primitives/Text';
import { TextField } from '@skl/shared/components/primitives/TextField';
import { profileErrorKey, useAddPickup } from '@skl/shared/features/profile/api';
import { useMounted } from '@skl/shared/hooks/useMounted';
import { isoLTR } from '@skl/shared/i18n/isoLTR';
import { useTheme } from '@skl/shared/theme';
import { haptics } from '@skl/shared/utils/haptics';
import { normalizePhone } from '@skl/shared/utils/phone';

export interface AuthorisePickupSheetProps {
  visible: boolean;
  studentId: string;
  /** The child's first name, for the subtitle. */
  childName: string;
  onClose: () => void;
}

export function AuthorisePickupSheet({ visible, ...rest }: AuthorisePickupSheetProps) {
  const { t } = useTranslation();
  return (
    <BottomSheet visible={visible} onClose={rest.onClose} title={t('childProfile.form.title')} testID="pickupSheet">
      {visible ? <Form {...rest} /> : null}
    </BottomSheet>
  );
}

type Field = 'fullName' | 'relationship' | 'phone';
const FIELDS: readonly Field[] = ['fullName', 'relationship', 'phone'];
const PHONE_EXAMPLE = '+961 70 987 654';

/** The form fields a 400 names. Keys match loosely: .NET can send `FullName` or `$.phone`. */
export function fieldsOf(errors: Record<string, string[]> | undefined): Partial<Record<Field, true>> {
  const out: Partial<Record<Field, true>> = {};
  for (const key of Object.keys(errors ?? {})) {
    const bare = key.replace(/^\$\./, '').toLowerCase();
    const field = FIELDS.find(f => f.toLowerCase() === bare);
    if (field) {
      out[field] = true;
    }
  }
  return out;
}

function Form({ studentId, childName, onClose }: Omit<AuthorisePickupSheetProps, 'visible'>) {
  const theme = useTheme();
  const { t } = useTranslation();
  const toast = useToast();
  const mounted = useMounted();
  const [fullName, setFullName] = useState('');
  const [relationship, setRelationship] = useState('');
  const [phone, setPhone] = useState('');
  const [tried, setTried] = useState(false);
  const [serverFields, setServerFields] = useState<Partial<Record<Field, true>>>({});
  const [error, setError] = useState<string | undefined>();
  // The name being sent, for the toast when the sheet was closed before the answer came.
  const sending = useRef('');

  const e164 = normalizePhone(phone);
  const missing = !fullName.trim() || !relationship.trim() || !phone.trim();
  const add = useAddPickup(studentId, {
    onSuccess: res => {
      haptics.light();
      toast.show({ tone: 'success', message: t('childProfile.form.added', { name: res.fullName }) });
      if (mounted.current) {
        onClose();
      }
    },
    onError: e => {
      haptics.error();
      const fields = isAppError(e) && e.status === 400 ? fieldsOf(e.errors) : {};
      if (Object.keys(fields).length) {
        if (mounted.current) {
          setServerFields(fields);
        } else {
          // Closed while sending: the fields can't be shown, so say it wasn't added.
          toast.show({ tone: 'error', message: t('childProfile.form.notAdded', { name: sending.current }) });
        }
        return;
      }
      const message = t(isOutcomeUnknown(e) ? 'childProfile.form.unknown' : profileErrorKey(e, 'addPickup'));
      if (mounted.current) {
        setError(message);
      } else {
        toast.show({ tone: 'error', message });
      }
    },
  });
  const busy = add.isPending;

  const submit = () => {
    setTried(true);
    if (missing || !e164 || busy) {
      return;
    }
    setError(undefined);
    setServerFields({});
    sending.current = fullName.trim();
    add.mutate({ fullName: fullName.trim(), relationship: relationship.trim(), phone: e164 });
  };
  const edit = (field: Field, set: (v: string) => void) => (v: string) => {
    set(v);
    setServerFields(f => ({ ...f, [field]: undefined }));
  };
  const required = (field: Field, value: string) =>
    (tried && !value.trim()) || serverFields[field] ? t(`childProfile.form.${field}Required`) : undefined;
  const phoneError =
    (tried && phone.trim() && !e164) || (serverFields.phone && phone.trim())
      ? t('childProfile.form.phoneError', { example: isoLTR(PHONE_EXAMPLE) })
      : required('phone', phone);

  return (
    <View style={{ gap: theme.space[4] }}>
      <Text variant="bodySmall" color="textMuted">
        {t('childProfile.form.subtitle', { name: childName })}
      </Text>
      <TextField
        label={t('childProfile.form.fullName')}
        value={fullName}
        onChange={edit('fullName', setFullName)}
        placeholder={t('childProfile.form.fullNamePlaceholder')}
        error={required('fullName', fullName)}
        maxLength={PICKUP_TEXT_MAX}
        autoCapitalize="words"
        autoComplete="name"
        disabled={busy}
        testID="pickupSheet.fullName"
      />
      <TextField
        label={t('childProfile.form.relationship')}
        value={relationship}
        onChange={edit('relationship', setRelationship)}
        placeholder={t('childProfile.form.relationshipPlaceholder')}
        error={required('relationship', relationship)}
        maxLength={PICKUP_TEXT_MAX}
        autoCapitalize="sentences"
        disabled={busy}
        testID="pickupSheet.relationship"
      />
      <TextField
        label={t('childProfile.form.phone')}
        type="phone"
        value={phone}
        onChange={edit('phone', setPhone)}
        placeholder={t('childProfile.form.phonePlaceholder')}
        error={phoneError}
        disabled={busy}
        testID="pickupSheet.phone"
      />
      {error ? <Callout announce tone="danger" title={error} testID="pickupSheet.error" /> : null}
      <Button
        label={t('childProfile.form.submit')}
        icon="user-check"
        loading={busy}
        onPress={submit}
        testID="pickupSheet.submit"
      />
    </View>
  );
}
