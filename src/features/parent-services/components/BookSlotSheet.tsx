// #45 Book a slot (spec-screens #45, prototype P `renderSlots` @3069). Parents: book, move or cancel the child's meeting
// with one teacher. Tapping a free slot picks it, the button sends it. Cancelling asks first (the prototype doesn't):
// another family can take the slot at once. 409 (slot gone, booking closed) keeps the sheet open on the fresh slots.
import React, { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { errorMessageKey, isAppError, isOutcomeUnknown } from '@skl/shared/api/errors';
import type { BookingMode, MeetingEvent, MeetingTeacher } from '@skl/shared/api/types/meetings';
import { ChatAvatar } from '@skl/shared/components/domain/ConversationRow';
import { Callout } from '@skl/shared/components/feedback/Callout';
import { SlotGrid } from '@skl/shared/components/inputs/SlotGrid';
import { BottomSheet } from '@skl/shared/components/overlays/BottomSheet';
import { useToast } from '@skl/shared/components/overlays/Toast';
import { Button } from '@skl/shared/components/primitives/Button';
import { SegmentedControl } from '@skl/shared/components/primitives/SegmentedControl';
import { Text } from '@skl/shared/components/primitives/Text';
import { isMeetingOutdated, useBookMeeting, useCancelMeeting } from '@skl/shared/features/meetings/api';
import { useMounted } from '@skl/shared/hooks/useMounted';
import { isoLTR } from '@skl/shared/i18n/isoLTR';
import { useLanguage } from '@skl/shared/i18n/I18nProvider';
import { useTheme } from '@skl/shared/theme';
import { formatDay } from '@skl/shared/utils/dates';
import { haptics } from '@skl/shared/utils/haptics';

type Action = 'book' | 'cancel';

/** The spec's 409s may come without a code: slot gone for a booking, event started for a cancellation. */
export function meetingErrorKey(e: unknown, action: Action): string {
  if (isOutcomeUnknown(e)) {
    return 'meetings.sheet.unknown';
  }
  if (isAppError(e) && e.status === 409 && !e.code) {
    return action === 'book' ? 'errors.SLOT_TAKEN_OR_CLASH' : 'errors.EVENT_STARTED';
  }
  if (isAppError(e) && e.status === 404 && action === 'cancel') {
    return 'meetings.alreadyCancelled';
  }
  return errorMessageKey(e);
}

export interface BookSlotSheetProps {
  event: MeetingEvent | null;
  /** Open when set. */
  teacher: MeetingTeacher | null;
  studentId: string;
  /** "Omar". Empty until the children are loaded. */
  childName: string;
  onClose: () => void;
}

export function BookSlotSheet({ event, teacher, ...rest }: BookSlotSheetProps) {
  const { t } = useTranslation();
  return (
    <BottomSheet visible={!!event && !!teacher} onClose={rest.onClose} title={t(teacher?.currentBooking ? 'meetings.sheet.titleBooked' : 'meetings.sheet.title')} testID="slotSheet">
      {event && teacher ? <Slots key={teacher.teacherId} event={event} teacher={teacher} {...rest} /> : null}
    </BottomSheet>
  );
}

type SlotsProps = Omit<BookSlotSheetProps, 'event' | 'teacher'> & { event: MeetingEvent; teacher: MeetingTeacher };

function Slots({ event, teacher, studentId, childName, onClose }: SlotsProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { language } = useLanguage();
  const toast = useToast();
  const mounted = useMounted();
  const [picked, setPicked] = useState<string | null>(null);
  const [mode, setMode] = useState<BookingMode>('in_person');
  const [error, setError] = useState<string | undefined>();
  const booking = teacher.currentBooking;
  const date = formatDay(event.date, language, 'medium');
  // Fresh slots can take the picked one away.
  const pick = teacher.slots.some(s => s.time === picked && s.status === 'available') ? picked : null;

  const done = (message: string) => {
    haptics.light();
    toast.show({ tone: 'success', message });
    if (mounted.current) {
      onClose();
    }
  };
  const failed = (e: unknown, action: Action) => {
    haptics.error();
    const message = t(meetingErrorKey(e, action));
    if (mounted.current) {
      setError(message);
    } else {
      toast.show({ tone: isMeetingOutdated(e) ? 'info' : 'error', message });
    }
  };
  const book = useBookMeeting({
    onSuccess: res =>
      done(
        t(res.wasRescheduled ? 'meetings.movedToast' : 'meetings.bookedToast', {
          teacher: teacher.name,
          date,
          time: isoLTR(res.slotTime),
        }),
      ),
    onError: e => failed(e, 'book'),
  });
  const cancel = useCancelMeeting({
    onSuccess: () => done(t('meetings.cancelledToast')),
    onError: e => failed(e, 'cancel'),
  });
  const busy = book.isPending || cancel.isPending;

  const submit = () => {
    if (!pick || busy) {
      return;
    }
    setError(undefined);
    book.mutate({
      meetingEventId: event.id,
      teacherId: teacher.teacherId,
      studentId,
      slotTime: pick,
      // The server fills in the only mode an event offers; with both, the parent says which.
      ...(event.mode === 'both' ? { mode } : {}),
    });
  };
  const confirmCancel = () => {
    if (!booking || busy) {
      return;
    }
    Alert.alert(
      t('meetings.sheet.cancelTitle'),
      t('meetings.sheet.cancelBody', { teacher: teacher.name, date, time: isoLTR(booking.slotTime) }),
      [
        { text: t('meetings.sheet.keep'), style: 'cancel' },
        {
          text: t('meetings.sheet.confirmCancel'),
          style: 'destructive',
          onPress: () => {
            setError(undefined);
            cancel.mutate(booking.bookingId);
          },
        },
      ],
      { cancelable: true },
    );
  };

  return (
    <View style={{ gap: theme.space[4] }}>
      <View style={[styles.head, { gap: theme.space[3] }]}>
        <ChatAvatar name={teacher.name} subjectCode={null} size={theme.layout.avatar[48]} />
        <View style={[styles.fill, { gap: theme.space[1] }]}>
          <Text variant="body" weight={800} testID="slotSheet.teacher">
            {teacher.name}
          </Text>
          <Text variant="bodySmall" color="textMuted">
            {childName ? t('meetings.sheet.about', { subject: teacher.subject, name: childName }) : teacher.subject}
          </Text>
        </View>
      </View>
      <Text variant="bodySmall" weight={700} testID="slotSheet.hint">
        {booking
          ? t('meetings.sheet.yourTime', { date, time: isoLTR(booking.slotTime) })
          : t('meetings.sheet.choose', { date, minutes: event.slotMinutes })}
      </Text>
      {event.isBookingOpen ? (
        <SlotGrid
          slots={teacher.slots}
          value={pick}
          onSelect={time => {
            setError(undefined);
            setPicked(time);
          }}
          disabled={busy}
          testID="slotSheet.slots"
        />
      ) : (
        <Callout tone="info" title={t('meetings.closedTitle')} text={t('meetings.closedBody')} testID="slotSheet.closed" />
      )}
      {event.isBookingOpen && event.mode === 'both' && (!booking || pick) ? (
        <View style={{ gap: theme.space[2] }}>
          <Text variant="overline" color="textMuted" accessibilityRole="header">
            {t('meetings.modeLabel')}
          </Text>
          <SegmentedControl
            segments={[
              { key: 'in_person', label: t('meetings.mode.in_person') },
              { key: 'online', label: t('meetings.mode.online') },
            ]}
            value={mode}
            onChange={setMode}
            kind="radio"
            disabled={busy}
            accessibilityLabel={t('meetings.modeLabel')}
            testID="slotSheet.mode"
          />
        </View>
      ) : null}
      {error ? <Callout announce tone="danger" title={error} testID="slotSheet.error" /> : null}
      <View style={{ gap: theme.space[2] }}>
        {/* Booked: only Cancel until another time is picked, then "Move to …" (prototype P renderSlots @3073). */}
        {event.isBookingOpen && (!booking || pick) ? (
          <Button
            label={pick ? t(booking ? 'meetings.sheet.move' : 'meetings.sheet.book', { time: isoLTR(pick) }) : t('meetings.sheet.pick')}
            disabled={!pick || cancel.isPending}
            loading={book.isPending}
            onPress={submit}
            testID="slotSheet.submit"
          />
        ) : null}
        {booking ? (
          <Button
            variant="destructive"
            label={t('meetings.sheet.cancel', { time: isoLTR(booking.slotTime) })}
            disabled={book.isPending}
            loading={cancel.isPending}
            onPress={confirmCancel}
            testID="slotSheet.cancel"
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center' },
  fill: { flex: 1, minWidth: 0 },
});
