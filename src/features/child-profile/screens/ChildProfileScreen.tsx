// #40 Child profile (spec-screens #40, prototype P `child` @2845, gallery shot-p-child; C28). The `childProfile` drawer
// key. The active child's health (GET /students/{id}/profile, no-store), "Update medical info" (#104: the school nurse
// reviews it in the CMS), emergency contacts with a call button, and the people allowed to pick the child up: add (#41
// sheet) and remove (#106, after a native confirmation, ADR-036).
import React, { useEffect, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { ChildSummary } from '@skl/shared/api/types/config';
import type { AuthorizedPickup, ProfileContact, StudentProfile } from '@skl/shared/api/types/profiles';
import { errorMessageKey, isAppError } from '@skl/shared/api/errors';
import { KeyValueCard, type KeyValueRow } from '@skl/shared/components/data-display/KeyValueCard';
import { ListGroup } from '@skl/shared/components/data-display/ListGroup';
import { Callout } from '@skl/shared/components/feedback/Callout';
import { Screen } from '@skl/shared/components/layout/Screen';
import { InitialsAvatar, initialsOf, personInitials } from '@skl/shared/components/navigation/InitialsAvatar';
import { useToast } from '@skl/shared/components/overlays/Toast';
import { Button } from '@skl/shared/components/primitives/Button';
import { Card } from '@skl/shared/components/primitives/Card';
import { IconButton } from '@skl/shared/components/primitives/IconButton';
import { Text } from '@skl/shared/components/primitives/Text';
import { profileErrorKey, useRemovePickup, useRequestMedicalUpdate, useStudentProfile } from '@skl/shared/features/profile/api';
import { useActiveChild } from '@skl/shared/hooks/useActiveChild';
import { isoLTR } from '@skl/shared/i18n/isoLTR';
import { useLanguage } from '@skl/shared/i18n/I18nProvider';
import { openExternal } from '@skl/shared/services/openExternal';
import { onSubjectFor, useTheme } from '@skl/shared/theme';
import { formatDay } from '@skl/shared/utils/dates';
import { haptics } from '@skl/shared/utils/haptics';
import { formatPhone } from '@skl/shared/utils/phone';
import { AuthorisePickupSheet } from '../components/AuthorisePickupSheet';

export function ChildProfileScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { language } = useLanguage();
  const active = useActiveChild();
  const studentId = active.studentId ?? '';
  const profile = useStudentProfile(active.studentId, language);
  const [adding, setAdding] = useState(false);
  // Switching child resets the screen: a sheet opened for one child never adds a person to the other.
  useEffect(() => {
    setAdding(false);
  }, [studentId]);

  return (
    <>
      <Screen
        testID="childProfile"
        header={{ title: t('childProfile.title') }}
        query={profile}
        skeleton={{ variant: 'card', count: 3 }}
      >
        {(p: StudentProfile) => (
          <View style={{ gap: theme.space[5] }}>
            <Hero child={active.child} profile={p} onSwitch={active.openSwitcher} canSwitch={active.children.length > 1} />
            <Health profile={p} studentId={studentId} />
            <Contacts contacts={p.emergencyContacts ?? []} />
            <Pickups
              pickups={p.authorizedPickups ?? []}
              studentId={studentId}
              childName={active.child?.firstName ?? p.fullName}
            />
            <View style={{ gap: theme.space[3] }}>
              <Button
                variant="secondary"
                icon="plus"
                label={t('childProfile.addPerson')}
                onPress={() => setAdding(true)}
                testID="childProfile.addPerson"
              />
              <Text variant="caption" color="textMuted" testID="childProfile.staffNote">
                {t('childProfile.staffNote')}
              </Text>
            </View>
          </View>
        )}
      </Screen>
      <AuthorisePickupSheet
        key={studentId}
        visible={adding}
        studentId={studentId}
        childName={active.child?.firstName ?? profile.data?.fullName ?? ''}
        onClose={() => setAdding(false)}
      />
    </>
  );
}

