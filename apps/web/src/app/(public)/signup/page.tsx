import type { Metadata } from 'next';
import Link from 'next/link';
import { Building2, UserRound } from 'lucide-react';
import { AuthLayout } from '../../../components/auth-layout';

export const metadata: Metadata = {
  title: 'Get started | Project Sentinel',
};

export default function SignupChooserPage() {
  return (
    <AuthLayout
      cardWidth="wide"
      title="Create your account"
      description="Choose where you'd like to start after verifying your email."
    >
      <div className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Link
            href="/signup/organization"
            className="glass tint-peri shape-arch lift-hover group flex flex-col items-center px-5 pb-7 pt-12 text-center text-foreground transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-full border border-border/60 bg-white text-accent shadow-sm">
              <Building2 className="h-6 w-6" aria-hidden="true" />
            </span>
            <h2 className="mt-4 font-display text-xl font-extrabold text-foreground">Company</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">
              Verify assets, define versioned rules, and manage your team.
            </p>
            <span className="mt-4 text-sm font-semibold text-link group-hover:text-link-hover">
              Continue →
            </span>
          </Link>

          <Link
            href="/signup/researcher"
            className="glass tint-teal shape-arch lift-hover group flex flex-col items-center px-5 pb-7 pt-12 text-center text-foreground transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-full border border-border/60 bg-white text-accent shadow-sm">
              <UserRound className="h-6 w-6" aria-hidden="true" />
            </span>
            <h2 className="mt-4 font-display text-xl font-extrabold text-foreground">
              Researcher
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">
              Separate public handle from private details and test authorized scopes.
            </p>
            <span className="mt-4 text-sm font-semibold text-link group-hover:text-link-hover">
              Continue →
            </span>
          </Link>
        </div>

        <p className="rounded-[14px] border border-border/75 bg-canvas/70 px-3.5 py-2.5 text-xs leading-relaxed text-muted">
          Your choice only sets the next page after sign in (
          <span className="font-mono text-foreground">/organization</span> or{' '}
          <span className="font-mono text-foreground">/researcher</span>). It grants no server role.
        </p>

        <p className="border-t border-border/75 pt-4 text-center text-sm text-muted">
          Already have an account?{' '}
          <Link href="/login" className="font-semibold text-link hover:text-link-hover hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </AuthLayout>
  );
}
