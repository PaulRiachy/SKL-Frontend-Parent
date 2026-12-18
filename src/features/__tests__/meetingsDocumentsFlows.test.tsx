// C27 flows through the real AppRoot on the mock backend: book, move and cancel a meeting, a slot taken meanwhile, booking
// closed; ask for a document, a bad number of copies, an unconfirmed request.
import React from 'react';
import { Alert, TextInput, type AlertButton } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import * as Keychain from 'react-native-keychain';
import { useNavigation, type NavigationProp, type ParamListBase } from '@react-navigation/native';
import { api } from '@skl/shared/api/client';
import { endpoints } from '@skl/shared/api/endpoints';
import { AppError } from '@skl/shared/api/errors';
import { ParentHomeScreen } from '@skl/shared/features/home/screens/ParentHomeScreen';
import { setupMockBackend, waitFor } from '@skl/shared/mocks/__testutils__/mockApi';
import { db } from '@skl/shared/mocks/db';
import { DEMO_LOGINS } from '@skl/shared/mocks/seed/people';
import { AppRoot } from '@skl/shared/navigation/AppRoot';
import { createRoleDrawer } from '@skl/shared/navigation/createRoleDrawer';
import { openDrawerKey } from '@skl/shared/navigation/openDrawerKey';
import { userStorage } from '@skl/shared/store/mmkv';
import { meetingErrorKey } from '../parent-services/components/BookSlotSheet';
import { parseCopies } from '../parent-services/components/NewDocumentSheet';
import { DocumentsScreen } from '../parent-services/screens/DocumentsScreen';
import { MeetingsScreen } from '../parent-services/screens/MeetingsScreen';

jest.mock('@gorhom/bottom-sheet', () => ({
  ...require('@gorhom/bottom-sheet/mock'),
  BottomSheetFooter: ({ children }: { children: React.ReactNode }) => children,
}));

jest.setTimeout(30_000);
setupMockBackend();

const keychain = Keychain as unknown as typeof Keychain & { __reset: () => void };

let nav: NavigationProp<ParamListBase>;
function Home() {
  nav = useNavigation<NavigationProp<ParamListBase>>();
  return <ParentHomeScreen />;
}
const Drawer = createRoleDrawer({
  screens: { home: Home, meetings: MeetingsScreen, documents: DocumentsScreen },
  childSwitcher: true,
  withoutChild: ['home'],
});

let renderer: ReactTestRenderer.ReactTestRenderer | undefined;
const all = (id: string) => renderer!.root.findAll(n => n.props.testID === id);
const has = (id: string) => all(id).length > 0;
const leaves = (n: ReactTestRenderer.ReactTestInstance): string[] =>
  n.children.flatMap(c => (typeof c === 'string' ? [c] : leaves(c)));
/** Without the bidi marks around times. */
const textsOf = (id: string): string => (has(id) ? leaves(all(id)[0]).join(' | ').replace(/[⁦-⁩]/g, '') : '');
const pressable = (id: string) => all(id).find(n => typeof n.type !== 'string' && typeof n.props.onPress === 'function');

async function press(id: string) {
  await waitFor(() => expect(pressable(id)).toBeDefined());
  await act(async () => {
    pressable(id)!.props.onPress();
  });
}
async function type(id: string, text: string) {
  await act(async () => {
    renderer!.root.findAllByType(TextInput).find(i => i.props.testID === id)!.props.onChangeText(text);
  });
}
async function openSection(key: string, ready: string) {
  await act(async () => openDrawerKey(nav, key));
  await waitFor(() => expect(has(ready)).toBe(true), 5000);
}

beforeEach(async () => {
  keychain.__reset();
  userStorage.clearAll();
  await act(async () => {
    renderer = ReactTestRenderer.create(<AppRoot role="parent" drawer={Drawer} />);
  });
  await waitFor(() => expect(has('signIn.submit')).toBe(true), 5000);
  await type('signIn.email', DEMO_LOGINS.parent);
  await type('signIn.password', 'secret123');
  await press('signIn.submit');
  await waitFor(() => expect(has('home.forChild')).toBe(true), 5000);
});

