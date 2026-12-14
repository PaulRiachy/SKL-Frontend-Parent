// #30 Fees in the Parent app: the shared screen plus the checkout (#31).
import React from 'react';
import { FeesScreen } from '@skl/shared/features/fees/screens/FeesScreen';
import { CheckoutSheet } from '../components/CheckoutSheet';

export function ParentFeesScreen() {
  return <FeesScreen Checkout={CheckoutSheet} />;
}
