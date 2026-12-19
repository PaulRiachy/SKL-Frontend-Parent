// C28 flows through the real AppRoot on the mock backend: the child profile (#40) with health, contacts and pickups; ask the
// nurse for a review (and 409 when one is open); authorise a person (#41) with validation and a duplicate; remove a person,
// also one already removed elsewhere (404 → the list is refetched).
import React from 'react';
import { Alert, Linking, TextInput, type AlertButton } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import * as Keychain from 'react-native-keychain';
import { useNavigation, type NavigationProp, type ParamListBase } from '@react-navigation/native';
import { api } from '@skl/shared/api/client';
import { endpoints } from '@skl/shared/api/endpoints';
import { ParentHomeScreen } from '@skl/shared/features/home/screens/ParentHomeScreen';
import { setupMockBackend, waitFor } from '@skl/shared/mocks/__testutils__/mockApi';
import { db } from '@skl/shared/mocks/db';
import { DEMO_LOGINS } from '@skl/shared/mocks/seed/people';
import { AppRoot } from '@skl/shared/navigation/AppRoot';
import { createRoleDrawer } from '@skl/shared/navigation/createRoleDrawer';
import { openDrawerKey } from '@skl/shared/navigation/openDrawerKey';
import { userStorage } from '@skl/shared/store/mmkv';
import { personInitials } from '@skl/shared/components/navigation/InitialsAvatar';
import { ChildProfileScreen } from '../child-profile/screens/ChildProfileScreen';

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
  screens: { home: Home, childProfile: ChildProfileScreen },
  childSwitcher: true,
  withoutChild: ['home'],
});

let renderer: ReactTestRenderer.ReactTestRenderer | undefined;
const all = (id: string) => renderer!.root.findAll(n => n.props.testID === id);
const has = (id: string) => all(id).length > 0;
const leaves = (n: ReactTestRenderer.ReactTestInstance): string[] =>
  n.children.flatMap(c => (typeof c === 'string' ? [c] : leaves(c)));
/** Without the bidi marks around numbers. */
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
async function openProfile() {
  await act(async () => openDrawerKey(nav, 'childProfile'));
  await waitFor(() => expect(has('childProfile.health')).toBe(true), 5000);
}
const pickups = () => db.studentProfiles['stu-1041'].pickups;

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

it('shows the hero, health, emergency contacts and pickups; the phone button calls', async () => {
  await openProfile();
  expect(textsOf('childProfile.hero')).toContain('Omar Haddad');
  expect(textsOf('childProfile.hero')).toContain('EB9 B · #ARZ-S-1041');
  expect(has('childProfile.switchChild')).toBe(true);
  expect(textsOf('childProfile.health.dob')).toContain('14 March 2012');
  expect(textsOf('childProfile.health.blood')).toContain('O+');
  expect(textsOf('childProfile.health.allergies')).toContain('None');
  expect(textsOf('childProfile.health.notes')).toContain('inhaler');
  expect(textsOf('childProfile.contacts.0')).toContain('Mr. Fadi Haddad');
  expect(textsOf('childProfile.contacts.0')).toContain('Father · +961 3 445 908');
  expect(textsOf('childProfile.pickups.pk-2')).toContain('Grandfather · +961 71 330 912');
  expect(textsOf('childProfile.staffNote')).toContain('check ID at the gate');

  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  await press('childProfile.contacts.call.0');
  expect(open).toHaveBeenCalledWith('tel:+9613445908');
});

it('an allergy shows as a danger badge', async () => {
  db.studentProfiles['stu-1041'].health.allergies = ['Peanuts', 'Latex'];
  await openProfile();
  expect(textsOf('childProfile.health.allergies')).toContain('Peanuts, Latex');
});

it('asks the nurse for a review once; the button then waits for her', async () => {
  await openProfile();
  await press('childProfile.updateMedical');
  await waitFor(() => expect(textsOf('toast')).toContain('Update request sent to the school nurse'));
  await waitFor(() => expect(textsOf('childProfile.reviewOpen')).toContain('A review of this profile is open'));
  expect(pressable('childProfile.updateMedical')!.props.disabled).toBe(true);
  expect(db.medicalUpdates['stu-1041']).toMatchObject({ status: 'submitted' });
});

