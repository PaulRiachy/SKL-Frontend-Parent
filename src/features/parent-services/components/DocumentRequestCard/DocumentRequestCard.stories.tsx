// DocumentRequestCard: submitted, ready to collect, collected, with a fee.
import type { Meta, StoryObj } from '@storybook/react-native';
import type { DocumentRequest } from '@skl/shared/api/types/documentRequests';
import { DocumentRequestCard } from './DocumentRequestCard';

const request: DocumentRequest = {
  id: 'doc-002',
  studentId: 'stu-3188',
  studentName: 'Maya Haddad',
  type: 'cert',
  typeLabel: 'School certificate',
  language: 'ar',
  copies: 1,
  deliveryMethod: 'pickup',
  purpose: 'Ministry of Social Affairs file',
  feeUsd: 0,
  status: 'submitted',
  hasReadyPdf: false,
  requestedAt: '2026-11-12T09:00:00Z',
};

const meta = {
  title: 'ParentServices/DocumentRequestCard',
  component: DocumentRequestCard,
  args: { request, pickupHours: 'Mon–Fri 07:30–14:00' },
} satisfies Meta<typeof DocumentRequestCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Submitted: Story = {};
export const Ready: Story = { args: { request: { ...request, status: 'ready' } } };
export const Collected: Story = { args: { request: { ...request, status: 'collected' } } };
export const WithFee: Story = {
  args: { request: { ...request, type: 'transcript', typeLabel: 'Transcript of marks', copies: 3, feeUsd: 15, purpose: null } },
};
export const PdfReady: Story = {
  args: { request: { ...request, status: 'ready', deliveryMethod: 'pdf', hasReadyPdf: true }, onDownload: () => {} },
};
