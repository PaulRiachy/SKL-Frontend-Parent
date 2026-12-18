// #47 New document request (spec-screens #47, prototype P `renderDocForm` @3099). Parents: child, document, language,
// purpose (optional) and 1–10 copies. The server sets the fee, paid at pickup. The request carries no Idempotency-Key: when
// the outcome is unknown, the sheet says to check the list first, so nothing is asked for twice.
import React, { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { errorMessageKey, isOutcomeUnknown } from '@skl/shared/api/errors';
import type { Locale } from '@skl/shared/api/types/common';
import type { ChildSummary } from '@skl/shared/api/types/config';
import { MAX_DOCUMENT_COPIES, type DeliveryMethod, type DocumentType, type DocumentTypeInfo } from '@skl/shared/api/types/documentRequests';
import { ListGroup } from '@skl/shared/components/data-display/ListGroup';
import { Callout } from '@skl/shared/components/feedback/Callout';
import { BottomSheet } from '@skl/shared/components/overlays/BottomSheet';
import { useToast } from '@skl/shared/components/overlays/Toast';
import { Button } from '@skl/shared/components/primitives/Button';
import { Icon } from '@skl/shared/components/primitives/Icon';
import { SegmentedControl } from '@skl/shared/components/primitives/SegmentedControl';
import { Text } from '@skl/shared/components/primitives/Text';
import { TextField } from '@skl/shared/components/primitives/TextField';
import { useCreateDocumentRequest } from '@skl/shared/features/documentRequests/api';
import { useMounted } from '@skl/shared/hooks/useMounted';
import { isoParts } from '@skl/shared/i18n/isoLTR';
import { useLanguage } from '@skl/shared/i18n/I18nProvider';
import { useTheme } from '@skl/shared/theme';
import { formatUSD } from '@skl/shared/utils/format';
import { haptics } from '@skl/shared/utils/haptics';

const LANGUAGES: readonly Locale[] = ['ar', 'fr', 'en'];
const DELIVERY: readonly DeliveryMethod[] = ['both', 'pickup', 'pdf'];
/** Ours: the spec gives no limit. */
const PURPOSE_MAX = 200;
/** SegmentedControl takes 2 or 3. */
const MAX_SEGMENTS = 3;

/** 1–10, also typed on an Arabic keyboard (٠–٩). null = not a valid number of copies. */
export function parseCopies(text: string): number | null {
  const latin = text.trim().replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
  const n = /^\d+$/.test(latin) ? Number(latin) : 0;
  return n >= 1 && n <= MAX_DOCUMENT_COPIES ? n : null;
}

export interface NewDocumentSheetProps {
  visible: boolean;
  documentTypes: DocumentTypeInfo[];
  /** The parent's children (GET /me/children). */
  students: ChildSummary[];
  /** The active child, picked at first. */
  studentId: string | undefined;
  onClose: () => void;
}

export function NewDocumentSheet({ visible, ...rest }: NewDocumentSheetProps) {
  const { t } = useTranslation();
  return (
    <BottomSheet visible={visible} onClose={rest.onClose} variant="full" title={t('documents.form.title')} testID="documentSheet">
      {visible ? <Form {...rest} /> : null}
    </BottomSheet>
  );
}

function Form({ documentTypes, students, studentId, onClose }: Omit<NewDocumentSheetProps, 'visible'>) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { language: appLanguage } = useLanguage();
  const toast = useToast();
  const mounted = useMounted();
  const [child, setChild] = useState(studentId ?? students[0]?.studentId ?? '');
  const [type, setType] = useState<DocumentType | undefined>(documentTypes[0]?.type);
  const [language, setLanguage] = useState<Locale>('ar');
  const [delivery, setDelivery] = useState<DeliveryMethod>('both');
  const [purpose, setPurpose] = useState('');
  const [copies, setCopies] = useState('1');
  const [error, setError] = useState<string | undefined>();
  const count = parseCopies(copies);

  const create = useCreateDocumentRequest({
    onSuccess: () => {
      haptics.light();
      toast.show({ tone: 'success', message: t('documents.sent') });
      if (mounted.current) {
        onClose();
      }
    },
    onError: e => {
      haptics.error();
      const message = t(isOutcomeUnknown(e) ? 'documents.form.unknown' : errorMessageKey(e));
      if (mounted.current) {
        setError(message);
      } else {
        toast.show({ tone: 'error', message });
      }
    },
  });
  const busy = create.isPending;

  const submit = () => {
    if (!child || !type || !count || busy) {
      return;
    }
    setError(undefined);
    create.mutate({ studentId: child, type, language, deliveryMethod: delivery, purpose: purpose.trim() || undefined, copies: count });
  };

  const radio = (on: boolean) => ({
    trailing: on ? <Icon name="check" color="accent" /> : undefined,
    disabled: busy,
    accessibilityRole: 'radio' as const,
    accessibilityState: { checked: on },
  });

  return (
    <View style={{ gap: theme.space[4] }}>
      {students.length > MAX_SEGMENTS ? (
        <View accessibilityRole="radiogroup" accessibilityLabel={t('documents.form.child')}>
          <ListGroup
            label={t('documents.form.child')}
            rows={students.map(c => ({
              key: c.studentId,
              title: c.fullName,
              subtitle: c.className,
              onPress: () => setChild(c.studentId),
              testID: `documentSheet.child.${c.studentId}`,
              ...radio(c.studentId === child),
            }))}
          />
        </View>
      ) : students.length > 1 ? (
        <Field label={t('documents.form.child')}>
          <SegmentedControl
            segments={students.map(c => ({ key: c.studentId, label: isoParts(`${c.firstName} · ${c.className}`, appLanguage === 'ar') }))}
            value={child}
            onChange={setChild}
            kind="radio"
            disabled={busy}
            accessibilityLabel={t('documents.form.child')}
            testID="documentSheet.child"
          />
        </Field>
      ) : null}
      <View accessibilityRole="radiogroup" accessibilityLabel={t('documents.form.document')}>
        <ListGroup
          label={t('documents.form.document')}
          rows={documentTypes.map(d => ({
            key: d.type,
            title: d.label,
            subtitle: [
              d.feePerCopyUsd ? t('documents.perCopy', { amount: formatUSD(d.feePerCopyUsd, appLanguage) }) : t('documents.free'),
              d.estimatedDays ? t('documents.estimated', { count: d.estimatedDays }) : undefined,
            ]
              .filter(Boolean)
              .join('\n'),
            onPress: () => setType(d.type),
            testID: `documentSheet.type.${d.type}`,
            ...radio(d.type === type),
          }))}
        />
      </View>
      <Field label={t('documents.form.language')}>
        <SegmentedControl
          segments={LANGUAGES.map(l => ({ key: l, label: t(`common.language.${l}`) }))}
          value={language}
          onChange={setLanguage}
          kind="radio"
          disabled={busy}
          accessibilityLabel={t('documents.form.language')}
          testID="documentSheet.language"
        />
      </Field>
      <Field label={t('documents.form.delivery')}>
        <SegmentedControl
          segments={DELIVERY.map(d => ({ key: d, label: t(`documents.delivery.${d}`) }))}
          value={delivery}
          onChange={setDelivery}
          kind="radio"
          disabled={busy}
          accessibilityLabel={t('documents.form.delivery')}
          testID="documentSheet.delivery"
        />
      </Field>
      <TextField
        label={t('documents.form.purpose')}
        requirement="optional"
        value={purpose}
        onChange={setPurpose}
        placeholder={t('documents.form.purposePlaceholder')}
        maxLength={PURPOSE_MAX}
        disabled={busy}
        testID="documentSheet.purpose"
      />
      <TextField
        label={t('documents.form.copies')}
        value={copies}
        onChange={setCopies}
        error={count ? undefined : t('documents.form.copiesError', { max: MAX_DOCUMENT_COPIES })}
        keyboardType="number-pad"
        maxLength={2}
        selectTextOnFocus
        disabled={busy}
        testID="documentSheet.copies"
      />
      {error ? <Callout announce tone="danger" title={error} testID="documentSheet.error" /> : null}
      <Button
        label={t('documents.form.submit')}
        icon="send-horizontal"
        disabled={!count || !type || !child}
        loading={busy}
        onPress={submit}
        testID="documentSheet.submit"
      />
    </View>
  );
}

/** The label style of ListGroup, over a segmented control. */
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  const theme = useTheme();
  return (
    <View style={{ gap: theme.space[2] }}>
      <Text variant="overline" color="textMuted" accessibilityRole="header" style={{ paddingHorizontal: theme.space[1] }}>
        {label}
      </Text>
      {children}
    </View>
  );
}
