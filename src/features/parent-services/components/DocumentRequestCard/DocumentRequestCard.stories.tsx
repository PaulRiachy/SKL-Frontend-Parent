// DocumentRequestCard: submitted, ready to collect, collected, with a fee.
import type { Meta, StoryObj } from '@storybook/react-native';
import type { DocumentRequest } from '@skl/shared/api/types/documentRequests';
import { DocumentRequestCard } from './DocumentRequestCard';

const request: DocumentRequest = {
  requestId: 'doc-002',
  studentId: 'stu-3188',
  studentName: 'Maya Haddad',
  className: 'EB6 A',
  type: 'schoolCertificate',
  language: 'ar',
  copies: 1,
  purpose: 'Ministry of Social Affairs file',
  feePerCopy: 0,
  status: 'submitted',
  requestedDate: '2026-11-12',
};

const meta = {
  title: 'ParentServices/DocumentRequestCard',
  component: DocumentRequestCard,
  args: { request, title: 'School certificate', arabicTitle: 'إفادة مدرسية', pickupHours: 'Mon–Fri 07:30–14:00' },
} satisfies Meta<typeof DocumentRequestCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Submitted: Story = {};
export const Ready: Story = { args: { request: { ...request, status: 'ready' } } };
export const Collected: Story = { args: { request: { ...request, status: 'collected' } } };
export const WithFee: Story = {
  args: { title: 'Transcript of marks', arabicTitle: undefined, request: { ...request, type: 'transcript', copies: 3, feePerCopy: 5, purpose: null } },
};