function Hero({
  child,
  profile,
  onSwitch,
  canSwitch,
}: {
  child: ChildSummary | undefined;
  profile: StudentProfile;
  onSwitch: () => void;
  canSwitch: boolean;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { language } = useLanguage();
  // Only the number is isolated: the class can be an Arabic server label.
  const no = `#${profile.studentNo}`;
  const line = [child?.className ?? profile.class, language === 'ar' ? isoLTR(no) : no].join(' · ');
  const color = child?.avatarColor;
  return (
    <Card testID="childProfile.hero">
      <View style={[styles.center, { gap: theme.space[2] }]}>
        <InitialsAvatar
          initials={initialsOf(profile.fullName)}
          size={theme.layout.profileAvatar}
          variant="title1"
          {...(color ? { bgColor: color, fgColor: onSubjectFor(color) } : { bg: 'accentFill', fg: 'onAccentFill' })}
        />
        <Text variant="title2" weight={800} align="center" accessibilityRole="header">
          {profile.fullName}
        </Text>
        <Text variant="bodySmall" color="textMuted" align="center" tabular>
          {line}
        </Text>
        {canSwitch ? (
          <Button
            size="S"
            variant="outline"
            icon="users"
            label={t('childProfile.switchChild')}
            accessibilityLabel={t('childProfile.switchChildA11y', { name: profile.fullName })}
            onPress={onSwitch}
            testID="childProfile.switchChild"
          />
        ) : null}
      </View>
    </Card>
  );
}

function Health({ profile, studentId }: { profile: StudentProfile; studentId: string }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { language } = useLanguage();
  const toast = useToast();
  const health = profile.health;
  const open = profile.medicalUpdateRequest;
  const request = useRequestMedicalUpdate(studentId, {
    onSuccess: () => {
      haptics.light();
      toast.show({ tone: 'success', message: t('childProfile.reviewSent') });
    },
    onError: e => {
      haptics.error();
      toast.show({ tone: 'error', message: t(profileErrorKey(e, 'medicalReview')) });
    },
  });

  const ltr = (v: string) => (language === 'ar' ? isoLTR(v) : v);
  const rows: KeyValueRow[] = health
    ? [
        { key: 'dob', label: t('childProfile.dateOfBirth'), value: health.dateOfBirth ? formatDay(health.dateOfBirth, language, 'dayMonthYear') : t('childProfile.notGiven') },
        { key: 'blood', label: t('childProfile.bloodType'), value: health.bloodType ? ltr(health.bloodType) : t('childProfile.notGiven'), tabular: true },
        health.allergies?.length
          ? { key: 'allergies', label: t('childProfile.allergies'), badge: { label: health.allergies.join(language === 'ar' ? '، ' : ', '), tone: 'danger', wrap: true } }
          : { key: 'allergies', label: t('childProfile.allergies'), value: t('childProfile.none') },
        {
          key: 'notes',
          label: t('childProfile.medicalNotes'),
          value: health.medicalNotes ?? t('childProfile.none'),
          stacked: true,
        },
      ]
    : [];

  return (
    <View style={{ gap: theme.space[2] }}>
      <SectionLabel text={t('childProfile.health')} />
      {rows.length ? (
        <KeyValueCard rows={rows} testID="childProfile.health" />
      ) : (
        <MutedCard text={t('childProfile.healthEmpty')} testID="childProfile.health.empty" />
      )}
      {open ? (
        <Callout
          tone="info"
          title={t('childProfile.reviewOpen')}
          testID="childProfile.reviewOpen"
        />
      ) : null}
      <Button
        variant="outline"
        label={t('childProfile.updateMedical')}
        disabled={!!open}
        loading={request.isPending}
        onPress={() => {
          if (!request.isPending) {
            request.mutate();
          }
        }}
        testID="childProfile.updateMedical"
      />
    </View>
  );
}

function Contacts({ contacts }: { contacts: ProfileContact[] }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const toast = useToast();
  if (!contacts.length) {
    return (
      <View style={{ gap: theme.space[2] }}>
        <SectionLabel text={t('childProfile.emergency')} />
        <MutedCard text={t('childProfile.contactsEmpty')} testID="childProfile.contacts.empty" />
      </View>
    );
  }
  const call = (phone: string) =>
    openExternal(`tel:${phone}`).catch(() => toast.show({ tone: 'error', message: t('settings.linkFailed') }));
  return (
    <ListGroup
      label={t('childProfile.emergency')}
      testID="childProfile.contacts"
      rows={contacts.map((c, i) => ({
        key: `${c.phone}-${i}`,
        title: c.fullName,
        subtitle: personLine(c.relationship, c.phone),
        leading: <PersonAvatar name={c.fullName} tone="muted" />,
        trailing: (
          <IconButton
            variant="soft"
            tone="success"
            icon="phone"
            accessibilityLabel={t('childProfile.call', { name: c.fullName })}
            onPress={() => call(c.phone)}
            testID={`childProfile.contacts.call.${i}`}
          />
        ),
        testID: `childProfile.contacts.${i}`,
      }))}
    />
  );
}

function Pickups({ pickups, studentId, childName }: { pickups: AuthorizedPickup[]; studentId: string; childName: string }) {
  const theme = useTheme();
  const { t } = useTranslation();

  if (!pickups.length) {
    return (
      <View style={{ gap: theme.space[2] }}>
        <SectionLabel text={t('childProfile.pickups')} />
        <MutedCard text={t('childProfile.pickupsEmpty')} testID="childProfile.pickups.empty" />
      </View>
    );
  }
  return (
    <ListGroup
      label={t('childProfile.pickups')}
      testID="childProfile.pickups"
      rows={pickups.map(p => ({
        key: p.pickupId,
        title: p.fullName,
        subtitle: personLine(p.relationship, p.phone),
        leading: <PersonAvatar name={p.fullName} tone="accent" />,
        trailing: (
          <RemovePickupButton pickup={p} studentId={studentId} childName={childName} />
        ),
        testID: `childProfile.pickups.${p.pickupId}`,
      }))}
    />
  );
}

/** "Mother · +961 3 552 781": the number stays left-to-right in Arabic. */
function personLine(relationship: string, phone: string): string {
  return `${relationship} · ${isoLTR(formatPhone(phone))}`;
}

function PersonAvatar({ name, tone }: { name: string; tone: 'muted' | 'accent' }) {
  const theme = useTheme();
  return (
    <InitialsAvatar
      initials={personInitials(name)}
      size={theme.layout.avatar[40]}
      bg={tone === 'accent' ? 'accentFill' : 'neutralSoft'}
      fg={tone === 'accent' ? 'onAccentFill' : 'neutralOn'}
    />
  );
}

function MutedCard({ text, testID }: { text: string; testID: string }) {
  return (
    <Card testID={testID}>
      <Text variant="bodySmall" color="textMuted">
        {text}
      </Text>
    </Card>
  );
}

function SectionLabel({ text }: { text: string }) {
  const theme = useTheme();
  return (
    <Text variant="overline" color="textMuted" accessibilityRole="header" style={{ paddingHorizontal: theme.space[1] }}>
      {text}
    </Text>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center' },
});

/**
 * One mutation per row: removing two people quickly keeps both rows busy and both toasts. The toast is in the
 * mutation-level callbacks, which run even after the row is gone from the refreshed list.
 */
function RemovePickupButton({ pickup, studentId, childName }: { pickup: AuthorizedPickup; studentId: string; childName: string }) {
  const { t } = useTranslation();
  const toast = useToast();
  const removed = () => toast.show({ tone: 'success', message: t('childProfile.removed', { name: pickup.fullName }) });
  const remove = useRemovePickup(studentId, {
    onSuccess: () => {
      haptics.light();
      removed();
    },
    onError: e => {
      // 404: already gone (another guardian removed them); the list is refetched, so it reads as done.
      if (isAppError(e) && e.status === 404) {
        removed();
        return;
      }
      haptics.error();
      toast.show({ tone: 'error', message: t(errorMessageKey(e)) });
    },
  });

  const confirm = () =>
    Alert.alert(
      t('childProfile.removeTitle', { name: pickup.fullName }),
      t('childProfile.removeBody', { child: childName }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('childProfile.removeConfirm'), style: 'destructive', onPress: () => remove.mutate(pickup.pickupId) },
      ],
      { cancelable: true },
    );

  return (
    <IconButton
      variant="plain"
      tone="danger"
      icon="x"
      disabled={remove.isPending}
      accessibilityLabel={t('childProfile.remove', { name: pickup.fullName })}
      onPress={confirm}
      testID={`childProfile.pickups.remove.${pickup.pickupId}`}
    />
  );
}
