import type { Metadata } from 'next';
import { AuthLayout } from '../../../../components/auth-layout';
import { SignupForm } from '../../../../components/signup-form';

export const metadata: Metadata = {
  title: 'Researcher signup | Project Sentinel',
};

export default function ResearcherSignupPage() {
  return (
    <AuthLayout
      title="Join as a researcher"
      description="Create your account using an email and strong password."
      panelTitle="Clear scope, confidential workflow."
      panelDescription="Manage your public handle separately from private identity fields and track authorized program outcomes."
    >
      <SignupForm audience="researcher" />
    </AuthLayout>
  );
}
