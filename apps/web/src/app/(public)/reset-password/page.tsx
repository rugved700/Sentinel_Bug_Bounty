import type { Metadata } from 'next';
import React, { Suspense } from 'react';
import { SkeletonCard } from '@sentinel/ui';
import { AuthLayout } from '../../../components/auth-layout';
import { ResetPasswordForm } from '../../../components/reset-password-form';

export const metadata: Metadata = {
  title: 'Reset password | Project Sentinel',
};

export default function ResetPasswordPage() {
  return (
    <AuthLayout
      title="Reset password"
      description="Choose a new password (12+ characters). All active sessions will be signed out."
    >
      <Suspense fallback={<SkeletonCard label="Loading password reset form…" />}>
        <ResetPasswordForm />
      </Suspense>
    </AuthLayout>
  );
}