afterEach(async () => {
  jest.restoreAllMocks();
  await act(async () => renderer?.unmount());
  renderer = undefined;
});

const bookingWith = (teacherId: string) => db.meetingBookings.find(b => b.teacherId === teacherId && b.studentId === 'stu-1041')?.slotTime;

describe('parent–teacher meetings', () => {
  it('books a teacher, moves the booking, then cancels it', async () => {
    await openSection('meetings', 'meetings.row.u-302');
    expect(textsOf('meetings.event')).toContain('Wednesday 18 November');
    // The event offers both; the booking window shows when it closes.
    expect(textsOf('meetings.event')).toContain('In person or online · Booking closes 18 Nov');
    expect(textsOf('meetings.when')).toBe('In 2 days');
    expect(textsOf('meetings.progress')).toBe('1 of 8 booked for Omar');
    expect(textsOf('meetings.row.u-301')).toContain('15:20');

    await press('meetings.row.u-302');
    await waitFor(() => expect(textsOf('slotSheet.teacher')).toBe('Mr. Itani'));
    expect(pressable('slotSheet.submit')!.props.disabled).toBe(true);
    expect(has('slotSheet.cancel')).toBe(false);
    await press('slotSheet.slots.15:40');
    expect(textsOf('slotSheet.submit')).toBe('Book 15:40');
    await press('slotSheet.mode.online');
    await press('slotSheet.submit');
    await waitFor(() => expect(textsOf('toast')).toContain('Booked Mr. Itani · Wed 18 Nov, 15:40'));
    await waitFor(() => expect(textsOf('meetings.progress')).toBe('2 of 8 booked for Omar'));
    expect(has('slotSheet.slots')).toBe(false);
    expect(db.meetingBookings.find(b => b.teacherId === 'u-302' && b.studentId === 'stu-1041')).toMatchObject({ mode: 'online' });

    await press('meetings.row.u-302');
    await waitFor(() => expect(textsOf('slotSheet.hint')).toContain('your meeting is at 15:40'));
    await press('slotSheet.slots.15:50');
    expect(textsOf('slotSheet.submit')).toBe('Move to 15:50');
    await press('slotSheet.submit');
    await waitFor(() => expect(bookingWith('u-302')).toBe('15:50'));
    await waitFor(() => expect(textsOf('meetings.row.u-302')).toContain('15:50'));
    expect(textsOf('meetings.progress')).toBe('2 of 8 booked for Omar');

    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await press('meetings.row.u-302');
    await press('slotSheet.cancel');
    expect(bookingWith('u-302')).toBe('15:50'); // asks first
    const confirm = (alert.mock.calls[0][2] as AlertButton[]).find(b => b.style === 'destructive')!;
    await act(async () => confirm.onPress?.());
    await waitFor(() => expect(textsOf('meetings.progress')).toBe('1 of 8 booked for Omar'));
    expect(textsOf('meetings.row.u-302')).toContain('Book');
  });

  it('the slot goes meanwhile: says so, stays open and shows it as taken', async () => {
    await openSection('meetings', 'meetings.row.u-302');
    await press('meetings.row.u-302');
    await press('slotSheet.slots.15:40');
    db.meetingBookings.push({ bookingId: 'bkg-x', eventId: 'mtg-t1', teacherId: 'u-302', studentId: 'stu-other', slotTime: '15:40' });
    await press('slotSheet.submit');
    await waitFor(() => expect(textsOf('slotSheet.error')).toContain('That slot is taken'));
    await waitFor(() => expect(pressable('slotSheet.slots.15:40')!.props.disabled).toBe(true));
    expect(pressable('slotSheet.submit')!.props.disabled).toBe(true);
  });

  it('booking closed: only a booked row opens, to cancel', async () => {
    db.meetingEvent.isBookingOpen = false;
    await openSection('meetings', 'meetings.closed');
    expect(pressable('meetings.row.u-302')).toBeUndefined();
    expect(textsOf('meetings.row.u-302')).toContain('Closed');
    await press('meetings.row.u-301');
    await waitFor(() => expect(has('slotSheet.closed')).toBe(true));
    expect(has('slotSheet.submit')).toBe(false);
    expect(has('slotSheet.cancel')).toBe(true);
  });

  it('errors without a code read right for each action', () => {
    const http = (status: number) => new AppError({ kind: 'http', status });
    expect(meetingErrorKey(http(409), 'book')).toBe('errors.SLOT_TAKEN_OR_CLASH');
    expect(meetingErrorKey(http(409), 'cancel')).toBe('errors.EVENT_STARTED');
    expect(meetingErrorKey(http(404), 'cancel')).toBe('meetings.alreadyCancelled');
    expect(meetingErrorKey(new AppError({ kind: 'timeout' }), 'book')).toBe('meetings.sheet.unknown');
  });
});

