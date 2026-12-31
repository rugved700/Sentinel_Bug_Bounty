import type { Metadata } from 'next';
import { AuthLayout } from '../../../../components/auth-layout';
import { SignupForm } from '../../../../components/signup-form';

export const metadata: Metadata = {
  title: 'Organization signup | Project Sentinel',
};

export default function OrganizationSignupPage() {
  return (
    <AuthLayout
      title="Start a program"
      description="Create your account first, verify email, and enroll MFA before creating a workspace."
      panelTitle="Verified ownership before publication."
      panelDescription="Run structured disclosure and bug bounty programs with immutable versioned rules and append-only audit logs."
    >
      <SignupForm audience="organization" />
    </AuthLayout>
  );
}
