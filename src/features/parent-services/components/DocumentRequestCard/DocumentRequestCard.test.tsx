// DocumentRequestCard (C27): the details, the fee, where to collect it, Arabic.
import React from 'react';
import { screen } from '@testing-library/react-native';
import type { DocumentRequest } from '@skl/shared/api/types/documentRequests';
import { renderWithProviders } from '@skl/shared/test-utils/renderWithProviders';
import { DocumentRequestCard } from './DocumentRequestCard';

const request: DocumentRequest = {
  requestId: 'd1',
  studentId: 'stu-1041',
  studentName: 'Omar Haddad',
  className: 'EB9 B',
  type: 'transcript',
  language: 'fr',
  copies: 2,
  purpose: 'Visa application',
  feePerCopy: 5,
  status: 'submitted',
  requestedDate: '2026-11-03',
};
/** What a screen reader gets, without the bidi marks. */
const label = () => String(screen.getByTestId('c.info').props.accessibilityLabel).replace(/[\u2066-\u2069]/g, '');

it('submitted: child, language, copies, purpose, date and fee, read as one element', async () => {
  await renderWithProviders(<DocumentRequestCard request={request} title="Transcript of marks" pickupHours="Mon–Fri" testID="c" />);
  expect(label()).toBe(
    'Transcript of marks, Submitted, Omar Haddad · EB9 B, French · 2 copies · Visa application, Requested Tue 3 Nov · $5 per copy, paid at pickup',
  );
  expect(screen.queryByTestId('c.ready')).toBeNull();
});

it('ready: where and when to collect; free; no purpose', async () => {
  const ready = { ...request, status: 'ready' as const, feePerCopy: 0, copies: 1, purpose: null };
  const view = await renderWithProviders(<DocumentRequestCard request={ready} title="T" pickupHours="Mon–Fri 07:30–14:00" testID="c" />);
  expect(screen.getByText('Ready for pickup at the Registrar · Mon–Fri 07:30–14:00')).toBeOnTheScreen();
  expect(label()).toContain('French · 1 copy, Requested Tue 3 Nov · Free');
  await view.rerender(<DocumentRequestCard request={ready} title="T" pickupHours={null} testID="c" />);
  expect(screen.getByText('Ready for pickup at the Registrar')).toBeOnTheScreen();
});

it('the official Arabic name under the title, read with it', async () => {
  await renderWithProviders(
    <DocumentRequestCard request={request} title="School certificate" arabicTitle="إفادة مدرسية" pickupHours={null} testID="c" />,
  );
  expect(screen.getByTestId('c.arabic')).toHaveTextContent('إفادة مدرسية');
  expect(label()).toContain('School certificate, إفادة مدرسية, Submitted');
});

it('Arabic, dark', async () => {
  await renderWithProviders(<DocumentRequestCard request={request} title="كشف علامات" pickupHours={null} testID="c" />, {
    language: 'ar',
    appearance: 'dark',
  });
  expect(screen.getByText('مُرسل')).toBeOnTheScreen();
  expect(label()).toContain('نسختان');
  // The line itself runs right to left (first strong mark), whatever its parts are.
  expect(screen.getByText(/الفرنسية.*نسختان/).props.children).toMatch(/^\u200f/);
});
