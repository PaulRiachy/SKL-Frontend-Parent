// SavedCardRow: selected, not selected, expired.
import type { Meta, StoryObj } from '@storybook/react-native';
import { SavedCardRow } from './SavedCardRow';

const card = { savedCardId: 'card-4242', brand: 'visa', last4: '4242', expMonth: 8, expYear: 2028, cardholderName: 'Fadi Haddad', isDefault: true };

const meta = {
  title: 'Checkout/SavedCardRow',
  component: SavedCardRow,
  args: { card, selected: true, today: '2026-11-16', onSelect: () => {} },
} satisfies Meta<typeof SavedCardRow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Selected: Story = {};
export const NotSelected: Story = { args: { selected: false, card: { ...card, brand: 'mastercard', last4: '5511' } } };
export const Expired: Story = { args: { selected: false, card: { ...card, expYear: 2025 } } };
