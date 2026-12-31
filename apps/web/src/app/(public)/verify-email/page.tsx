import type { Metadata } from 'next';
import React, { Suspense } from 'react';
import { SkeletonCard } from '@sentinel/ui';
import { AuthLayout } from '../../../components/auth-layout';
import { VerifyEmailForm } from '../../../components/verify-email-form';

export const metadata: Metadata = {
  title: 'Verify email | Project Sentinel',
};

export default function VerifyEmailPage() {
  return (
    <AuthLayout
      title="Verify your email"
      description="Confirm your email address with the single-use verification token."
    >
      <Suspense fallback={<SkeletonCard label="Loading verification form…" />}>
        <VerifyEmailForm />
      </Suspense>
    </AuthLayout>
  );
}
