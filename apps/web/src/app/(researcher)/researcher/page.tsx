'use client';

import React, { useId } from 'react';
import Link from 'next/link';
import { Globe, Lock, UserRound } from 'lucide-react';
import {
  AlertBanner,
  Button,
  FieldHint,
  Input,
  Label,
  MetricCard,
  PageHeader,
  SectionCard,
  SkeletonCard,
  StatusBadge,
  Textarea,
} from '@sentinel/ui';
import { useAuth } from '../../../components/auth-provider';
import { useResearcher } from '../../../components/researcher-provider';

export default function ResearcherPublicProfilePage() {
  const { user, loading } = useAuth();
  const { profile, form, setForm, loadingProfile, busy, banner, saveProfile } = useResearcher();
  const formHeadingId = useId();

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await saveProfile();
  }

  return (
    <div className="space-y-6">
      <PageHeader
        badge={{ label: 'Public & Private Fields Separated', tone: 'info' }}
        title="Researcher Portal"
        description="Configure your public researcher handle, display name, bio, and visibility. Private legal and payout fields are managed separately and never exposed publicly."
      />

      {banner ? <AlertBanner tone={banner.tone}>{banner.message}</AlertBanner> : null}

      {loading || loadingProfile ? (
        <SkeletonCard label="Loading researcher profile…" />
      ) : !user ? (
        <SectionCard
          title="Sign in required"
          description="Log in to create or edit your researcher profile."
        >
          <Link
            href="/login?next=/researcher"
            className="inline-flex min-h-[48px] items-center rounded-[14px] bg-accent px-5 py-2 text-sm font-semibold text-white shadow-sm transition-colors duration-150 hover:bg-accent-hover"
          >
            Go to log in
          </Link>
        </SectionCard>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <MetricCard
              label="Public Handle"
              value={profile ? `@${profile.handle}` : 'Not set'}
              hint="Shown on public profile lookup when enabled"
              icon={<UserRound className="h-4 w-4" />}
            />
            <MetricCard
              label="Visibility"
              value={form.isPublic ? 'Public' : 'Hidden'}
              hint={form.isPublic ? 'Discoverable by handle' : 'Returns 404 on public lookup'}
              icon={<Globe className="h-4 w-4" />}
              tone={form.isPublic ? 'success' : 'warning'}
            />
            <MetricCard
              label="Private Fields"
              value={profile?.legalName || profile?.countryCode ? 'Saved' : 'Empty'}
              hint="Never returned on public endpoints"
              icon={<Lock className="h-4 w-4" />}
              tone="info"
            />
          </div>

          <SectionCard
            title="Public Profile"
            description="Only these fields are eligible for unauthenticated public lookup when enabled."
            actions={
              <StatusBadge
                label={form.isPublic ? 'Public Enabled' : 'Hidden'}
                tone={form.isPublic ? 'info' : 'warning'}
              />
            }
          >
            <form onSubmit={handleSubmit} aria-labelledby={formHeadingId} className="space-y-4">
              <h3 id={formHeadingId} className="sr-only">
                Public researcher profile form
              </h3>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="profile-handle">Handle</Label>
                  <FieldHint id="handle-hint">
                    3–40 lowercase letters, numbers, hyphens, or underscores.
                  </FieldHint>
                  <Input
                    id="profile-handle"
                    name="handle"
                    type="text"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    required
                    minLength={3}
                    maxLength={40}
                    aria-describedby="handle-hint"
                    value={form.handle}
                    onChange={(e) => setForm((prev) => ({ ...prev, handle: e.target.value }))}
                    className="font-mono"
                  />
                </div>

                <div className="space-y-1">
                  <Label htmlFor="profile-display-name">Display name</Label>
                  <FieldHint>Shown next to your handle.</FieldHint>
                  <Input
                    id="profile-display-name"
                    name="displayName"
                    type="text"
                    required
                    minLength={2}
                    maxLength={80}
                    value={form.displayName}
                    onChange={(e) => setForm((prev) => ({ ...prev, displayName: e.target.value }))}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="profile-bio">Bio (optional)</Label>
                  <span className="font-mono text-xs text-muted">{form.bio.length} / 500</span>
                </div>
                <Textarea
                  id="profile-bio"
                  name="bio"
                  rows={3}
                  maxLength={500}
                  value={form.bio}
                  onChange={(e) => setForm((prev) => ({ ...prev, bio: e.target.value }))}
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="profile-website">Website URL (optional, https:// only)</Label>
                <Input
                  id="profile-website"
                  name="websiteUrl"
                  type="url"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  maxLength={255}
                  value={form.websiteUrl}
                  onChange={(e) => setForm((prev) => ({ ...prev, websiteUrl: e.target.value }))}
                />
              </div>

              <div className="flex items-center gap-2.5 rounded-[14px] border border-slate-200/80 bg-white/75 px-3.5 py-3">
                <input
                  id="profile-public"
                  name="isPublic"
                  type="checkbox"
                  checked={form.isPublic}
                  onChange={(e) => setForm((prev) => ({ ...prev, isPublic: e.target.checked }))}
                  className="h-4 w-4 accent-accent"
                />
                <label htmlFor="profile-public" className="text-sm text-foreground">
                  Allow public lookup of my handle, display name, bio, and website
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button type="submit" loading={busy}>
                  {busy ? 'Saving…' : 'Save public profile'}
                </Button>
                <Link
                  href="/researcher/private-details"
                  className="text-sm font-medium text-link transition-colors duration-150 hover:text-link-hover hover:underline"
                >
                  Edit private identity details →
                </Link>
              </div>
            </form>
          </SectionCard>
        </>
      )}
    </div>
  );
}
