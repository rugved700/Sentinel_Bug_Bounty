'use client';

import React, { useId } from 'react';
import Link from 'next/link';
import { Lock } from 'lucide-react';
import {
  AlertBanner,
  Button,
  Input,
  Label,
  PageHeader,
  SectionCard,
  SkeletonCard,
  StatusBadge,
} from '@sentinel/ui';
import { useAuth } from '../../../../components/auth-provider';
import { useResearcher } from '../../../../components/researcher-provider';

export default function ResearcherPrivateDetailsPage() {
  const { user, loading } = useAuth();
  const { form, setForm, loadingProfile, busy, banner, saveProfile } = useResearcher();
  const formHeadingId = useId();

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await saveProfile();
  }

  return (
    <div className="space-y-6">
      <PageHeader
        badge={{ label: 'Private — Never Public', tone: 'warning' }}
        title="Private Identity Details"
        description="Legal identity, country code, payout contact, and tax residence notes are stored separately and excluded from all public profile endpoints."
      />

      {banner ? <AlertBanner tone={banner.tone}>{banner.message}</AlertBanner> : null}

      <AlertBanner tone="warning" title="Demo data notice">
        Use synthetic demo data only during the pre-production demo. Never enter real tax IDs or
        sensitive personal records.
      </AlertBanner>

      {loading || loadingProfile ? (
        <SkeletonCard label="Loading private identity details…" />
      ) : !user ? (
        <SectionCard
          title="Sign in required"
          description="Log in to view or edit your private identity details."
        >
          <Link
            href="/login?next=/researcher/private-details"
            className="inline-flex min-h-[48px] items-center rounded-[14px] bg-accent px-5 py-2 text-sm font-semibold text-white shadow-sm transition-colors duration-150 hover:bg-accent-hover"
          >
            Go to log in
          </Link>
        </SectionCard>
      ) : (
        <SectionCard
          title="Private Vault Fields"
          description="Excluded via strict field allowlist from GET /api/v1/researchers/public/:handle."
          actions={<StatusBadge label="Strict Allowlist Protected" tone="warning" />}
        >
          <form onSubmit={handleSubmit} aria-labelledby={formHeadingId} className="space-y-4">
            <h3 id={formHeadingId} className="sr-only">
              Private identity form
            </h3>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="profile-legal-name">Legal name (optional)</Label>
                <Input
                  id="profile-legal-name"
                  name="legalName"
                  type="text"
                  autoComplete="name"
                  maxLength={120}
                  value={form.legalName}
                  onChange={(e) => setForm((prev) => ({ ...prev, legalName: e.target.value }))}
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="profile-country">Country code (2-letter ISO, optional)</Label>
                <Input
                  id="profile-country"
                  name="countryCode"
                  type="text"
                  autoCorrect="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  maxLength={2}
                  value={form.countryCode}
                  onChange={(e) => setForm((prev) => ({ ...prev, countryCode: e.target.value }))}
                  className="font-mono uppercase"
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="profile-payout-email">Payout contact email (optional)</Label>
                <Input
                  id="profile-payout-email"
                  name="payoutContactEmail"
                  type="email"
                  spellCheck={false}
                  maxLength={320}
                  value={form.payoutContactEmail}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, payoutContactEmail: e.target.value }))
                  }
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="profile-tax-note">Tax residence note (optional)</Label>
                <Input
                  id="profile-tax-note"
                  name="taxResidenceNote"
                  type="text"
                  maxLength={255}
                  value={form.taxResidenceNote}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, taxResidenceNote: e.target.value }))
                  }
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button type="submit" loading={busy}>
                <Lock className="h-4 w-4" aria-hidden="true" />
                {busy ? 'Saving…' : 'Save private details'}
              </Button>
              <Link
                href="/researcher/public-preview"
                className="text-sm font-medium text-link transition-colors duration-150 hover:text-link-hover hover:underline"
              >
                Verify public output →
              </Link>
            </div>
          </form>
        </SectionCard>
      )}
    </div>
  );
}