describe('document requests', () => {
  it('asks for a transcript for Maya; it goes on top of the list', async () => {
    await openSection('documents', 'documents.card.doc-001');
    expect(textsOf('documents.card.doc-001.ready')).toContain('Mon–Fri 07:30–14:00');
    // The type names are the server's labels (no official Arabic name next to them any more, C42).
    expect(has('documents.card.doc-002.arabic')).toBe(false);
    await press('documents.new');
    await waitFor(() => expect(textsOf('documentSheet.type.cert')).toContain('School certificate'));
    expect(textsOf('documentSheet.type.transcript')).toContain('Ready in about 3 working days');
    await press('documentSheet.child.stu-3188');
    await press('documentSheet.type.transcript');
    await press('documentSheet.delivery.pdf');
    await press('documentSheet.language.fr');
    await type('documentSheet.purpose', 'Visa');
    await type('documentSheet.copies', '11');
    expect(textsOf('documentSheet.copies.error')).toContain('from 1 to 10');
    expect(pressable('documentSheet.submit')!.props.disabled).toBe(true);
    await type('documentSheet.copies', '3');
    await press('documentSheet.submit');
    await waitFor(() => expect(textsOf('toast')).toContain('Request sent to the Registrar'));
    expect(db.documentRequests[0]).toMatchObject({ studentId: 'stu-3188', type: 'transcript', language: 'fr', purpose: 'Visa', copies: 3 });
    await waitFor(() => expect(textsOf(`documents.card.${db.documentRequests[0].requestId}`)).toContain('3 copies'));
    expect(has('documentSheet.submit')).toBe(false);
  });

  it('no answer: says to check the list, which is refetched', async () => {
    await openSection('documents', 'documents.card.doc-001');
    await press('documents.new');
    await waitFor(() => expect(has('documentSheet.submit')).toBe(true));
    const real = api.call.bind(api) as (...args: unknown[]) => Promise<unknown>;
    const calls = jest.spyOn(api, 'call').mockImplementation(((entry: unknown, args: unknown) =>
      entry === endpoints.documentRequests.create ? Promise.reject(new AppError({ kind: 'timeout' })) : real(entry, args)) as typeof api.call);
    await press('documentSheet.submit');
    await waitFor(() => expect(textsOf('documentSheet.error')).toContain('check your requests before sending it again'));
    await waitFor(() => expect(calls.mock.calls.some(c => (c[0] as unknown) === endpoints.documentRequests.list)).toBe(true));
  });

  it('copies: 1–10, also in Arabic digits', () => {
    expect(['1', '10', '٣', '١٠'].map(parseCopies)).toEqual([1, 10, 3, 10]);
    expect(['', '0', '11', '2.5', 'x'].map(parseCopies)).toEqual([null, null, null, null, null]);
  });
});
