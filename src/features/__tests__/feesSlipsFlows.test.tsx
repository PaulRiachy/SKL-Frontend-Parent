// C26 flows through the real AppRoot on the mock backend: pay a selection, a declined card and then a good one, an
// unconfirmed payment, 409, a payment that ends after the sheet was closed; sign and decline slips.
import React from 'react';
import { Alert, TextInput, type AlertButton } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import * as Keychain from 'react-native-keychain';
import { useNavigation, type NavigationProp, type ParamListBase } from '@react-navigation/native';
import { api } from '@skl/shared/api/client';
import { endpoints } from '@skl/shared/api/endpoints';
import { AppError } from '@skl/shared/api/errors';
import { setupMockBackend, waitFor } from '@skl/shared/mocks/__testutils__/mockApi';
import { db } from '@skl/shared/mocks/db';
import { DEMO_LOGINS } from '@skl/shared/mocks/seed/people';
import { AppRoot } from '@skl/shared/navigation/AppRoot';
import { createRoleDrawer } from '@skl/shared/navigation/createRoleDrawer';
import { openDrawerKey } from '@skl/shared/navigation/openDrawerKey';
import { TEST_CARDS } from '@skl/shared/services/cardGateway';
import { openExternal } from '@skl/shared/services/openExternal';
import { userStorage } from '@skl/shared/store/mmkv';
import { ParentFeesScreen } from '../checkout/screens/ParentFeesScreen';
import { ParentHomeScreen } from '@skl/shared/features/home/screens/ParentHomeScreen';
import { SlipsScreen } from '../parent-services/screens/SlipsScreen';

