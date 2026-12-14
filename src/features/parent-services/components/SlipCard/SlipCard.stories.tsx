// SlipCard: to sign (paid, free), signed, declined, past the deadline.
import type { Meta, StoryObj } from '@storybook/react-native';
import type { PermissionSlip } from '@skl/shared/api/types/slips';
import { SlipCard } from './SlipCard';

const trip: PermissionSlip = {
  slipId: 'slip-s1',
  title: 'EB9 field trip — National Museum of Beirut',
  eventWindow: 'Wed 9 Dec · 08:30–13:30',
  details: "Guided visit of the museum's archaeology collection with Ms. Salameh. Bring a packed lunch and water.",
  fee: 15,
  deadline: '2026-12-04',
  status: 'pending',
  signedAt: null,
  signedBy: null,
  feeId: null,
};
const answered = { signedAt: '2026-11-12T10:00:00Z', signedBy: 'Fadi Haddad' };

const meta = {
  title: 'ParentServices/SlipCard',
  component: SlipCard,
  args: { slip: trip, today: '2026-11-16', onSign: () => {}, onDecline: () => {} },
} satisfies Meta<typeof SlipCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const ToSign: Story = {};
export const Free: Story = { args: { slip: { ...trip, title: 'Photo & media consent 2026–2027', eventWindow: 'Whole school year', fee: null } } };
export const Signed: Story = { args: { slip: { ...trip, ...answered, status: 'signed', feeId: 'fee-trip-s1' } } };
export const Declined: Story = { args: { slip: { ...trip, ...answered, status: 'declined' } } };
export const DeadlinePassed: Story = { args: { today: '2026-12-05' } };
export const Declining: Story = { args: { declining: true } };