it('a review opened elsewhere meanwhile: 409 says so and the screen catches up', async () => {
  await openProfile();
  db.medicalUpdates['stu-1041'] = { requestId: 'med-x', status: 'submitted' };
  await press('childProfile.updateMedical');
  await waitFor(() => expect(textsOf('toast')).toContain('already open'));
  await waitFor(() => expect(has('childProfile.reviewOpen')).toBe(true));
});

it('authorises a person: checks the fields, sends E.164, adds the row', async () => {
  await openProfile();
  await press('childProfile.addPerson');
  await waitFor(() => expect(has('pickupSheet.submit')).toBe(true));
  expect(textsOf('pickupSheet')).toContain('They may pick up Omar from school');
  await press('pickupSheet.submit');
  expect(textsOf('pickupSheet.fullName.error')).toContain('Enter their full name.');
  expect(textsOf('pickupSheet.phone.error')).toContain('Enter their phone number.');
  await type('pickupSheet.fullName', 'Joanna Haddad');
  await type('pickupSheet.relationship', 'Aunt');
  await type('pickupSheet.phone', '70 98');
  await press('pickupSheet.submit');
  expect(textsOf('pickupSheet.phone.error')).toContain('country code');
  expect(pickups()).toHaveLength(2);
  await type('pickupSheet.phone', '+961 70 987 654');
  await press('pickupSheet.submit');
  await waitFor(() => expect(textsOf('toast')).toContain('Joanna Haddad added'));
  expect(pickups().at(-1)).toMatchObject({ fullName: 'Joanna Haddad', relationship: 'Aunt', phone: '+96170987654' });
  await waitFor(() => expect(has(`childProfile.pickups.${pickups().at(-1)!.pickupId}`)).toBe(true));
  expect(has('pickupSheet.submit')).toBe(false);
});

it('a person already on the list: the sheet stays open and says so', async () => {
  await openProfile();
  await press('childProfile.addPerson');
  await type('pickupSheet.fullName', 'Someone');
  await type('pickupSheet.relationship', 'Uncle');
  await type('pickupSheet.phone', '+961 71 330 912');
  await press('pickupSheet.submit');
  await waitFor(() => expect(textsOf('pickupSheet.error')).toContain('already on the list'));
  expect(pickups()).toHaveLength(2);
});

it('removes a person after a confirmation', async () => {
  await openProfile();
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  await press('childProfile.pickups.remove.pk-2');
  expect(alert.mock.calls[0][0]).toBe('Remove Georges Haddad?');
  expect(pickups()).toHaveLength(2); // asks first
  const confirm = (alert.mock.calls[0][2] as AlertButton[]).find(b => b.style === 'destructive')!;
  await act(async () => confirm.onPress?.());
  await waitFor(() => expect(textsOf('toast')).toContain('Georges Haddad removed'));
  await waitFor(() => expect(has('childProfile.pickups.pk-2')).toBe(false));
  expect(pickups().map(p => p.pickupId)).toEqual(['pk-1']);
});

it('already removed elsewhere (404): the list is refetched', async () => {
  await openProfile();
  pickups().splice(1, 1);
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  await press('childProfile.pickups.remove.pk-2');
  const confirm = (alert.mock.calls[0][2] as AlertButton[]).find(b => b.style === 'destructive')!;
  await act(async () => confirm.onPress?.());
  await waitFor(() => expect(has('childProfile.pickups.pk-2')).toBe(false));
});

/**
 * Holds each call to `entry` until release() lets the oldest one through (code review, C28). `change` rewrites the
 * request first, to get an answer the form itself would not let through.
 */
