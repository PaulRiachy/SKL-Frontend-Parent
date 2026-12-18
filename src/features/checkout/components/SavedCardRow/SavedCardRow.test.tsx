// SavedCardRow (C26): a radio with the brand, last digits and expiry; an expired card can't be picked.
import React from 'react';
import { fireEvent, screen } from '@testing-library/react-native';
import { renderWithProviders } from '@skl/shared/test-utils/renderWithProviders';
import { SavedCardRow } from './SavedCardRow';

const card = { savedCardId: 'card-4242', brand: 'visa', last4: '4242', expMonth: 11, expYear: 2026, cardholderName: 'Fadi Haddad', isDefault: true };

it('is a radio and selects', async () => {
  const onSelect = jest.fn();
  await renderWithProviders(<SavedCardRow card={card} selected={false} onSelect={onSelect} today="2026-11-30" />);
  const radio = screen.getByRole('radio', { name: 'Visa ending in 4242, Expires 11/26' });
  expect(radio).not.toBeChecked();
  await fireEvent.press(radio);
  expect(onSelect).toHaveBeenCalledWith(card);
});

it('expired: says so and does not select', async () => {
  const onSelect = jest.fn();
  await renderWithProviders(<SavedCardRow card={card} selected={false} onSelect={onSelect} today="2026-12-01" />);
  const radio = screen.getByRole('radio', { name: /Expired 11\/26/ });
  expect(radio).toBeDisabled();
  await fireEvent.press(radio);
  expect(onSelect).not.toHaveBeenCalled();
});

it('an unknown brand, Arabic', async () => {
  await renderWithProviders(<SavedCardRow card={{ ...card, brand: 'maestro' }} selected onSelect={jest.fn()} today="2026-11-16" />, { language: 'ar' });
  expect(screen.getByRole('radio', { name: /^بطاقة/ })).toBeChecked();
});
