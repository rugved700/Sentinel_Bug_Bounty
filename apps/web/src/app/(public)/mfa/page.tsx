import type { Metadata } from 'next';
import React, { Suspense } from 'react';
import { SkeletonCard } from '@sentinel/ui';
import { AuthLayout } from '../../../components/auth-layout';
import { MfaVerifyForm } from '../../../components/mfa-verify-form';

export const metadata: Metadata = {
  title: 'MFA verification | Project Sentinel',
};

export default function MfaVerifyPage() {
  return (
    <AuthLayout
      title="Two-factor verification"
      description="Complete TOTP step-up verification to continue."
    >
      <Suspense fallback={<SkeletonCard label="Loading MFA form…" />}>
        <MfaVerifyForm />
      </Suspense>
    </AuthLayout>
  );
}