jest.mock('@gorhom/bottom-sheet', () => ({
  ...require('@gorhom/bottom-sheet/mock'),
  BottomSheetFooter: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock('@skl/shared/services/openExternal', () => ({ openExternal: jest.fn(async () => undefined) }));

jest.setTimeout(30_000);
setupMockBackend();

const keychain = Keychain as unknown as typeof Keychain & { __reset: () => void };

let nav: NavigationProp<ParamListBase>;
function Home() {
  nav = useNavigation<NavigationProp<ParamListBase>>();
  return <ParentHomeScreen />;
}
const Drawer = createRoleDrawer({
  screens: { home: Home, slips: SlipsScreen, fees: ParentFeesScreen },
  childSwitcher: true,
  withoutChild: ['home'],
});

let renderer: ReactTestRenderer.ReactTestRenderer | undefined;
const all = (id: string) => renderer!.root.findAll(n => n.props.testID === id);
const has = (id: string) => all(id).length > 0;
const leaves = (n: ReactTestRenderer.ReactTestInstance): string[] => n.children.flatMap(c => (typeof c === 'string' ? [c] : leaves(c)));
const textsOf = (id: string): string => (has(id) ? leaves(all(id)[0]).join(' | ') : '');
const pressable = (id: string) => all(id).find(n => typeof n.type !== 'string' && typeof n.props.onPress === 'function');
const disabled = (id: string) => !!pressable(id)!.props.disabled;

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
async function toggle(id: string) {
  await waitFor(() => expect(has(id)).toBe(true));
  const box = all(id).find(n => typeof n.props.onChange === 'function');
  await act(async () => box!.props.onChange(!box!.props.checked));
}
async function openSection(key: string) {
  await act(async () => openDrawerKey(nav, key));
}

beforeEach(async () => {
  keychain.__reset();
  userStorage.clearAll();
  (openExternal as jest.Mock).mockClear();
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

const statusOf = (feeId: string) => db.fees.find(f => f.feeId === feeId)?.status;

async function openFees() {
  await openSection('fees');
  await waitFor(() => expect(has('fees.row.fee-1')).toBe(true), 5000);
}

async function addCard(number: string) {
  await press('checkout.addCard');
  await type('addCard.holder', 'Fadi Haddad');
  await type('addCard.number', number);
  await type('addCard.expiry', '0330');
  await type('addCard.cvc', '123');
  await press('addCard.submit');
  await waitFor(() => expect(has('checkout.pay')).toBe(true));
}

describe('checkout', () => {
  it('pays a selection, shows the receipt, and the fee moves to History', async () => {
    await openFees();
    expect(has('fees.managed')).toBe(false);
    expect(has('fees.paySelected')).toBe(false);
    await press('fees.row.fee-1');
    expect(textsOf('fees.paySelected')).toContain('Pay selected · $320');
    await press('fees.paySelected');
    await waitFor(() => expect(has('checkout.card.4242')).toBe(true));
    expect(has('checkout.other')).toBe(true);
    await press('checkout.pay');
    await waitFor(() => expect(has('checkout.receipt')).toBe(true));
    expect(textsOf('checkout.receipt')).toContain('$320');
    expect(textsOf('checkout.receipt')).toContain('ARZ-FO-1112');
    expect(textsOf('checkout.success')).toContain(DEMO_LOGINS.parent);
    await press('checkout.download');
    await waitFor(() => expect(openExternal).toHaveBeenCalledWith(expect.stringContaining('ARZ-FO-1112')));
    await press('checkout.finish');
    await waitFor(() => expect(has('fees.row.fee-1')).toBe(false));
    expect(has('fees.paySelected')).toBe(false);
    expect(textsOf('fees.hero')).toContain('$1,450');
    await press('fees.tabs.paid');
    await waitFor(() => expect(has('fees.row.fee-1')).toBe(true));
    expect(statusOf('fee-0')).toBe('unpaid');
  });

  it('checks the card form; a declined card pays nothing, another one does', async () => {
    await openFees();
    await press('fees.payAll');
    await press('checkout.addCard');
    await type('addCard.number', '4242 4242 4242 4241');
    await type('addCard.expiry', '1025');
    await press('addCard.submit');
    expect(['holder', 'number', 'expiry', 'cvc'].map(f => textsOf(`addCard.${f}.error`))).toEqual([
      'Enter the name on the card.',
      'Check the card number.',
      'This card has expired.',
      'Check the security code.',
    ]);
    await press('addCard.back');
    await addCard(TEST_CARDS.declined);
    await press('checkout.pay');
    await waitFor(() => expect(textsOf('checkout.error')).toContain('The bank declined this card'));
    expect(statusOf('fee-0')).toBe('unpaid');
    await press('checkout.card.4242');
    expect(has('checkout.error')).toBe(false);
    await press('checkout.pay');
    await waitFor(() => expect(textsOf('checkout.receipt')).toContain('$1,770'));
    expect([statusOf('fee-0'), statusOf('fee-1')]).toEqual(['paid', 'paid']);
  });

  it('a lost answer is not called a failure, and trying again does not pay twice', async () => {
    await openFees();
    await press('fees.payAll');
    const real = api.call;
    let lost = true;
    jest.spyOn(api, 'call').mockImplementation((async (entry: never, args: never) => {
      const res = await (real as (...a: never[]) => Promise<unknown>)(entry, args);
      if ((entry as unknown) === endpoints.fees.pay && lost) {
        lost = false;
        throw new AppError({ kind: 'timeout' });
      }
      return res;
    }) as never);
    await press('checkout.pay');
    await waitFor(() => expect(textsOf('checkout.error')).toContain('We couldn’t confirm the payment'));
    // Only the same request may be repeated: no other card until the outcome is clear.
    expect(disabled('checkout.card.4242')).toBe(true);
    expect(disabled('checkout.addCard')).toBe(true);
    await press('checkout.pay');
    await waitFor(() => expect(textsOf('checkout.receipt')).toContain('ARZ-FO-1112'));
  });

  it('no usable card: says what to do; an expired card stays listed', async () => {
    Object.assign(db.savedCards['u-201'][0], { expMonth: 10, expYear: 2026 });
    await openFees();
    await press('fees.payAll');
    await waitFor(() => expect(has('checkout.needCard')).toBe(true));
    expect(textsOf('checkout.card.4242')).toContain('Expired');
    expect(disabled('checkout.pay')).toBe(true);
  });

  it('already paid by the other parent: closes, says so and refreshes', async () => {
    await openFees();
    await press('fees.row.fee-1');
    await press('fees.paySelected');
    Object.assign(db.fees.find(f => f.feeId === 'fee-1')!, { status: 'paid', paidAmount: 320, paidOn: '2026-11-16', receiptId: 'rcpt-9', method: 'cash' });
    await press('checkout.pay');
    await waitFor(() => expect(textsOf('toast')).toContain('already paid'));
    expect(has('checkout.pay')).toBe(false);
    await waitFor(() => expect(has('fees.row.fee-1')).toBe(false));
  });

  it('closing the sheet while paying: the result comes as a toast', async () => {
    await openFees();
    await press('fees.payAll');
    const real = api.call;
    let release: () => void = () => {};
    const gate = new Promise<void>(r => {
      release = r;
    });
    jest.spyOn(api, 'call').mockImplementation((async (entry: never, args: never) => {
      if ((entry as unknown) === endpoints.fees.pay) {
        await gate;
      }
      return (real as (...a: never[]) => Promise<unknown>)(entry, args);
    }) as never);
    await press('checkout.pay');
    await press('checkout.close');
    expect(has('checkout.pay')).toBe(false);
    // Another checkout is open by then: the first payment's result must not show in it.
    await press('fees.row.fee-1');
    await press('fees.paySelected');
    await waitFor(() => expect(has('checkout.pay')).toBe(true));
    await act(async () => release());
    await waitFor(() => expect(textsOf('toast')).toContain('Payment successful · $1,770'));
    expect(has('checkout.receipt')).toBe(false);
  });
});

describe('permission slips', () => {
  async function openSlips() {
    await openSection('slips');
    await waitFor(() => expect(has('slips.card.slip-s1')).toBe(true), 5000);
  }

  it('signs a paid slip: consent first, then the fee is in Fees', async () => {
    await openSlips();
    await press('slips.card.slip-s1.sign');
    await waitFor(() => expect(has('slipSheet.submit')).toBe(true));
    expect(textsOf('slipSheet.details')).toContain('Omar Haddad · EB9 B');
    expect(textsOf('slipSheet.text')).toContain('Guided visit');
    expect(textsOf('slipSheet.consent')).toContain('Omar to take part and agree to pay the $15 fee');
    expect(disabled('slipSheet.submit')).toBe(true);
    await toggle('slipSheet.consent');
    await type('slipSheet.name', ' ');
    expect(disabled('slipSheet.submit')).toBe(true);
    await type('slipSheet.name', 'Fadi Haddad');
    await press('slipSheet.submit');
    await waitFor(() => expect(textsOf('toast')).toContain('$15 added to Fees'));
    await waitFor(() => expect(textsOf('slips.card.slip-s1')).toContain('Signed by Fadi Haddad'));
    await openSection('fees');
    await waitFor(() => expect(textsOf('fees.invoices')).toContain('National Museum of Beirut'));
    expect(textsOf('fees.hero')).toContain('$1,785');
  });

  it('declines only after the confirmation', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await openSlips();
    await press('slips.card.slip-s2.decline');
    expect(db.slips.find(s => s.slipId === 'slip-s2')?.status).toBe('pending');
    const buttons = alert.mock.calls[0][2] as AlertButton[];
    await act(async () => buttons.find(b => b.style === 'destructive')!.onPress!());
    await waitFor(() => expect(textsOf('slips.card.slip-s2.status')).toContain('Declined'));
    expect(textsOf('toast')).toContain('Response sent to the school');
  });

  it('answered meanwhile: closes, says so and shows the real state', async () => {
    await openSlips();
    await press('slips.card.slip-s1.sign');
    await toggle('slipSheet.consent');
    Object.assign(db.slips.find(s => s.slipId === 'slip-s1')!, { status: 'declined', signedAt: '2026-11-16T07:00:00Z', signedBy: 'Rima Haddad' });
    await press('slipSheet.submit');
    await waitFor(() => expect(textsOf('toast')).toContain('already been answered'));
    expect(has('slipSheet.submit')).toBe(false);
    await waitFor(() => expect(textsOf('slips.card.slip-s1')).toContain('Declined by Rima Haddad'));
  });
});
