import type { Metadata } from 'next';
import React, { Suspense } from 'react';
import { SkeletonCard } from '@sentinel/ui';
import { AuthLayout } from '../../../components/auth-layout';
import { LoginForm } from '../../../components/login-form';

export const metadata: Metadata = {
  title: 'Sign in | Project Sentinel',
};

export default function LoginPage() {
  return (
    <AuthLayout
      title="Sign in"
      description="Sign in with your verified account email and password."
    >
      <Suspense fallback={<SkeletonCard label="Loading sign-in form…" />}>
        <LoginForm />
      </Suspense>
    </AuthLayout>
  );
}
