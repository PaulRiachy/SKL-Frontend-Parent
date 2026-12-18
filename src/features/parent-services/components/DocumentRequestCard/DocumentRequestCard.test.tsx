// DocumentRequestCard (C27): the details, the fee, where to collect it, Arabic.
import React from 'react';
import { fireEvent, screen } from '@testing-library/react-native';
import type { DocumentRequest } from '@skl/shared/api/types/documentRequests';
import { renderWithProviders } from '@skl/shared/test-utils/renderWithProviders';
import { DocumentRequestCard } from './DocumentRequestCard';

const request: DocumentRequest = {
  id: 'd1',
  studentId: 'stu-1041',
  studentName: 'Omar Haddad',
  type: 'transcript',
  typeLabel: 'Transcript of marks',
  language: 'fr',
  copies: 2,
  deliveryMethod: 'pickup',
  purpose: 'Visa application',
  feeUsd: 10,
  status: 'submitted',
  hasReadyPdf: false,
  requestedAt: '2026-11-03T09:00:00Z',
};
/** What a screen reader gets, without the bidi marks. */
const label = () => String(screen.getByTestId('c.info').props.accessibilityLabel).replace(/[\u2066-\u2069]/g, '');

it('submitted: child, language, copies, delivery, purpose, date and fee, read as one element', async () => {
  await renderWithProviders(<DocumentRequestCard request={request} pickupHours="Mon–Fri" testID="c" />);
  expect(label()).toBe(
    'Transcript of marks, Submitted, Omar Haddad, French · 2 copies · Pick up at the office · Visa application, Requested Tue 3 Nov · $10 in total, paid at pickup',
  );
  expect(screen.queryByTestId('c.ready')).toBeNull();
});

it('ready: where and when to collect; free; no purpose', async () => {
  const ready = { ...request, status: 'ready' as const, feeUsd: 0, copies: 1, purpose: null };
  const view = await renderWithProviders(<DocumentRequestCard request={ready} pickupHours="Mon–Fri 07:30–14:00" testID="c" />);
  expect(screen.getByText('Ready for pickup at the Registrar · Mon–Fri 07:30–14:00')).toBeOnTheScreen();
  expect(label()).toContain('French · 1 copy · Pick up at the office, Requested Tue 3 Nov · Free');
  await view.rerender(<DocumentRequestCard request={ready} pickupHours={null} testID="c" />);
  expect(screen.getByText('Ready for pickup at the Registrar')).toBeOnTheScreen();
});

it('a PDF-only request that is ready says so, and offers the download when the screen allows it', async () => {
  const onDownload = jest.fn();
  const pdf = { ...request, status: 'ready' as const, deliveryMethod: 'pdf' as const, hasReadyPdf: true };
  await renderWithProviders(<DocumentRequestCard request={pdf} pickupHours="Mon–Fri" onDownload={onDownload} testID="c" />);
  expect(screen.getByText('Ready as a PDF')).toBeOnTheScreen();
  await fireEvent.press(screen.getByTestId('c.download'));
  expect(onDownload).toHaveBeenCalled();
});

it('no download button without a ready PDF, or where the backend has no download', async () => {
  const view = await renderWithProviders(<DocumentRequestCard request={request} onDownload={() => {}} testID="c" />);
  expect(screen.queryByTestId('c.download')).toBeNull();
  await view.rerender(<DocumentRequestCard request={{ ...request, hasReadyPdf: true }} testID="c" />);
  expect(screen.queryByTestId('c.download')).toBeNull();
});

it('Arabic, dark', async () => {
  await renderWithProviders(<DocumentRequestCard request={request} pickupHours={null} testID="c" />, {
    language: 'ar',
    appearance: 'dark',
  });
  expect(screen.getByText('مُرسل')).toBeOnTheScreen();
  expect(label()).toContain('نسختان');
  // The line itself runs right to left (first strong mark), whatever its parts are.
  expect(screen.getByText(/الفرنسية.*نسختان/).props.children).toMatch(/^\u200f/);
});
