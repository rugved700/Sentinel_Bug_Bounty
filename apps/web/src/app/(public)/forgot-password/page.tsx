import type { Metadata } from 'next';
import { AuthLayout } from '../../../components/auth-layout';
import { ForgotPasswordForm } from '../../../components/forgot-password-form';

export const metadata: Metadata = {
  title: 'Forgot password | Project Sentinel',
};

export default function ForgotPasswordPage() {
  return (
    <AuthLayout
      title="Forgot password"
      description="Request a single-use password reset token."
    >
      <ForgotPasswordForm />
    </AuthLayout>
  );
}
