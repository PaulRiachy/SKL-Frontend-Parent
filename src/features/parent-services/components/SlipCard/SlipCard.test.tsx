// SlipCard (C26): actions while the slip can be answered, the deadline, who answered, Arabic.
import React from 'react';
import { fireEvent, screen } from '@testing-library/react-native';
import type { PermissionSlip } from '@skl/shared/api/types/slips';
import { renderWithProviders } from '@skl/shared/test-utils/renderWithProviders';
import { SlipCard } from './SlipCard';

const slip: PermissionSlip = {
  slipId: 's1',
  title: 'EB9 field trip — National Museum of Beirut',
  eventWindow: 'Wed 9 Dec · 08:30–13:30',
  details: 'Bring a packed lunch and water.',
  fee: 15,
  deadline: '2026-12-04',
  status: 'pending',
  signedAt: null,
  signedBy: null,
  feeId: null,
};

it('to sign: cost, deadline, both actions, read as one element', async () => {
  const onSign = jest.fn();
  const onDecline = jest.fn();
  await renderWithProviders(<SlipCard slip={slip} today="2026-12-04" onSign={onSign} onDecline={onDecline} />);
  expect(screen.getByText('$15 · trip fee')).toBeOnTheScreen();
  expect(screen.getByText('Sign by Fri 4 Dec')).toBeOnTheScreen(); // the last day still counts
  expect(screen.getByLabelText(/National Museum of Beirut, To sign, Wed 9 Dec.*Sign by Fri 4 Dec/)).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: /^Review and sign: EB9 field trip/ }));
  await fireEvent.press(screen.getByRole('button', { name: /^Decline: EB9 field trip/ }));
  expect(onSign).toHaveBeenCalledWith(slip);
  expect(onDecline).toHaveBeenCalledWith(slip);
});

it('past the deadline: says so and offers nothing', async () => {
  await renderWithProviders(<SlipCard slip={slip} today="2026-12-05" onSign={jest.fn()} onDecline={jest.fn()} />);
  expect(screen.getByText('Deadline passed (Fri 4 Dec)')).toBeOnTheScreen();
  expect(screen.queryByRole('button')).toBeNull();
});

it('signed and declined: who and when, no actions', async () => {
  const answered = { ...slip, signedAt: '2026-11-12T10:00:00Z', signedBy: 'Fadi Haddad' };
  const actions = { today: '2026-11-16', onSign: jest.fn(), onDecline: jest.fn() };
  const view = await renderWithProviders(<SlipCard slip={{ ...answered, status: 'signed', feeId: 'f' }} {...actions} />);
  expect(screen.getByText('Signed by Fadi Haddad · Thu 12 Nov')).toBeOnTheScreen();
  expect(screen.getByText('$15 · added to Fees')).toBeOnTheScreen();
  expect(screen.queryByRole('button')).toBeNull();
  await view.rerender(<SlipCard slip={{ ...answered, status: 'declined', signedBy: null, fee: null }} {...actions} />);
  expect(screen.getByText('Declined Thu 12 Nov')).toBeOnTheScreen();
  expect(screen.getByText('Free')).toBeOnTheScreen();
});

it('Arabic, dark', async () => {
  await renderWithProviders(<SlipCard slip={slip} today="2026-11-16" onSign={jest.fn()} onDecline={jest.fn()} />, { language: 'ar', appearance: 'dark' });
  expect(screen.getByText('بانتظار التوقيع')).toBeOnTheScreen();
  expect(screen.getByText('مراجعة وتوقيع')).toBeOnTheScreen();
});
