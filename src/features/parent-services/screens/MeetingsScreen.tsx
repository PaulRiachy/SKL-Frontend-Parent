// #44 Parent–teacher meetings (spec-screens #44, prototype P `meetings` @2799). Parents: the event, then the active
// child's teachers with the booked time or "Book". A row opens #45. Once booking is closed only a booked row opens, to
// cancel. Slot states and counts are the server's.
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { MeetingEvent, MeetingTeacher, StudentMeetings } from '@skl/shared/api/types/meetings';
import { ListGroup } from '@skl/shared/components/data-display/ListGroup';
import { ChatAvatar } from '@skl/shared/components/domain/ConversationRow';
import { Callout } from '@skl/shared/components/feedback/Callout';
import { Screen } from '@skl/shared/components/layout/Screen';
import { Card } from '@skl/shared/components/primitives/Card';
import { StatusBadge } from '@skl/shared/components/primitives/StatusBadge';
import { Text } from '@skl/shared/components/primitives/Text';
import { useStudentMeetings } from '@skl/shared/features/meetings/api';
import { useNow } from '@skl/shared/hooks/useNow';
import { useStudentScope } from '@skl/shared/hooks/useStudentScope';
import { isoLTR, stripBidi } from '@skl/shared/i18n/isoLTR';
import { useLanguage } from '@skl/shared/i18n/I18nProvider';
import { useTheme } from '@skl/shared/theme';
import { beirutDay, daysBetween, formatDay, formatTimeRange } from '@skl/shared/utils/dates';
import { BookSlotSheet } from '../components/BookSlotSheet';

export function MeetingsScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { language } = useLanguage();
  const scope = useStudentScope();
  // Empty for a moment on a cold start (useStudentScope): the texts then leave it out.
  const name = scope.firstName ?? '';
  const meetings = useStudentMeetings(scope.studentId, language);
  // The id only: the sheet always shows the teacher's latest slots.
  const [openId, setOpenId] = useState<string | null>(null);

  const row = (event: MeetingEvent, teacher: MeetingTeacher) => {
    const booked = teacher.currentBooking?.slotTime;
    const time = booked ? isoLTR(booked) : undefined;
    const canOpen = event.isBookingOpen || !!booked;
    const label = time ?? t(event.isBookingOpen ? 'meetings.book' : 'meetings.closedTag');
    return {
      key: teacher.teacherId,
      title: teacher.name,
      subtitle: teacher.subject,
      leading: <ChatAvatar name={teacher.name} subjectCode={null} size={theme.layout.avatar[40]} />,
      badge: { label, tone: booked ? ('success' as const) : event.isBookingOpen ? ('info' as const) : ('neutral' as const) },
      onPress: canOpen ? () => setOpenId(teacher.teacherId) : undefined,
      accessibilityLabel: stripBidi([teacher.name, teacher.subject, time ? t('meetings.bookedA11y', { time }) : label].join(', ')),
      accessibilityHint: canOpen ? t('meetings.rowHint') : undefined,
      testID: `meetings.row.${teacher.teacherId}`,
    };
  };

  const data = meetings.data;
  return (
    <>
      <Screen
        testID="meetings"
        header={{ title: t('meetings.title'), subtitle: scope.childLine }}
        query={meetings}
        isEmpty={(d: StudentMeetings) => !d.meetingEvent}
        empty={{ icon: 'users', title: t('meetings.emptyTitle'), message: t('meetings.emptyBody') }}
        skeleton={{ variant: 'card', count: 3 }}
      >
        {(d: StudentMeetings) => {
          const event = d.meetingEvent;
          return event ? (
            <View style={{ gap: theme.space[4] }}>
              <EventCard event={event} booked={d.bookedCount} total={d.totalTeachers} name={name} />
              {event.isBookingOpen ? null : (
                <Callout tone="info" title={t('meetings.closedTitle')} text={t('meetings.closedBody')} testID="meetings.closed" />
              )}
              <ListGroup label={name ? t('meetings.teachersOf', { name }) : t('meetings.teachers')} rows={d.teachers.map(x => row(event, x))} testID="meetings.teachers" />
              <Text variant="caption" color="textMuted">
                {t('meetings.clashNote')}
              </Text>
            </View>
          ) : null;
        }}
      </Screen>
      <BookSlotSheet
        event={data?.meetingEvent ?? null}
        teacher={data?.teachers.find(x => x.teacherId === openId) ?? null}
        studentId={scope.studentId ?? ''}
        childName={name}
        onClose={() => setOpenId(null)}
      />
    </>
  );
}

function EventCard({ event, booked, total, name }: { event: MeetingEvent; booked: number; total: number; name: string }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { language } = useLanguage();
  const days = daysBetween(beirutDay(useNow()), event.date);
  const when =
    days < 0 ? undefined : days === 0 ? t('common.today') : days === 1 ? t('common.tomorrow') : t('meetings.inDays', { count: days });
  const day = `${formatDay(event.date, language, 'weekday')} ${formatDay(event.date, language, 'dayMonth')}`;
  const details = [
    formatTimeRange(event.start, event.end, language),
    t('meetings.slotLength', { minutes: event.slotMinutes }),
    event.location,
    t(`meetings.mode.${event.mode}`),
    event.isBookingOpen && event.bookingClosesAt
      ? t('meetings.bookingCloses', { date: formatDay(event.bookingClosesAt.slice(0, 10), language, 'dayMonth') })
      : undefined,
  ].filter(Boolean);
  const progress = name ? t('meetings.booked', { booked, total, name }) : t('meetings.bookedPlain', { booked, total });
  return (
    <Card testID="meetings.event">
      <View
        accessible
        accessibilityLabel={stripBidi([event.title, day, ...details, when, progress].filter(Boolean).join(', '))}
        style={{ gap: theme.space[2] }}
      >
        <Text variant="caption" color="textMuted">
          {event.title}
        </Text>
        <Text variant="body" weight={800}>
          {day}
        </Text>
        <Text variant="bodySmall" color="textMuted">
          {details.join(' · ')}
        </Text>
        <View style={[styles.tags, { gap: theme.space[2] }]}>
          {when ? <StatusBadge label={when} tone="info" wrap testID="meetings.when" /> : null}
          <StatusBadge label={progress} tone={booked ? 'success' : 'warning'} wrap testID="meetings.progress" />
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  tags: { flexDirection: 'row', flexWrap: 'wrap' },
});