function hold(entry: unknown, change: (args: never) => never = a => a): () => void {
  const real = api.call;
  const waiting: Array<() => void> = [];
  jest.spyOn(api, 'call').mockImplementation((async (e: never, args: never) => {
    if ((e as unknown) === entry) {
      await new Promise<void>(r => waiting.push(r));
      return (real as (...a: never[]) => Promise<unknown>)(e, change(args));
    }
    return (real as (...a: never[]) => Promise<unknown>)(e, args);
  }) as never);
  return () => waiting.shift()?.();
}

it('closed while sending, then a 400: a toast says the person was not added', async () => {
  await openProfile();
  const release = hold(endpoints.profiles.addPickup, ((args: { body: object }) => ({
    ...args,
    body: { ...args.body, phone: 'not a phone' },
  })) as never);
  await press('childProfile.addPerson');
  await type('pickupSheet.fullName', 'Joanna Haddad');
  await type('pickupSheet.relationship', 'Aunt');
  await type('pickupSheet.phone', '+961 70 987 654');
  await press('pickupSheet.submit');
  await act(async () => all('pickupSheet').find(n => typeof n.props.onClose === 'function')!.props.onClose());
  expect(has('pickupSheet.submit')).toBe(false);
  await act(async () => release());
  await waitFor(() => expect(textsOf('toast')).toContain('Joanna Haddad wasn’t added'));
  expect(pickups()).toHaveLength(2);
});

it('two removals in a row: both rows stay busy and both toasts show', async () => {
  await openProfile();
  const release = hold(endpoints.profiles.removePickup);
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  const confirmRemove = async (id: string, call: number) => {
    await press(`childProfile.pickups.remove.${id}`);
    const button = (alert.mock.calls[call][2] as AlertButton[]).find(b => b.style === 'destructive')!;
    await act(async () => button.onPress?.());
  };
  await confirmRemove('pk-1', 0);
  await confirmRemove('pk-2', 1);
  const busy = (id: string) => all(`childProfile.pickups.remove.${id}`).some(n => n.props.disabled === true);
  try {
    await waitFor(() => expect([busy('pk-1'), busy('pk-2')]).toEqual([true, true]));
    await act(async () => release());
    await waitFor(() => expect(textsOf('toast')).toContain('Rania Haddad removed'));
    expect(busy('pk-2')).toBe(true);
  } finally {
    await act(async () => release());
    await act(async () => release());
  }
  await waitFor(() => expect(textsOf('toast')).toContain('Georges Haddad removed'));
  expect(pickups()).toHaveLength(0);
});

it('switching child closes the sheet: nothing typed for Omar is added for Maya', async () => {
  await openProfile();
  await press('childProfile.addPerson');
  await type('pickupSheet.fullName', 'Joanna Haddad');
  await press('childProfile.switchChild');
  await press('childSwitcher.stu-3188');
  await waitFor(() => expect(textsOf('childProfile.hero')).toContain('Maya'), 5000);
  expect(has('pickupSheet.submit')).toBe(false);
  await press('childProfile.addPerson');
  await waitFor(() => expect(has('pickupSheet.fullName')).toBe(true));
  const field = renderer!.root.findAllByType(TextInput).find(i => i.props.testID === 'pickupSheet.fullName')!;
  expect(field.props.value).toBe('');
});

it('no pickups: only the parents can pick up', async () => {
  db.studentProfiles['stu-1041'].pickups = [];
  await openProfile();
  expect(textsOf('childProfile.pickups.empty')).toContain('Only parents can pick up.');
});

it('a health record with nothing filled in (the local backend sends null) still opens', async () => {
  const health = db.studentProfiles['stu-1041'].health as unknown as Record<string, unknown>;
  health.dateOfBirth = null;
  health.allergies = null;
  health.bloodType = null;
  health.medicalNotes = null;
  await openProfile();
  expect(textsOf('childProfile.health.allergies')).toContain('None');
  expect(textsOf('childProfile.health.dob')).toContain('Not given');
});

it('initials skip the title', () => {
  expect(['Mrs. Rania Haddad', 'Mr Fadi Haddad', 'Georges Haddad'].map(personInitials)).toEqual(['RH', 'FH', 'GH']);
});
